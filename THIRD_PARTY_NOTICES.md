# Third-party notices

The public web demo itself adds no package dependencies. City of Seattle OPCD parcel attributes shipped with the demo are not a software dependency; their copyright and the missing OSI licence are recorded in [docs/data-sources.md](docs/data-sources.md).

The CLI's directly declared dependencies are yaml (ISC), TypeScript (Apache-2.0), Vitest (MIT), and @types/node (MIT); the latter three are development tools. Node.js carries its own license and bundled dependency notices. See each resolved package under the lockfile when distributing a packaged CLI.
