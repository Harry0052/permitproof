export const parcelSource = 'https://services.arcgis.com/ZOyb2t4B0UYuYNYH/ArcGIS/rest/services/PARCEL_GEO/FeatureServer/0';
export const cityHelp = 'https://www.seattle.gov/construction-and-inspections/resources/research-a-project';
export const useHelp = 'https://www.seattle.gov/construction-and-inspections/permits/permits-we-issue-(a-z)/construction-permit---establishing-use';
export const code = 'https://library.municode.com/wa/seattle/codes/municipal_code?nodeId=TIT23LAUSCO_SUBTITLE_IIILAUSRE_CH23.47ACO_23.47A.004PEPRUS';
export const ordinance = 'https://seattle.legistar.com/LegislationDetail.aspx?GUID=BE94A92B-AE2B-4714-B644-1DEFBE30E86B&ID=7423062';
export const effectiveDateSource = 'https://www.seattle.gov/planning-and-community-development/comprehensive-plan';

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

const isPin = (pin) => typeof pin === 'string' && /^[0-9]{10}$/.test(pin);

export function queryUrl(pin) {
  if (!isPin(pin)) throw new Error('Enter exactly ten parcel digits, including leading zeroes. Addresses are not accepted.');
  return parcelSource + '/query?' + new URLSearchParams({
    where: "PIN='" + pin + "'", outFields: 'PIN,BASE_ZONE,ZONING,MIO_NAME,LANDMARK',
    returnGeometry: 'false', f: 'json',
  });
}

export async function getJson(url, request = fetch) {
  const res = await request(url, { signal: AbortSignal.timeout(15000), credentials: 'omit' });
  if (!res.ok) throw new Error('The City data service did not respond successfully.');
  const body = await res.json();
  if (!body || body.error) throw new Error('The City data service returned an error.');
  return body;
}

export function evaluate({ pin, use, prior, metadata, data, now = Date.now() }) {
  if (!isPin(pin) || !['retail', 'office'].includes(use) || !['unknown', 'reported', 'record'].includes(prior)) {
    throw new Error('Choose a supported use and prior-use evidence status, and enter a confirmed parcel number.');
  }
  const stop = (category, reason) => ({ category, reason, rule: null, approval: false });
  const stamp = metadata?.editingInfo?.dataLastEditDate;
  if (!Number.isFinite(stamp) || stamp > now || now - stamp > 120 * 86400000) {
    return stop('source-stale', 'The listed City data edit date is missing, invalid, or over 120 days old. Confirm current zoning with SDCI.');
  }
  if (!Array.isArray(data?.features) || data.exceededTransferLimit) {
    return stop('source-incomplete', 'The GIS response was incomplete. No district was inferred.');
  }
  const rows = data.features.map((record) => record?.attributes);
  if (!rows.length) return stop('unknown-parcel', 'No City GIS row matched that PIN. Check it in King County iMap or ask SDCI.');
  if (rows.some((r) => r?.PIN !== pin || typeof r.BASE_ZONE !== 'string' || !r.BASE_ZONE || typeof r.ZONING !== 'string' || !r.ZONING)) {
    return stop('source-incomplete', 'At least one GIS row is missing parcel or zoning data. No district was inferred.');
  }
  const zones = [...new Set(rows.map((r) => r.ZONING))];
  const bases = [...new Set(rows.map((r) => r.BASE_ZONE))];
  if (zones.length !== 1 || bases.length !== 1) return stop('multiple-designations', 'The parcel has multiple GIS zoning designations. Confirm the site-specific designation with SDCI.');
  const district = /^(NC2|C1)(?:-|$)/.exec(bases[0])?.[1];
  if (!district) return stop('unsupported-district', 'Only NC2 and C1 base districts are covered. Ask SDCI for this parcel.');
  if (rows.some((r) => (r.MIO_NAME || '').trim() || (r.LANDMARK || '').trim().toUpperCase() === 'Y') || /P(?:\s|$)/.test(zones[0])) {
    return stop('overlay-follow-up', 'The City GIS row flags a pedestrian designation, landmark, or institution overlay. Ask SDCI before relying on a base district table.');
  }
  const [row, cell, question] = matrix[district][use];
  const recordQuestions = {
    unknown: 'Obtain the last approved permit or occupancy record that identifies the specific tenant space and its legally established use.',
    reported: 'Corroborate what the landlord or earlier occupant told you with the last approved City record for this tenant space.',
    record: 'Bring the record you located to SDCI and verify that it applies to this tenant space. PermitProof has not checked that record.',
  };
  return {
    category: 'source-linked-checklist',
    approval: false,
    district,
    zoning: zones[0],
    sourceDate: new Date(stamp).toISOString().slice(0, 10),
    rule: { code: cell, locator: 'SMC §23.47A.004 Table A, row ' + row, url: code, ordinance, effectiveFrom: '2026-01-21', effectiveDateSource },
    questions: [
      question, recordQuestions[prior],
      'Does the site have an overlay, pedestrian restriction, or environmental constraint? This lookup cannot rule those out.',
      'Does the proposal change the legally established use or occupancy? Confirm the required permits and approvals with SDCI before signing.',
    ],
  };
}
