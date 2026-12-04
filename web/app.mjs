import {
  ServiceUnavailable,
  computeNc2Finding,
  findingParts,
  lookupParcel,
  present,
} from './checklist.mjs';

const form = document.querySelector('#lookup-form');
const pinField = document.querySelector('#pin');
const priorField = document.querySelector('#prior');
const useField = document.querySelector('#use');
const submit = document.querySelector('#submit');
const title = document.querySelector('#result-title');
const result = document.querySelector('#result');
const status = document.querySelector('#status');
const findingCount = document.querySelector('#finding-count');
const findingSupport = document.querySelector('#finding-support');
const findingSource = document.querySelector('#finding-source');
const findingNote = document.querySelector('#finding-note');

let snapshot = null;

function node(tag, content) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  return element;
}

function link(item) {
  const anchor = node('a', item.label);
  anchor.href = item.href;
  anchor.rel = 'noopener noreferrer';
  anchor.target = '_blank';
  return anchor;
}

function render(view) {
  result.replaceChildren();
  if (view.banner) {
    const banner = node('p', view.banner);
    banner.className = view.tone === 'error' ? 'banner banner-error' : 'banner banner-snapshot';
    banner.setAttribute('role', view.tone === 'error' ? 'alert' : 'status');
    result.append(banner);
  }
  const chip = node('p', view.chip);
  chip.className = 'chip chip-' + view.tone;
  result.append(chip, node('h3', view.heading));
  if (view.lead) {
    const cell = node('p', view.lead);
    cell.className = 'cell';
    result.append(cell);
  }
  if (view.designations.length) {
    const zones = node('ul');
    zones.className = 'zones';
    for (const zone of view.designations) zones.append(node('li', zone));
    result.append(zones);
  }
  for (const paragraph of view.paragraphs) result.append(node('p', paragraph));
  if (view.questions.length) {
    result.append(node('h3', 'Before signing, confirm with Seattle'));
    const list = node('ol');
    for (const question of view.questions) list.append(node('li', question));
    result.append(list);
  }
  if (view.links.length) {
    const links = node('p');
    links.className = 'links';
    view.links.forEach((item, index) => {
      if (index) links.append(document.createTextNode(' · '));
      links.append(link(item));
    });
    result.append(links);
  }
}

async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

try {
  const [extract, pinned] = await Promise.all([
    loadJson(new URL('./nc2-family.json', import.meta.url)),
    loadJson(new URL('./snapshot.json', import.meta.url)),
  ]);
  snapshot = pinned;
  const stats = computeNc2Finding(extract.rows);
  const parts = findingParts(stats, extract.retrievedAt, pinned.layer?.dataLastEditDate);
  const mismatch = findingCount.textContent.trim() !== parts.both
    || findingSupport.textContent.trim() !== parts.support
    || findingSource.textContent.trim() !== parts.source;
  findingCount.textContent = parts.both;
  findingSupport.textContent = parts.support;
  findingSource.textContent = parts.source;
  findingNote.textContent = mismatch
    ? 'The pinned extract does not match the sentence in the page. Showing the recomputed count.'
    : `Recomputed in this browser from ${stats.rowCount.toLocaleString('en-US')} pinned rows.`;
} catch (error) {
  findingNote.textContent = 'The pinned extract could not be recomputed in this browser (' + error.message + '). The figures above are the reviewed count shipped with this page.';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  result.replaceChildren();
  status.classList.remove('sr-only');
  status.textContent = 'Checking the live Seattle GIS service. If it does not answer, a pinned snapshot is used for five reviewed parcels.';
  const options = { pin: pinField.value.trim(), use: useField.value, prior: priorField.value, snapshot };
  try {
    const outcome = await lookupParcel(options);
    const view = present(outcome);
    render(view);
    status.classList.add('sr-only');
    status.textContent = view.heading;
  } catch (error) {
    const view = present({ error: error instanceof ServiceUnavailable ? error : new ServiceUnavailable(error.message, { pin: options.pin, snapshot }) });
    render(view);
    status.classList.add('sr-only');
    status.textContent = view.heading;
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
