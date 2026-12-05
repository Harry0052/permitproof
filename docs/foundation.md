# Foundation choices

PermitProof's existing TypeScript CLI used Node's built-in SQLite and Vitest. The public demo is static and browser-only by design, so it keeps a small ES module for the bounded current-use matrix and uses standard Fetch, DOM, and Node's test runner for the new adapter. This requires no incremental runtime dependencies, no local server secrets, and no matching algorithm for street addresses.

- [Node SQLite](https://nodejs.org/api/sqlite.html) remains the CLI registry adapter. [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) would add a native dependency without solving browser deployment.
- [Fastify](https://github.com/fastify/fastify) serves a different problem. The official GIS FeatureServer handles the data request and the new logic requires no server. Keep [Zod](https://github.com/colinhacks/zod) as a future option if this narrow public interface expands.
- [Vitest](https://vitest.dev/) remains the CLI test runner. Public demo tests use the Node standard library so validation does not depend on installing another package. Browser harnesses can be adopted separately for recurring UI checks.
- The City OPCD parcel intersection layer joins PIN and zoning. A raw assessor parcel export does not include the City's mapped base zones; GIS does not replace SDCI permit history. No address is guessed and incomplete or stale data blocks results. If the FeatureServer request fails, only a pinned complete snapshot can be shown, and the page says so.
