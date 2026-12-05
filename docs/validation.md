# Validation

Status on 4 December 2026: the public checklist is checked against Seattle OPCD `PARCEL_GEO`, not against the synthetic CLI fixtures. The fixtures remain a separate offline mode and are labeled as such below.

No use is treated as allowed. `approval` stays false on every engine result in this document.

## Public layer, same retrieval

Retrieval `2026-12-04T23:47:01.514Z`. Queries and hashes are in [data-sources.md](data-sources.md).

| Check | Result |
| --- | --- |
| Feature rows | 238,630 |
| Distinct PIN values | 189,302 |
| PIN values with more than one feature row | 11,909. The City describes these as polygon intersections. This is not a zoning-conflict rate. |
| `dataLastEditDate` | 2026-11-02T22:35:57.164Z |
| Catalog `gukm-4mcu` last update | 2026-11-02T22:36:00.000Z, about three seconds later |
| PIN `2829600111` | 2 rows, 1 distinct PIN, 2 distinct zoning strings |

The NC2-family extract is 5,878 rows and matches `returnCountOnly` for `BASE_ZONE LIKE 'NC2%'`. Recount in `tests/web.test.mjs`:

| Measure | Value |
| --- | --- |
| Rows | 5,878 |
| NC2P rows | 2,589 |
| Plain NC2 rows | 3,289 |
| Share | 2,589 of 5,878 map rows (44.0%) use the NC2P code. |
| Empty PIN rows | 1,440 |
| Non-numeric placeholder rows | 11, across `022403HYDR`, `112403HYDR`, `122403HYDR`, `332504UNKN`, and `352404HYDR` |
| Numeric ten-digit PINs | 4,081 |
| Numeric PINs with both a plain NC2 row and an NC2P row | 71 |

`2589 + 3289 = 5878`. `1440 + 11 = 1451` rows are excluded from the PIN grouping. The service's distinct count for this filter is 4,087, which is the 4,081 numeric PINs plus the empty string plus the five placeholders.

## Engine results on real rows

`now` is the snapshot retrieval time, so the 120-day freshness check is the one that applied on that day. The layer edit was 32 days earlier.

| PIN | Input | Category | Selected cell | `approval` |
| --- | --- | --- | --- | --- |
| `9122000255` | retail, prior unknown | `source-linked-checklist` | `25` (Table A row C.10.a) | false |
| `1498303170` | office, prior record | `source-linked-checklist` | `35⁹` (row C.8) | false |
| `0065000005` | retail | `pedestrian-follow-up` | none | false |
| `0510000735` | retail | `multiple-designations` (`NC2-55 (M)` and `NC2P-55 (M)`) | none | false |
| `2829600111` | office | `multiple-designations` (`C1-75 (M)` and `C1-95 (M)`) | none | false |

The 3 December 2026 attribute files for the first, second, and fifth PINs match the 4 December snapshot after sorting features. Zoning values did not change between those captures. Feature order for `2829600111` did.

A constructed row with `LANDMARK: "Y"` is covered only as a logic test. It is not a City record. It returns `overlay-follow-up` and no cell.

## When the service is down

| Situation | Result |
| --- | --- |
| HTTP 503 for PIN `0510000735` | Snapshot mode. Same multiple-designation stop as the live row. Banner says the live service did not respond and names the 4 December 2026 retrieval. |
| HTTP 503 for PIN `0000000000` | `ServiceUnavailable`. Message says no zoning district was inferred. The view heading is "City GIS is unavailable". |
| Live response with an empty feature list for a PIN that is also in the snapshot | Stays live. Category `unknown-parcel`. The snapshot is not substituted. |
| Live response whose edit date is older than 120 days | Stays live. Category `source-stale`. The snapshot is not substituted. |
| Edit date missing, in the future, or a truncated feature list | `source-stale` or `source-incomplete`. No cell. |

The live request budget is 15 seconds. A timeout is an outage, not a zoning answer.

## What this does not show

- It is not an SDCI decision, a historic zoning reconstruction, or a citywide audit of every base zone.
- The 71 figure is a count of numeric PINs inside the NC2 family extract. It is not 71 parcels with a surveyed pedestrian boundary, and it is not a share of all Seattle parcels.
- MHA suffixes are copied onto the question list. They are not evaluated.
- The offline CLI timings from 23 November 2026 were not re-benchmarked for this note.

## Offline CLI fixture mode

This mode uses synthetic `SYN-` parcels. It does not call ArcGIS and it is not the public demo. The acceptance file is `fixtures/oracle/acceptance.json`, compared by `tests/evaluate.test.ts` with the hand method in `fixtures/oracle/method.md`.

Recorded on 23 November 2026, and not re-timed on 4 December 2026:

| Check | Observed then |
| --- | --- |
| `npm test` | 5 files, 35 tests passed |
| Documented retail demo | `reviewed-rule`, `rule-nc2-general-retail-2026`, section SMC 23.47A.004 Table A row C.10.a, effective 2026-01-21, retrieved 2026-11-23, `approval` false |
| Malformed input | exit 2, `MALFORMED_INPUT` |
| Unconfirmed input | exit 2, `UNCONFIRMED_INPUT` |
| 50 in-process evaluations | 3.164 ms average, under a 100 ms budget for the fixture only |
| `npm audit --audit-level=low` | no advisories |

On 4 December 2026, `npm test` passed 5 files and 35 tests, and `npm run test:web` passed 12 tests. Checklist line coverage on that run was 93.69%. The November timing was not repeated.

The pre-2026-01-21 table cell in the fixture was not transcribed from an older code edition. Reports that select that window say so. Overlay, conditional-use, and FAR interpretation stay out of both modes.
