import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  ServiceUnavailable,
  computeNc2Finding,
  evaluate,
  findingParts,
  lookupParcel,
  present,
  queryUrl,
} from '../web/checklist.mjs';

function readWeb(name) {
  return readFileSync(new URL('../web/' + name, import.meta.url));
}

function jsonWeb(name) {
  const bytes = readWeb(name);
  const expected = readWeb(name + '.sha256').toString('utf8').split(' ')[0];
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected);
  return JSON.parse(bytes.toString('utf8'));
}

function recorded(pin, use, prior = 'unknown') {
  const bytes = readFileSync(new URL('./public-gis/' + pin + '.json', import.meta.url));
  const checksum = readFileSync(new URL('./public-gis/' + pin + '.sha256', import.meta.url), 'utf8').split(' ')[0];
  assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum);
  const record = JSON.parse(bytes);
  return { ...record, use, prior, now: Date.parse(record.retrievedAt) };
}

function attributes(record) {
  return record.data.features.map((feature) => feature.attributes)
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

const extract = jsonWeb('nc2-family.json');
const snapshot = jsonWeb('snapshot.json');
const finding = computeNc2Finding(extract.rows);
const parts = findingParts(finding, extract.retrievedAt, snapshot.layer.dataLastEditDate);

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
  assert.match(result.questions.at(-1), /MHA suffix/);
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
  assert.deepEqual(result.designations, ['C1-75 (M)', 'C1-95 (M)']);
});

test('old upstream data or lost rows fail closed', () => {
  const value = recorded('9122000255', 'retail');
  const stale = evaluate({ ...value, now: value.now + 121 * 86400000 });
  const incomplete = evaluate({ ...value, data: { exceededTransferLimit: true, features: value.data.features } });
  const absent = evaluate({ ...value, data: { features: [] } });
  assert.equal(stale.category, 'source-stale');
  assert.equal(incomplete.category, 'source-incomplete');
  assert.equal(absent.category, 'unknown-parcel');
  assert.ok([stale, incomplete, absent].every((item) => item.approval === false && item.rule === null));
});

test('the pinned NC2 extract recounts the published finding', () => {
  assert.equal(extract.rowCount, extract.rows.length);
  assert.equal(extract.retrievedAt, '2026-12-04T23:47:01.514Z');
  assert.deepEqual(finding, {
    rowCount: 5878,
    pedestrianRows: 2589,
    plainRows: 3289,
    emptyPinRows: 1440,
    placeholderPinRows: 11,
    placeholderValues: ['022403HYDR', '112403HYDR', '122403HYDR', '332504UNKN', '352404HYDR'],
    distinctPins: 4081,
    both: 71,
  });
  assert.equal(parts.both, '71');
  assert.equal(parts.support, '2,589 of 5,878 map rows (44.0%) use the NC2P code.');
  assert.match(parts.source, /4 December 2026/);
  assert.match(parts.source, /2 November 2026/);
});

test('published prose uses the recomputed finding', () => {
  const pages = ['../web/index.html', '../README.md', '../docs/validation.md', '../docs/data-sources.md']
    .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'));
  for (const page of pages) {
    assert.ok(page.includes(parts.support), page.slice(0, 80));
    assert.ok(page.includes('71'));
  }
  const html = pages[0];
  assert.ok(html.includes(parts.headline));
  assert.ok(html.includes(parts.source));
  assert.equal(html.includes('href="/') || html.includes('src="/'), false);
  for (const pin of snapshot.examples) assert.ok(html.includes(pin));
});

test('pinned parcels match the 3 December attribute capture, ignoring feature order', () => {
  for (const pin of ['9122000255', '1498303170', '2829600111']) {
    assert.deepEqual(attributes(snapshot.parcels[pin]), attributes(recorded(pin, 'retail')));
  }
  assert.equal(snapshot.layer.featureCount, 238630);
  assert.equal(snapshot.layer.distinctPinCount, 189302);
  assert.equal(snapshot.layer.multiRowPinCount, 11909);
  assert.equal(snapshot.layer.dataLastEditDate, 1793658957164);
  assert.equal(snapshot.examples.length, 5);
});

test('real NC2P and mixed NC2/NC2P parcels do not receive a plain table cell', () => {
  const pedestrian = evaluate({ ...snapshot.parcels['0065000005'], use: 'retail', prior: 'unknown', now: Date.parse(snapshot.retrievedAt) });
  assert.equal(pedestrian.category, 'pedestrian-follow-up');
  assert.equal(pedestrian.rule, null);
  assert.equal(pedestrian.approval, false);
  assert.match(pedestrian.reason, /NC2P-55/);

  const both = evaluate({ ...snapshot.parcels['0510000735'], use: 'retail', prior: 'unknown', now: Date.parse(snapshot.retrievedAt) });
  assert.equal(both.category, 'multiple-designations');
  assert.deepEqual(both.designations, ['NC2-55 (M)', 'NC2P-55 (M)']);
  assert.equal(both.approval, false);
});

test('a live miss or a stale live response is not replaced with the snapshot', async () => {
  const fresh = snapshot.parcels['9122000255'].metadata;
  const request = async (url) => ({
    ok: true,
    status: 200,
    json: async () => String(url).includes('/query?') ? { features: [] } : fresh,
  });
  const missed = await lookupParcel({
    pin: '9122000255', use: 'retail', prior: 'unknown', request, snapshot, now: Date.parse(snapshot.retrievedAt),
  });
  assert.equal(missed.mode, 'live');
  assert.equal(missed.report.category, 'unknown-parcel');

  const staleRequest = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ editingInfo: { dataLastEditDate: Date.parse('2020-01-01T00:00:00Z') }, features: snapshot.parcels['9122000255'].data.features }),
  });
  const stale = await lookupParcel({
    pin: '9122000255', use: 'retail', prior: 'unknown', request: staleRequest, snapshot, now: Date.parse(snapshot.retrievedAt),
  });
  assert.equal(stale.mode, 'live');
  assert.equal(stale.report.category, 'source-stale');
  assert.equal(stale.report.rule, null);
});

test('service failure uses the snapshot for a reviewed PIN and a clear error otherwise', async () => {
  const down = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const saved = await lookupParcel({
    pin: '0510000735', use: 'retail', prior: 'unknown', request: down, snapshot,
  });
  assert.equal(saved.mode, 'snapshot');
  assert.equal(saved.report.category, 'multiple-designations');
  const view = present(saved);
  assert.equal(view.tone, 'snapshot');
  assert.match(view.banner, /not a live zoning check/);
  assert.match(view.banner, /4 December 2026/);
  assert.deepEqual(view.designations, ['NC2-55 (M)', 'NC2P-55 (M)']);

  await assert.rejects(
    lookupParcel({ pin: '0000000000', use: 'retail', prior: 'unknown', request: down, snapshot }),
    (error) => {
      assert.ok(error instanceof ServiceUnavailable);
      assert.match(error.message, /unavailable/);
      assert.match(error.message, /No zoning district was inferred/);
      const failure = present({ error });
      assert.equal(failure.tone, 'error');
      assert.equal(failure.heading, 'City GIS is unavailable');
      assert.match(failure.paragraphs[0], /did not guess/);
      return true;
    },
  );
});

test('a constructed landmark flag stops before a table cell', () => {
  const result = evaluate({
    pin: '0000000001',
    use: 'retail',
    prior: 'unknown',
    now: Date.parse('2026-12-04T00:00:00Z'),
    metadata: { editingInfo: { dataLastEditDate: Date.parse('2026-11-02T00:00:00Z') } },
    data: {
      features: [{
        attributes: { PIN: '0000000001', BASE_ZONE: 'NC2-55', ZONING: 'NC2-55 (M)', MIO_NAME: null, LANDMARK: 'Y' },
      }],
    },
  });
  assert.equal(result.category, 'overlay-follow-up');
  assert.equal(result.rule, null);
  assert.equal(result.approval, false);
});
