# Proposal

## Why

V2 has no way to get a player's data out. Players want a point-in-time file
for spreadsheets and AI analysis, in a format that stays stable between
releases ([REQ-170](https://tacticusplanner.userjot.com/feedback/p/export-my-roster),
with the merged "Restore V1 Export Format" request; tracked in
[#679](https://github.com/TacticusPlanner/tacticus-planner-apps/issues/679)).
V1 exported its full backup JSON from the user menu, so users who moved to V2
lost that.

## What Changes

- New "Export data" row in the signed-in account card (desktop popover and
  mobile drawer), after "Import from V1". It opens an Export data dialog.
- The dialog lets the player tick any of six sections (Collection,
  Inventory, Goals, Projects, Teams, Campaign progress) and pick CSV or JSON,
  then downloads the file. Sections and format are remembered per browser.
- JSON is one versioned file (`format: "tacticus-planner-export"`,
  `version: 1`) with every ticked section, ids and display names side by
  side. It is a V2 format, not the V1 backup shape.
- CSV is one table per file: a single `.csv` when one table results, a
  `.zip` of CSVs when several do.
- Collection includes locked units with their shard progress. Names follow
  the UI language; ids are always included.
- The Collection page gets an "Export" button in its Find row that opens the
  same dialog with only Collection ticked.
- The export is built entirely in the browser from data the app already
  reads. No API change.

## Capabilities

### New Capabilities

- `data-export`: exporting the player's planner data (sections, formats,
  file contents, availability rules) to a downloadable file.

### Modified Capabilities

- `account-menu`: the account card gains an "Export data" row in its
  account section.
- `player-collection`: the Collection page's Find row gains an "Export"
  action for signed-in players.

## Impact

- Apps only (`tacticus-planner-apps`). No API, infra, docs or V1 change.
- New feature slice `apps/web/src/fsd/features/data-export`; a new
  `shared/lib/browser` download helper; edits to the account card,
  `app/providers/auth-control.tsx` and the Collection page.
- Reads existing data: player-data chunks in IndexedDB (`characters`,
  `mows`, `inventory-*`, `inventory`, `campaign-progress`,
  `campaign-events-progress`), the game catalog, and the existing
  `GET /api/v1/goals`, `/projects`, `/teams` and
  `/player-data-overrides/battle-progress` endpoints.
- New dependency `fflate`, loaded only when a multi-table CSV export runs.
- New i18n strings in `apps/web/public/locales`.
