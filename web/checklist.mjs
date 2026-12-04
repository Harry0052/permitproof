export const parcelSource = 'https://services.arcgis.com/ZOyb2t4B0UYuYNYH/ArcGIS/rest/services/PARCEL_GEO/FeatureServer/0';
export const cityHelp = 'https://www.seattle.gov/construction-and-inspections/resources/research-a-project';
export const useHelp = 'https://www.seattle.gov/construction-and-inspections/permits/permits-we-issue-(a-z)/construction-permit---establishing-use';
export const code = 'https://library.municode.com/wa/seattle/codes/municipal_code?nodeId=TIT23LAUSCO_SUBTITLE_IIILAUSRE_CH23.47ACO_23.47A.004PEPRUS';
export const ordinance = 'https://seattle.legistar.com/LegislationDetail.aspx?GUID=BE94A92B-AE2B-4714-B644-1DEFBE30E86B&ID=7423062';
export const effectiveDateSource = 'https://www.seattle.gov/planning-and-community-development/comprehensive-plan';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const matrix = {
  NC2: {
    retail: ['C.10.a', '25', 'Ask SDCI how the 25,000 sq ft establishment limit under §23.47A.010 applies to your proposal.'],
    office: ['C.8', '25', 'Ask SDCI how the 25,000 sq ft establishment limit under §23.47A.010 applies to your proposal.'],
  },
  C1: {
    retail: ['C.10.a', 'P', 'The table cell has no numeric cap. Ask SDCI which other provisions apply.'],
    office: ['C.8', '35⁹', 'Ask SDCI about §23.47A.010.D and the business-size calculation in Table A footnote 9.'],
  },
};
const uses = ['retail', 'office'];
const priors = ['unknown', 'reported', 'record'];
const titles = {
  'source-stale': 'City layer is outside the freshness window',
  'source-incomplete': 'City response was incomplete',
  'unknown-parcel': 'No City row for that PIN',
  'multiple-designations': 'This PIN has more than one zoning string',
  'unsupported-district': 'Base zone is outside this checklist',
  'overlay-follow-up': 'Overlay or landmark needs SDCI',
  'pedestrian-follow-up': 'Pedestrian street zone',
};

const isPin = (pin) => typeof pin === 'string' && /^[0-9]{10}$/.test(pin);

export function formatUtcDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Invalid date.');
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function computeNc2Finding(rows) {
  let pedestrianRows = 0;
  let emptyPinRows = 0;
  let placeholderPinRows = 0;
  const pins = new Map();
  const placeholders = new Map();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 2) throw new Error('NC2 row must be [PIN, BASE_ZONE].');
    const [pin, base] = row;
    if (typeof base !== 'string' || !base.startsWith('NC2')) throw new Error('Unexpected base zone in the NC2 extract.');
    if (base.startsWith('NC2P')) pedestrianRows += 1;
    if (typeof pin !== 'string') throw new Error('PIN must be a string.');
    if (pin === '') {
      emptyPinRows += 1;
      continue;
    }
    if (!/^[0-9]{10}$/.test(pin)) {
      placeholderPinRows += 1;
      placeholders.set(pin, (placeholders.get(pin) ?? 0) + 1);
      continue;
    }
    let entry = pins.get(pin);
    if (!entry) pins.set(pin, entry = { ped: false, plain: false });
    if (base.startsWith('NC2P')) entry.ped = true;
    else entry.plain = true;
  }
  let both = 0;
  for (const entry of pins.values()) if (entry.ped && entry.plain) both += 1;
  return {
    rowCount: rows.length,
    pedestrianRows,
    plainRows: rows.length - pedestrianRows,
    emptyPinRows,
    placeholderPinRows,
    placeholderValues: [...placeholders.keys()].sort(),
    distinctPins: pins.size,
    both,
  };
}

export function findingParts(stats, retrievedAt, dataLastEditDate) {
  const pct = (stats.pedestrianRows / stats.rowCount * 100).toFixed(1);
  const n = (value) => value.toLocaleString('en-US');
  const edited = Number.isFinite(dataLastEditDate) ? ` Layer data last edited ${formatUtcDate(dataLastEditDate)}.` : '';
  return {
    both: n(stats.both),
    headline: 'ten-digit parcel IDs are mapped as both plain NC2 and pedestrian NC2P.',
    support: `${n(stats.pedestrianRows)} of ${n(stats.rowCount)} map rows (${pct}%) use the NC2P code.`,
    source: `Source: Seattle OPCD PARCEL_GEO, retrieved ${formatUtcDate(retrievedAt)}. All ${n(stats.rowCount)} rows whose base zone starts with NC2. ${n(stats.emptyPinRows)} rows have an empty PIN and ${n(stats.placeholderPinRows)} use a non-numeric placeholder; neither is counted in the ${n(stats.both)}.${edited}`,
  };
}

export function queryUrl(pin) {
  if (!isPin(pin)) throw new Error('Enter exactly ten parcel digits, including leading zeroes. Addresses are not accepted.');
  return parcelSource + '/query?' + new URLSearchParams({
    where: "PIN='" + pin + "'",
    outFields: 'PIN,BASE_ZONE,ZONING,MIO_NAME,LANDMARK',
    returnGeometry: 'false',
    f: 'json',
  });
}

export async function getJson(url, request = fetch, timeoutMs = 15000) {
  let response;
  try {
    response = await request(url, { signal: AbortSignal.timeout(timeoutMs), credentials: 'omit' });
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    const wrapped = new Error(timedOut ? 'The City GIS request timed out.' : 'The City GIS request failed before a response.');
    wrapped.cause = error;
    throw wrapped;
  }
  if (!response.ok) throw new Error('The City GIS service responded with HTTP ' + response.status + '.');
  let body;
  try {
    body = await response.json();
  } catch (error) {
    const wrapped = new Error('The City GIS service returned a response that was not JSON.');
    wrapped.cause = error;
    throw wrapped;
  }
  if (!body || body.error) throw new Error('The City GIS service returned an error.');
  return body;
}

export class ServiceUnavailable extends Error {
  constructor(liveMessage, info) {
    const when = info.snapshot?.retrievedAt ? formatUtcDate(info.snapshot.retrievedAt) : 'an unknown date';
    const count = info.snapshot?.examples?.length ?? 0;
    const detail = /[.!?]$/.test(liveMessage) ? liveMessage : liveMessage + '.';
    super(`The live Seattle GIS service is unavailable. ${detail} PIN ${info.pin} is not in the pinned snapshot of ${count} complete parcels retrieved ${when}. No zoning district was inferred.`);
    this.name = 'ServiceUnavailable';
    this.liveMessage = liveMessage;
    this.pin = info.pin;
    this.retrievedAt = info.snapshot?.retrievedAt ?? null;
    this.exampleCount = count;
  }
}

export function evaluate({ pin, use, prior, metadata, data, now = Date.now() }) {
  if (!isPin(pin) || !uses.includes(use) || !priors.includes(prior)) {
    throw new Error('Choose a supported use and prior-use evidence status, and enter a confirmed parcel number.');
  }
  const stop = (category, reason, extra = {}) => ({ category, reason, rule: null, approval: false, ...extra });
  const stamp = metadata?.editingInfo?.dataLastEditDate;
  if (!Number.isFinite(stamp) || stamp > now || now - stamp > 120 * 86400000) {
    return stop('source-stale', 'The City layer edit date is missing, in the future, or more than 120 days before this check. No table cell was selected.');
  }
  if (!Array.isArray(data?.features) || data.exceededTransferLimit) {
    return stop('source-incomplete', 'The GIS response was incomplete. No district was inferred.');
  }
  const rows = data.features.map((record) => record?.attributes);
  if (!rows.length) return stop('unknown-parcel', 'No City GIS row matched that PIN. Check it in King County iMap or ask SDCI.');
  if (rows.some((row) => row?.PIN !== pin || typeof row.BASE_ZONE !== 'string' || !row.BASE_ZONE || typeof row.ZONING !== 'string' || !row.ZONING)) {
    return stop('source-incomplete', 'At least one GIS row is missing parcel or zoning data. No district was inferred.');
  }
  const zoneList = [...new Set(rows.map((row) => row.ZONING))].sort();
  const baseList = [...new Set(rows.map((row) => row.BASE_ZONE))].sort();
  if (zoneList.length !== 1 || baseList.length !== 1) {
    return stop(
      'multiple-designations',
      `This PIN has more than one City GIS zoning string (${zoneList.join('; ')}). No table cell was selected.`,
      { designations: zoneList },
    );
  }
  const parsed = /^(NC2|C1)(P)?(?:-|$)/.exec(baseList[0]);
  if (!parsed) {
    return stop('unsupported-district', `Base zone ${baseList[0]} is outside the NC2 and C1 coverage of this checklist, including the pedestrian NC2P and C1P forms. No table cell was selected.`);
  }
  const pedestrian = parsed[2] === 'P';
  const mioName = rows.some((row) => (row.MIO_NAME || '').trim());
  const landmark = rows.some((row) => (row.LANDMARK || '').trim().toUpperCase() === 'Y');
  const mioInZoning = zoneList.some((zone) => zone.includes('MIO'));
  if (pedestrian || mioName || landmark || mioInZoning) {
    const bits = [];
    if (pedestrian) bits.push(`base zone ${baseList[0]} (zoning ${zoneList[0]}) is the pedestrian form of ${parsed[1]}`);
    if (mioName || mioInZoning) bits.push('a Major Institution Overlay is indicated');
    if (landmark) bits.push('a landmark flag is set');
    const category = pedestrian && !mioName && !landmark && !mioInZoning ? 'pedestrian-follow-up' : 'overlay-follow-up';
    return stop(category, `City GIS shows ${bits.join('; ')}. The plain ${parsed[1]} table cell was not applied. Ask SDCI which rules cover this tenant space.`);
  }
  const [row, cell, question] = matrix[parsed[1]][use];
  const recordQuestions = {
    unknown: 'Obtain the last approved permit or occupancy record that identifies the specific tenant space and its legally established use.',
    reported: 'Corroborate what the landlord or earlier occupant told you with the last approved City record for this tenant space.',
    record: 'Bring the record you located to SDCI and verify that it applies to this tenant space. PermitProof has not checked that record.',
  };
  const questions = [
    question,
    recordQuestions[prior],
    'Does the site have an overlay, pedestrian restriction, or environmental constraint? This lookup cannot rule those out.',
    'Does the proposal change the legally established use or occupancy? Confirm the required permits and approvals with SDCI before signing.',
  ];
  if (/\(M[12]?\)/.test(zoneList[0])) {
    questions.push('The zoning string includes an MHA suffix. Ask SDCI whether Mandatory Housing Affordability applies to a change of use in this tenant space. The suffix was not read as permission to occupy.');
  }
  return {
    category: 'source-linked-checklist',
    approval: false,
    district: parsed[1],
    zoning: zoneList[0],
    sourceDate: new Date(stamp).toISOString().slice(0, 10),
    rule: {
      code: cell,
      locator: 'SMC §23.47A.004 Table A, row ' + row,
      url: code,
      ordinance,
      effectiveFrom: '2026-01-21',
      effectiveDateSource,
    },
    questions,
  };
}

export async function lookupParcel({ pin, use, prior, request = fetch, snapshot = null, now = Date.now(), timeoutMs = 15000 }) {
  if (!isPin(pin) || !uses.includes(use) || !priors.includes(prior)) {
    throw new Error('Choose a supported use and prior-use evidence status, and enter a confirmed parcel number.');
  }
  try {
    const [metadata, data] = await Promise.all([
      getJson(parcelSource + '?f=json', request, timeoutMs),
      getJson(queryUrl(pin), request, timeoutMs),
    ]);
    return {
      mode: 'live',
      report: evaluate({ pin, use, prior, metadata, data, now }),
      retrievedAt: new Date(now).toISOString(),
    };
  } catch (error) {
    const record = snapshot?.parcels?.[pin];
    if (!record) throw new ServiceUnavailable(error.message, { pin, snapshot });
    return {
      mode: 'snapshot',
      report: evaluate({
        pin,
        use,
        prior,
        metadata: record.metadata,
        data: record.data,
        now: Date.parse(record.retrievedAt),
      }),
      retrievedAt: record.retrievedAt,
      liveError: error.message,
    };
  }
}

export function present(outcome) {
  if (outcome.error) {
    return {
      tone: 'error',
      chip: 'Service unavailable',
      heading: 'City GIS is unavailable',
      banner: outcome.error.message,
      lead: null,
      paragraphs: ['PermitProof did not guess a base zone, a table cell, or a permit outcome.'],
      designations: [],
      questions: [],
      links: [
        { label: 'Seattle property research', href: cityHelp },
        { label: 'OPCD parcel layer', href: parcelSource },
      ],
    };
  }
  const { report } = outcome;
  const liveDetail = outcome.liveError && !/[.!?]$/.test(outcome.liveError) ? outcome.liveError + '.' : outcome.liveError;
  const banner = outcome.mode === 'snapshot'
    ? `Live Seattle GIS did not respond. ${liveDetail} Showing the pinned snapshot retrieved ${formatUtcDate(outcome.retrievedAt)}. This is not a live zoning check.`
    : null;
  const links = [{ label: 'Seattle property research', href: cityHelp }];
  if (!report.rule) {
    return {
      tone: outcome.mode === 'snapshot' ? 'snapshot' : 'stop',
      chip: outcome.mode === 'snapshot' ? 'Pinned snapshot' : 'No table cell',
      heading: titles[report.category] ?? 'City confirmation needed',
      banner,
      lead: null,
      paragraphs: [report.reason, 'Not an approval.'],
      designations: report.designations ?? [],
      questions: [],
      links,
    };
  }
  if (outcome.mode === 'live') links.unshift({ label: 'Seattle GIS parcel layer', href: parcelSource });
  return {
    tone: outcome.mode === 'snapshot' ? 'snapshot' : 'live',
    chip: outcome.mode === 'snapshot' ? 'Pinned snapshot' : 'Live City GIS',
    heading: 'Published table cell',
    banner,
    lead: report.rule.code,
    paragraphs: [
      `${report.rule.locator}. Base district ${report.district}. Zoning string ${report.zoning}. Layer edited ${report.sourceDate}. Ordinance effective ${report.rule.effectiveFrom}.`,
      'Not an approval. The table cell is not a determination that this tenant space may be occupied.',
    ],
    designations: [],
    questions: report.questions,
    links: [
      { label: report.rule.locator, href: report.rule.url },
      { label: 'Ordinance 127376, §48', href: report.rule.ordinance },
      { label: 'Effective date source', href: report.rule.effectiveDateSource },
      ...links,
      { label: 'Establishing use: SDCI', href: useHelp },
    ],
  };
}
