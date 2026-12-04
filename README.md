# PermitProof

[![CI](https://github.com/Harry0052/permitproof/actions/workflows/ci.yml/badge.svg)](https://github.com/Harry0052/permitproof/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Live demo:** [https://harry0052.github.io/permitproof/](https://harry0052.github.io/permitproof/)

The same static page is also at [permitproof-seattle.harrymalhi.chatgpt.site](https://permitproof-seattle.harrymalhi.chatgpt.site/). GitHub Pages is the copy to keep.

**71 ten-digit Seattle parcel IDs are mapped as both plain NC2 and pedestrian NC2P.** 2,589 of 5,878 map rows (44.0%) use the NC2P code. Source: Seattle OPCD `PARCEL_GEO`, retrieved 4 December 2026. The count is recomputed in the browser from the pinned extract. It is not a permit answer.

PermitProof is a source-linked pre-lease checklist for one confirmed Seattle parcel. The checklist engine and the offline CLI are **TypeScript**. The public demo is static **JavaScript** with no runtime dependencies. It asks the City's public parcel layer for that PIN, then shows a reviewed NC2 or C1 table cell for general retail or office, or a named reason it will not.

**No use is treated as allowed.** This is not an SDCI permit decision, a zoning determination, or legal advice.

![PermitProof first screen: 71 Seattle parcel IDs are mapped as both NC2 and pedestrian NC2P](docs/screenshot-desktop.png)

![When the live GIS service does not respond, PIN 0510000735 still shows both zoning strings from the pinned snapshot and says the result is not live](docs/screenshot-snapshot.png)

## Architecture

```mermaid
flowchart TD
  A[Ten-digit PIN and proposed use] --> B{Live OPCD PARCEL_GEO}
  B -->|HTTP 200 and a parseable body| E[checklist.mjs]
  B -->|timeout, network error, HTTP error, or service error| S{PIN in the five-parcel snapshot?}
  S -->|yes| N[Banner: pinned 4 December 2026 snapshot, not live]
  N --> E
  S -->|no| X[Error: City GIS unavailable. No district inferred]
  E --> R[Plain NC2 or C1 table cell]
  E --> Q[Stop: pedestrian, split zoning, overlay, stale, or out of scope]
  F[nc2-family.json, 5878 rows] --> H[Browser recounts the 71]
```

The TypeScript CLI is a separate offline path. It loads synthetic `SYN-` fixtures through Node's built-in SQLite and never calls ArcGIS. Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What the demo covers

- Municipality: Seattle.
- Uses: general retail sales (SMC 23.47A.004 Table A row C.10.a) and general office (row C.8).
- Districts that can receive a cell: plain `NC2` and plain `C1`.
- `NC2P` and `C1P` stop as pedestrian street zones. The plain cell is not applied.
- A PIN with more than one zoning string stops. PIN `0510000735` is the worked example of NC2 plus NC2P.
- Out of scope: overlay interpretation, conditional-use advice, and filing an application.

From a clone, with no `npm install`:

```bash
npm run demo:web
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). GitHub Pages serves the same `web/` files at `/permitproof/`. Links are relative, so both origins work. The live lookup needs the City service. The five example buttons still resolve from `web/snapshot.json` when that service does not answer, and the page says it used the snapshot.

## Finding and data

| Published figure | Value |
| --- | --- |
| Numeric PINs that are both NC2 and NC2P | 71 |
| NC2P share of the NC2-family extract | 2,589 of 5,878 map rows (44.0%) use the NC2P code. |
| Whole layer | 238,630 feature rows, 189,302 distinct PIN values |
| Pinned complete parcels | 5 PINs, 7 feature rows |
| Retrieval | 4 December 2026, 23:47:01.514Z |

Licence, the empty-PIN and placeholder rows, hashes, and the fields that were not copied are in [docs/data-sources.md](docs/data-sources.md). The recount and the outage behavior are in [docs/validation.md](docs/validation.md). The City service does not declare an OSI or Creative Commons licence. The catalog entry for this layer is a no-warranty disclaimer.

## Offline CLI

The CLI is TypeScript and needs Node.js 22.13 or newer (verified on 22.23.4; this workspace used 22.23.5) and npm 10. `node:sqlite` is still experimental on Node 22.

```bash
npm ci
npm test
npm run demo
```

`npm run demo` writes `out/demo/report.json`, `out/demo/report.html`, and `out/demo/report.txt` for `fixtures/applications/valid-documented-retail.json`. Expected shape:

- exit code 0
- summary starts with `NOT AN APPROVAL`
- `confirmation_category` is `reviewed-rule`
- `selected_rule_id` is `rule-nc2-general-retail-2026`
- section `SMC 23.47A.004 Table A for 23.47A.004, row C.10.a`
- effective date `2026-01-21`, retrieval date `2026-11-23`
- `approval` is false

`npm run test:web` runs the real-data browser checks without installing the CLI toolchain. `validate` and `check` are documented in the CLI `--help` text. Exit codes: `0` finished, `2` input or registry rejected, `1` unexpected failure.

## Verify

```bash
npm run test:web
npm test
```

`scripts/pin_snapshot.mjs` re-downloads the extract and the five parcels. Run it only when you intend to refresh the published numbers, then update the sentences that quote them.

## Deployment

GitHub Actions uploads `web/` with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages` on pushes to `main`. Pages should use **GitHub Actions** as the source. The site path is `/permitproof/`.

## Roadmap

Add an overlay or occupancy source only when a City record covers it directly. Extend one reviewed table row at a time.

## License

MIT. See `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, and `SECURITY.md`.

## Contributing

See `CONTRIBUTING.md`. Changes are summarized in `CHANGELOG.md`.
