# Data sources

Retrieved 4 December 2026 at 23:47:01.514Z. Counts below are from that run. The public demo does not invent parcel rows.

## City parcel layer

| Item | Value |
| --- | --- |
| Name | King County Tax Parcel Polygons with select City of Seattle geographic overlays (`PARCEL_GEO`, layer 0) |
| Service | [FeatureServer layer 0](https://services.arcgis.com/ZOyb2t4B0UYuYNYH/ArcGIS/rest/services/PARCEL_GEO/FeatureServer/0) |
| ArcGIS item | [`d68452b5929e4d43a99201eb50ab231f`](https://www.arcgis.com/home/item.html?id=d68452b5929e4d43a99201eb50ab231f) |
| Seattle catalog | [`gukm-4mcu`](https://data.seattle.gov/d/gukm-4mcu) |
| Publisher | City of Seattle ArcGIS Online, contact `Planning_SeattleCityGIS` |
| Copyright text | City of Seattle, Office of Planning and Community Development |
| What a row is | The City says the layer is the intersection of tax parcels with zoning and other overlays, including rights-of-way. A row is not one tax parcel. |
| Feature rows | 238,630 (`where=1=1`, `returnCountOnly=true`) |
| Distinct PIN values | 189,302 (`returnDistinctValues=true` on `PIN`) |
| PIN values with more than one row | 11,909 (`groupByFieldsForStatistics=PIN`, `having=COUNT(OBJECTID)>1`, `returnCountOnly=true`). This is not a count of zoning conflicts. |
| Layer `dataLastEditDate` | 1793658957164, which is 2026-11-02T22:35:57.164Z |
| Catalog `Common-Core_Last-Update` | 2026-11-02T22:36:00.000Z on `gukm-4mcu` |

The method check on PIN `2829600111` returned 2 feature rows, 1 distinct PIN, and 2 distinct `ZONING` values. That is why distinct-count and row-count are not interchangeable.

### Licence

The catalog licence field for `gukm-4mcu` is the City's no-warranty disclaimer, not an SPDX, OSI, Creative Commons, or Open Data Commons identifier. The same disclaimer is the ArcGIS item's `licenseInfo`. Seattle Open Data Policy OD-1 (1 February 2016) §1.D says datasets published on the Open Data Portal are available without a licence requirement; this record does not use that grant. A different layer, King County tax parcel centroids (`xeax-bz9e`), is marked [Open Data Commons PDDL](https://opendatacommons.org/licenses/pddl/summary/). PermitProof does not query that layer and does not apply its licence to `PARCEL_GEO`.

Copied attributes are unmodified. Geometry, addresses, ownership, taxpayer name, and valuation fields are not in the repository.

## Files in this repository

| File | Rows | Fields | SHA-256 |
| --- | --- | --- | --- |
| `web/nc2-family.json` | 5,878 data rows (`BASE_ZONE LIKE 'NC2%'`) | `PIN`, `BASE_ZONE` | `0fea3db89b1c25278fd038f173382bc36440ca9aa4e2f94a1db3bb32abf5ce76` |
| `web/snapshot.json` | 7 feature rows for 5 complete PINs | `PIN`, `BASE_ZONE`, `ZONING`, `MIO_NAME`, `LANDMARK` | `026e1ca976a7085ef39d46f1a9ddaced191e6fb21eaba731c6750118f70c6b1c` |

The NC2 extract is sorted by PIN, then base zone, so the file is stable. Duplicate pairs are kept. Empty PINs are kept as empty strings. Refresh with `node scripts/pin_snapshot.mjs` and update the published sentences in the same change. The script checks that the paged row count matches `returnCountOnly`.

Recount of `web/nc2-family.json`: **2,589 of 5,878 map rows (44.0%) use the NC2P code.** 1,440 rows have an empty PIN. 11 rows use a non-numeric placeholder (`022403HYDR`, `112403HYDR`, `122403HYDR`, `332504UNKN`, `352404HYDR`). Neither group is a ten-digit tax PIN. Of the remaining 4,081 numeric PINs, 71 have at least one plain NC2 row and one NC2P row.

The five complete snapshots, each checked with `returnCountOnly` so no row for that PIN was dropped:

| PIN | Feature rows | Zoning strings |
| --- | --- | --- |
| `9122000255` | 1 | `NC2-55 (M)` |
| `1498303170` | 1 | `C1-75 (M1)` |
| `0065000005` | 1 | `NC2P-55 (M)` |
| `0510000735` | 2 | `NC2-55 (M)` and `NC2P-55 (M)` |
| `2829600111` | 2 | `C1-75 (M)` and `C1-95 (M)` |

Attributes for the three PINs captured on 3 December 2026 match this snapshot. The service returned the two `2829600111` rows in the opposite order; the values are the same. Those earlier files remain in `tests/public-gis/`.

## Code and ordinances

| Source | Use |
| --- | --- |
| [SMC §23.47A.004, Table A](https://library.municode.com/wa/seattle/codes/municipal_code?nodeId=TIT23LAUSCO_SUBTITLE_IIILAUSRE_CH23.47ACO_23.47A.004PEPRUS) | Four cell codes and short paraphrases for general retail (row C.10.a) and general office (row C.8) in plain NC2 and C1. The Municode compilation is not copied. Read 23 November 2026. |
| [Signed Ordinance 127376, §48](https://seattle.legistar.com/LegislationDetail.aspx?GUID=BE94A92B-AE2B-4714-B644-1DEFBE30E86B&ID=7423062) and the [OPCD comprehensive plan page](https://www.seattle.gov/planning-and-community-development/comprehensive-plan) | Sources for the 21 January 2026 effective date used on a current table card. |
| [SDCI property research](https://www.seattle.gov/construction-and-inspections/resources/research-a-project) | Where the checklist sends someone when it stops. No permit record is inferred. |

## Synthetic CLI fixtures

`fixtures/registries/` is a separate offline test mode. Parcel ids start with `SYN-`. Those rows are not City data, are not served by the public demo, and are not used to fill a gap when ArcGIS is down.
