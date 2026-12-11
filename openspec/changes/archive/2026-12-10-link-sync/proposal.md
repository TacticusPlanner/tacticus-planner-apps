## Why

Players type Incursion stars, campaign medals and Lightning Victory, and the Onslaught position in by hand because the public Tacticus API does not return them. On Windows the game writes the player's own state to `user_progression.json` (no secret). Tacticus Planner Link, a small tray helper (`TacticusPlanner/tacticus-planner-link`), serves that file on `127.0.0.1`; the web app parses it and sends the result to the API. Decision record: `tacticus-planner-docs` feature page `tacticus-planner-link.md` and ADR 0012.

## What Changes

- `@workspace/link-extractor` package: zod schemas for the version 1 paths of the file (Incursion `MowEvent.eventProgress`, `campaigns.data`, `onslaught.data`, `player.name`) and a pure function from file text to the `link/sync` request sections. A section whose shape does not match is reported as `formatChanged` and left out. A redacted fixture from a real file (only the version 1 parts, the player renamed, no names or ids of other players).
- Behind `VITE_TACTICUS_LINK=true` (set only in `apps/web/.env.staging`): a Link icon in the desktop header opening a Link dialog that checks `http://127.0.0.1:<port>/v1/status` on open (not-running and no-game-file states, Tacticus PC requirement, stale-file hint), **Sync** (reads `/v1/files/user-progression` only after the click) and **Upload file** (folder-path help, then the same parser), a wrong-account warning when the file's player name differs from the synced one, the upload to `POST link/sync` with the player's normal token, and a summary of what changed. Sync is always sent right away, no review step.
- The Incursion, campaign battle and Onslaught views show "From your game file, <time>" from `GET link/sync` for sections Link wrote; overrides are re-fetched after a sync.

## Capabilities

### New Capabilities

- `link-sync`: the extractor, the Link dialog, Sync and Upload file, and the game-file source lines.

## Impact

New workspace package, Link files in the `player-data-sync` feature, a new env flag. Consumes `POST/GET link/sync` from the API companion change `link-sync` (re-pin the OpenAPI artifact after the API merges). No change for users while the flag is off (production).
