# Changelog

## Unreleased

- Add a public current-only checklist that looks up confirmed parcel PINs with Seattle OPCD GIS.
- Pin the 4 December 2026 NC2-family extract and five complete parcel snapshots. When ArcGIS does not answer, those five PINs still resolve and the page says the result is a snapshot. Any other PIN stops with no district inferred.
- Put the recounted finding on the first screen: 71 numeric PINs are both plain NC2 and NC2P. 2,589 of 5,878 map rows (44.0%) use the NC2P code.
- Treat NC2P and C1P as pedestrian stops instead of an unsupported district.
- Rewrite validation so it describes the live layer. The synthetic CLI remains a separate mode.
- Add issue and pull request templates, Dependabot, and pre-commit.

## 0.1.0 — 2026-11-23

First release candidate.

- Local checklist for two Seattle commercial uses, general retail and general office, in districts NC2 and C1.
- Synthetic parcel snapshot, versioned rule rows, and confirmation categories for ambiguous addresses, multiple designations, overlays, conflicting rules, missing prior use, stale or empty snapshots, and an as-of date outside coverage.
- Command-line validate, check, and demo flows with JSON, HTML, and text reports.
- Every report sets `approval` to false.
