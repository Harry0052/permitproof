import { cityHelp, evaluate, getJson, parcelSource, queryUrl, useHelp } from './checklist.mjs';

const form = document.querySelector('#lookup-form');
const pinField = document.querySelector('#pin');
const priorField = document.querySelector('#prior');
const useField = document.querySelector('#use');
const submit = document.querySelector('#submit');
const title = document.querySelector('#result-title');
const result = document.querySelector('#result');
const status = document.querySelector('#status');

function node(tag, content) {
  const element = document.createElement(tag);
  element.textContent = content;
  return element;
}

function link(label, href) {
  const a = node('a', label);
  a.href = href;
  return a;
}

function render(report) {
  if (!report.rule) {
    result.append(node('h3', 'City confirmation needed'), node('p', report.reason), link('Seattle property research', cityHelp));
    return;
  }
  const source = node('p', '');
  source.append(link(report.rule.locator, report.rule.url), ' · ', link('Ordinance 127376, §48', report.rule.ordinance), ' · ', link('Ordinance effective ' + report.rule.effectiveFrom, report.rule.effectiveDateSource));
  const parcel = node('p', '');
  parcel.append(link('Seattle GIS parcel layer', parcelSource), ' · Last edit: ', report.sourceDate);
  const list = node('ol', '');
  for (const question of report.questions) list.append(node('li', question));
  const label = node('p', 'Base district ' + report.district + ' · GIS designation ' + report.zoning);
  label.className = 'result-label';
  result.append(label, node('h3', 'Published table cell: ' + report.rule.code), source, parcel,
    node('h3', 'Before signing, confirm with Seattle'), list, link('Establishing use: SDCI guidance', useHelp),
    node('p', 'Not approval. The table alone cannot determine whether a use is permitted for this tenant space.'));
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  result.replaceChildren();
  status.textContent = 'Checking the Seattle GIS service…';
  const options = { pin: pinField.value, use: useField.value, prior: priorField.value };
  try {
    const [metadata, data] = await Promise.all([getJson(parcelSource + '?f=json'), getJson(queryUrl(options.pin))]);
    render(evaluate({ ...options, metadata, data }));
    status.textContent = 'Parcel check complete.';
  } catch (error) {
    status.textContent = 'Lookup unavailable. No zoning conclusion was generated.';
    result.append(node('p', error.message), link('Seattle property research', cityHelp));
  } finally {
    submit.disabled = false;
    title.focus();
  }
});

for (const button of document.querySelectorAll('[data-pin]')) {
  button.addEventListener('click', () => {
    if (submit.disabled) return;
    pinField.value = button.dataset.pin;
    useField.value = button.dataset.use;
    priorField.value = 'unknown';
    form.requestSubmit();
  });
}
