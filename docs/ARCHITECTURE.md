# Architecture

```mermaid
flowchart TD
  A[Ten-digit PIN and proposed use] --> B{Live OPCD PARCEL_GEO}
  B -->|HTTP 200 and a parseable body| E[checklist.mjs]
  B -->|timeout, network error, HTTP error, or service error| S{PIN in the five-parcel snapshot?}
  S -->|yes| N[Banner: pinned snapshot, not live]
  N --> E
  S -->|no| X[Error: no district inferred]
  E --> R[Plain NC2 or C1 table cell]
  E --> Q[Stop: pedestrian, split zoning, overlay, stale, or out of scope]
  F[nc2-family.json] --> H[Browser recounts the 71]
  T[TypeScript CLI] --> D[(Node SQLite, synthetic SYN- fixtures)]
```

`web/checklist.mjs` is the decision function. `web/app.mjs` is the page. The NC2-family extract is loaded from the same origin and recounted in the browser; it is not a substitute zoning answer for an arbitrary PIN.

A live empty result, a stale edit date, or an incomplete body stays live and fails closed. The snapshot is used only when the request itself fails and the PIN is one of the five complete records in `web/snapshot.json`. Those records were queried by PIN and checked against `returnCountOnly`.

Freshness uses the layer `dataLastEditDate`, not a parcel-level timestamp, and the window is 120 days. The page does not keep visitor input.

The TypeScript CLI remains the offline fixture path. It does not import the web modules and it does not call ArcGIS.
