## Why

Tacticus Planner Link is live on staging, and Link itself collects nothing (its README promises no network use). Severyn asked what analytics we have for it (Dec 11 2026): GitHub counts installer downloads, but nothing shows how many players open the Link dialog, find Link running, or finish a sync.

## What Changes

- Three declared events from the web app's Link dialog:
  - `link_dialog_opened` with the platform (`windows`, or `mac` where the dialog offers the upload only).
  - `link_status_checked` with what the dialog found (`ready`, `noGameFile`, `notRunning`) and Link's version: the first check after opening, and each later check that finds something else.
  - `link_sync_finished` with the source (`link` or `upload`), the result (`done`, `notRunning`, `noGameFile`, `badFile`, `failed`), Link's version and how many sections the sync updated.
- No file content, player name or account data in any of them.

## Impact

- `apps/web`: `shared/analytics` (event types, PostHog mapping), `features/player-data-sync` (`link-button.tsx`, `use-link-check.ts`, `use-link-sync.ts`).
- Spec: `product-analytics` (new requirement).
