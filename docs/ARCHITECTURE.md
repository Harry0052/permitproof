# Architecture

```mermaid
flowchart LR
    A[Confirmed PIN + intended use] --> V[Strict input validation]
    V --> F[Seattle public ArcGIS adapter]
    F --> E[Freshness, row consistency, and scope checks]
    E --> R[Reviewed current Table A cell]
    E --> Q[Withhold and explain]
    R --> C[Source-linked checklist]
    P[Prior use evidence status] --> C
    T[TypeScript CLI with offline fixtures] --> S[(Node SQLite registry)]
```

The public static demonstration is separate from the existing offline fixture-mode TypeScript CLI. `web/checklist.mjs` is the portable decision function; `web/app.mjs` connects it to browser controls. Site facts and table codes are separate from proposed use and self-reported record status. Freshness is based on the provider's service edit timestamp (not a parcel-level change timestamp), and no validity beyond the current query is implied. The app neither registers users nor has a datastore for visitor input.
