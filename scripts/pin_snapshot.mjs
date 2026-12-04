import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { getJson, parcelSource, queryUrl } from '../web/checklist.mjs';

const source = parcelSource;
const retrievedAt = new Date().toISOString();
const examples = ['9122000255', '1498303170', '2829600111', '0065000005', '0510000735'];

function countUrl(where) {
  return source + '/query?' + new URLSearchParams({ where, returnCountOnly: 'true', f: 'json' });
}

async function count(where) {
  const body = await getJson(countUrl(where));
  if (!Number.isInteger(body.count)) throw new Error('Count query failed for ' + where);
  return body.count;
}

const statistics = encodeURIComponent(JSON.stringify([
  { statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'n' },
]));
const multiRow = await getJson(
  source + '/query?where=' + encodeURIComponent('1=1')
  + '&groupByFieldsForStatistics=PIN&outStatistics=' + statistics
  + '&having=' + encodeURIComponent('COUNT(OBJECTID) > 1')
  + '&returnCountOnly=true&f=json',
);
if (!Number.isInteger(multiRow.count)) throw new Error('Multi-row count failed.');

const metadata = await getJson(source + '?f=json');
const editingInfo = metadata?.editingInfo;
if (!Number.isFinite(editingInfo?.dataLastEditDate)) throw new Error('Layer edit date missing.');

const nc2Where = "BASE_ZONE LIKE 'NC2%'";
const nc2Count = await count(nc2Where);
const rows = [];
for (let offset = 0; ; offset += 2000) {
  const page = await getJson(source + '/query?' + new URLSearchParams({
    where: nc2Where,
    outFields: 'PIN,BASE_ZONE',
    returnGeometry: 'false',
    orderByFields: 'OBJECTID',
    resultOffset: String(offset),
    resultRecordCount: '2000',
    f: 'json',
  }));
  const features = page.features ?? [];
  for (const feature of features) {
    const pin = feature?.attributes?.PIN;
    const base = feature?.attributes?.BASE_ZONE;
    if (typeof pin !== 'string' || typeof base !== 'string' || !base.startsWith('NC2')) {
      throw new Error('Unexpected NC2-family row at offset ' + offset);
    }
    rows.push([pin, base]);
  }
  if (features.length < 2000) break;
}
if (rows.length !== nc2Count) {
  throw new Error('Paged NC2 rows ' + rows.length + ' did not match count ' + nc2Count);
}
rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

const parcels = {};
for (const pin of examples) {
  const featureCount = await count("PIN='" + pin + "'");
  const response = await getJson(queryUrl(pin));
  const features = (response.features ?? []).map((feature) => ({
    attributes: {
      PIN: feature.attributes.PIN,
      BASE_ZONE: feature.attributes.BASE_ZONE,
      ZONING: feature.attributes.ZONING,
      MIO_NAME: feature.attributes.MIO_NAME ?? null,
      LANDMARK: feature.attributes.LANDMARK ?? null,
    },
  }));
  if (features.length !== featureCount || features.some((feature) => feature.attributes.PIN !== pin)) {
    throw new Error('Incomplete parcel response for ' + pin);
  }
  features.sort((a, b) => JSON.stringify(a.attributes).localeCompare(JSON.stringify(b.attributes)));
  parcels[pin] = {
    pin,
    retrievedAt,
    query: queryUrl(pin),
    featureCount,
    metadata: { editingInfo: { dataLastEditDate: editingInfo.dataLastEditDate } },
    data: { exceededTransferLimit: false, features },
  };
}

const snapshot = {
  retrievedAt,
  source,
  itemId: 'd68452b5929e4d43a99201eb50ab231f',
  copyright: 'City of Seattle, Office of Planning and Community Development',
  fields: ['PIN', 'BASE_ZONE', 'ZONING', 'MIO_NAME', 'LANDMARK'],
  omitted: ['geometry', 'ADDRESS', 'ownership', 'valuation', 'taxpayer name'],
  layer: {
    dataLastEditDate: editingInfo.dataLastEditDate,
    featureCount: await count('1=1'),
    distinctPinCount: (await getJson(source + '/query?' + new URLSearchParams({
      where: '1=1', returnDistinctValues: 'true', outFields: 'PIN', returnCountOnly: 'true', f: 'json',
    }))).count,
    multiRowPinCount: multiRow.count,
  },
  examples,
  parcels,
};

const extract = {
  retrievedAt,
  source,
  where: nc2Where,
  fields: ['PIN', 'BASE_ZONE'],
  rowCount: rows.length,
  note: 'Values are unmodified query attributes. Row order is sorted by PIN, then BASE_ZONE, so the file stays stable. Duplicate pairs are kept. An empty PIN is stored as an empty string.',
  rows,
};

async function pin(path, value) {
  const bytes = JSON.stringify(value) + '\n';
  await writeFile(path, bytes);
  const digest = createHash('sha256').update(bytes).digest('hex');
  await writeFile(path + '.sha256', digest + '  ' + path.split('/').pop() + '\n');
  console.log(path, bytes.length, digest);
}

await pin('web/snapshot.json', snapshot);
await pin('web/nc2-family.json', extract);
console.log('layer', snapshot.layer);
console.log('examples', examples.map((pin) => pin + ':' + parcels[pin].featureCount).join(' '));
