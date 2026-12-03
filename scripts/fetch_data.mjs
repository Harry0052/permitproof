import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { evaluate, getJson, parcelSource, queryUrl } from '../web/checklist.mjs';

const pins = process.argv.slice(2);
if (!pins.length) pins.push('9122000255', '1498303170');
const queries = pins.map(queryUrl);
const metadata = await getJson(parcelSource + '?f=json');
await mkdir('out/public-gis', { recursive: true });
for (const [i, pin] of pins.entries()) {
  const response = await getJson(queries[i]);
  const snapshot = { pin, retrievedAt: new Date().toISOString(), query: queries[i], metadata: { editingInfo: metadata.editingInfo }, data: {
    exceededTransferLimit: Boolean(response.exceededTransferLimit),
    features: response.features.map(({ attributes }) => ({ attributes })),
  } };
  const bytes = JSON.stringify(snapshot, null, 2) + '\n';
  const digest = createHash('sha256').update(bytes).digest('hex');
  await writeFile('out/public-gis/' + pin + '.json', bytes);
  await writeFile('out/public-gis/' + pin + '.sha256', digest + '  ' + pin + '.json\n');
  const result = evaluate({ pin, use: i ? 'office' : 'retail', prior: 'unknown', ...snapshot });
  console.log(pin, result.category, result.zoning ?? '', result.rule?.code ?? '');
}
