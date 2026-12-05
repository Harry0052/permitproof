# PermitProof contributor guide

- Public demo: `npm run demo:web`; tests: `npm run test:web`; refresh the pinned GIS extract: `node scripts/pin_snapshot.mjs`. `node scripts/fetch_data.mjs` still writes ad-hoc PIN captures under `out/public-gis/`.
- Existing offline CLI: `npm ci`, `npm run typecheck`, `npm test`, `npm run demo`.
- Keep the public demo static. Only request a confirmed PIN from public Seattle GIS; do not ship owner information, addresses, private records, or synthetic real-world results.
- Do not treat Table A as a decision about permit approval, site use, or lease suitability. Preserve uncertainty and record dates and source links.
