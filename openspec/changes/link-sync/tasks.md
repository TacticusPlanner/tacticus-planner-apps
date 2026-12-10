## 1. Extractor

- [ ] 1.1 `packages/link-extractor`: zod schemas for the version 1 paths, file text → sections with hashes, `formatChanged` per section
- [ ] 1.2 Redacted fixture from the Dec 10 file with a check that no original name or id remains; unit tests incl. mutated fixtures

## 2. Web app

- [ ] 2.1 `VITE_TACTICUS_LINK` flag in shared config, set in `.env.staging` only
- [ ] 2.2 Link client: localhost status/file calls with port fallbacks, only on Sync
- [ ] 2.3 Link dialog in the desktop header: Sync, Upload file, not-running/blocked states, wrong-account warning, summary
- [ ] 2.4 `POST/GET link/sync` API calls (OpenAPI re-pinned), override refresh after sync
- [ ] 2.5 "From your game file" lines on Incursions, campaign battle and Onslaught views
- [ ] 2.6 Component and model tests
