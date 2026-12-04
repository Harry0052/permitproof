## What changed

## Real data

- [ ] No new parcel attributes were typed in by hand. Refreshes come from `node scripts/pin_snapshot.mjs`.
- [ ] `docs/data-sources.md` and `docs/validation.md` match the numbers on the page.
- [ ] Addresses, ownership, and geometry were not added.

## Checks

- [ ] `npm run test:web`
- [ ] `npm test` if the TypeScript CLI changed
- [ ] The outage states still say when a result is a snapshot, and they still refuse to infer a district when the PIN is not pinned.
