import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { evaluate, queryUrl } from '../web/checklist.mjs';

function recorded(pin, use, prior = 'unknown') {
  const bytes = readFileSync(new URL('./public-gis/' + pin + '.json', import.meta.url));
  const checksum = readFileSync(new URL('./public-gis/' + pin + '.sha256', import.meta.url), 'utf8').split(' ')[0];
  assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum);
  const record = JSON.parse(bytes);
  return { ...record, use, prior, now: Date.parse(record.retrievedAt) };
}

test('the only accepted parcel format is the exact ten-digit PIN', () => {
  assert.equal(new URL(queryUrl('0907000045')).searchParams.get('where'), "PIN='0907000045'");
  assert.throws(() => queryUrl('2515 16th Ave S'));
  assert.throws(() => queryUrl("' OR 1=1"));
});

test('actual City NC2 parcel produces a source-linked retail rule and never approval', () => {
  const result = evaluate(recorded('9122000255', 'retail'));
  assert.equal(result.district, 'NC2');
  assert.equal(result.rule.code, '25');
  assert.match(result.rule.locator, /C\.10\.a/);
  assert.equal(result.rule.effectiveFrom, '2026-01-21');
  assert.equal(result.approval, false);
});

test('real C1 parcel identifies footnote 9; supplied prior evidence remains unverified', () => {
  const result = evaluate(recorded('1498303170', 'office', 'record'));
  assert.equal(result.rule.code, '35⁹');
  assert.match(result.questions[1], /has not checked/);
  assert.match(result.questions[2], /cannot rule/);
  assert.notEqual(result.questions[1], evaluate(recorded('1498303170', 'office', 'reported')).questions[1]);
});

test('actual split zoning designations withhold a selected rule', () => {
  const result = evaluate(recorded('2829600111', 'office'));
  assert.equal(result.category, 'multiple-designations');
  assert.equal(result.rule, null);
});

test('old upstream data or lost rows fail closed', () => {
  const value = recorded('9122000255', 'retail');
  const stale = evaluate({ ...value, now: value.now + 121 * 86400000 });
  const incomplete = evaluate({ ...value, data: { exceededTransferLimit: true, features: value.data.features } });
  const absent = evaluate({ ...value, data: { features: [] } });
  assert.equal(stale.category, 'source-stale');
  assert.equal(incomplete.category, 'source-incomplete');
  assert.equal(absent.category, 'unknown-parcel');
  assert.ok([stale, incomplete, absent].every(r => r.approval === false && r.rule === null));
});
