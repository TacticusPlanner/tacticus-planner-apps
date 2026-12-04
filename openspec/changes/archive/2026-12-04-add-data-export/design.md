# Design

## Context

Everything the export needs is already readable in the browser (see
proposal.md, Impact):

- Roster, inventory and campaign progress are player-data chunks in
  IndexedDB, read through `usePlayerChunk` (`@/shared/local-data`) and
  shared through the `["local", "player", key]` query keys.
- Display names come from the catalog datasets (`useCatalogDataset`) and
  the `characters`, `mows`, `factions`, `upgrades`, `equipmentItems`
  i18n namespaces, as `useUnitName` / `useFactionName` already do.
- Goals, projects, teams and battle-progress overrides are server data with
  existing query factories: `goalQueries.list(archived)`,
  `projectQueries.list()`, `teamQueries.list()`,
  `battleProgressQueries.current()`.
- Medal totals per campaign are already computed by `trackMedalStats` and
  `eventTrackMedalStats` (`@/features/daily-raids`) for the Campaigns and
  Campaign events pages.

The account card (`widgets/account-menu`) only raises callbacks; dialogs it
opens are mounted in `app/providers/auth-control.tsx`.

## Goals / Non-Goals

**Goals:**

- One export model that both the JSON and CSV writers read, so the two
  formats can never disagree.
- No startup-JS growth: the dialog and the zip library load on demand.
- Pure, node-testable builders for every record and every CSV table.

**Non-Goals:**

- Importing a V2 export back (V1 import stays as it is).
- A V1-compatible backup file.
- Roster snapshots and LE progress (later checkboxes if asked).
- Server-side export or any API change.

## Decisions

### D1. Owning slice: `widgets/data-export`

The export reads campaign medals through `@/features/daily-raids`, and the
dialog is opened from two places (the app shell's account menu and the
Collection page). A feature may not import a sibling feature, so the slice
is a widget, which may import features and entities. Public API
(`widgets/data-export/index.ts`):

- `ExportDataDialog` (lazy-loaded component): props `open`, `onOpenChange`,
  `initialSections?` (the Collection shortcut passes `["collection"]`; when
  given, the choice is not persisted).
- Types `ExportSection`, `ExportFormat`.

`app/providers/auth-control.tsx` and `pages/my-game` import the widget.
`widgets/account-menu` does not; it gains an `onExportData` callback like
`onInstallApp`. Alternative considered: `features/data-export` with medals
passed in from the caller. Rejected: both callers would have to load
campaign battles and overrides themselves.

### D2. One canonical export model, two writers

`model/export-document.ts` builds an `ExportDocument` (the JSON shape: the
envelope plus one record list per section) from the loaded inputs.
`model/export-json.ts` serialises it with `JSON.stringify(doc, null, 2)`.
`model/export-csv.ts` maps the same document to tables (`units`, `upgrades`,
`equipment`, `resources`, `goals`, `projects`, `teams`, `campaigns`), each a
list of column definitions `{ header, value(record) }`. Summary counts in
the dialog are derived from the same inputs, not a separate path.

Builders are split per section (`collection.records.ts`,
`inventory.records.ts`, `goals.records.ts`, `projects.records.ts`,
`teams.records.ts`, `campaigns.records.ts`) and take a `names` resolver
object, so tests pass plain maps instead of i18n.

### D3. Loading: queries mount with the dialog

`model/use-export-inputs.ts` subscribes, only while the dialog is open, to
the chunk and catalog reads and to the four server queries, through the
existing query keys, so data already cached by other pages is reused and
nothing is fetched while the dialog is closed. It returns, per section,
`loading | error | ready` plus the count line. The export button stays busy
until every ticked section is ready, then builds the file synchronously.
Archived goals use `goalQueries.list(true)`, loaded only while Goals is
ticked.

### D4. Files and download

- `shared/lib/browser/download-file.ts`: `downloadBlob(blob, fileName)` with
  an object URL and a hidden anchor, revoked on the next task. It is the
  first download helper in V2, so it lives in `shared`.
- CSV: RFC 4180 quoting, `\r\n` row ends, UTF-8 BOM, `; ` inside list cells,
  and the formula guard (leading `'` on text starting with `=`, `+`, `-`,
  `@`, tab or carriage return; numbers untouched).
- Several tables are zipped with `fflate`'s `zipSync`, imported dynamically
  only for that case. Alternatives: JSZip (about 3x larger), an `.xlsx`
  writer (much larger; the user chose `.zip`).
- File name slug: lowercase, non `[a-z0-9]` runs become `-`, trimmed,
  fallback `player`; local date `yyyy-mm-dd`.

### D5. Remembered choices

`model/use-export-choices.ts` keeps both in the `dataExport` stored
preference record: the format through `usePersistedSelection` and the
sections through `useStoredPreference` with `parseStoredSections` (known keys
only, dialog order, every section when nothing valid is stored). The shared
helpers already fall back when storage cannot be read. The choice is stored
only after a successful export. Opening with `initialSections` starts from
those sections and stores nothing.

### D6. Desktop and mobile

No behavioural split. `ResponsiveDialog` with `width="narrow"` gives the
centered dialog and the full-screen phone sheet. Footer: "Cancel" (the
ticks are kept only after an export) and the primary "Export data". The Collection page's Export button is an outline
button in the Find row on both layouts. No tour step is added: the account
menu tour does not list its rows, and Collection's tour targets stay as
they are.

### D7. Analytics

One event, `data_exported`, with `sections` (array of keys), `format` and
`source` (`account-menu` or `collection`). No data values.

## Risks / Trade-offs

- [iOS standalone PWA may open the file instead of saving it] → when
  `navigator.canShare({ files })` is true on iOS standalone, use
  `navigator.share` instead of the anchor; verify on a device before PR 2
  is marked ready.
- [Large rosters make a big JSON] → about 200 units and a few hundred goals
  stay well under 1 MB; no streaming needed.
- [Server query fails mid-export] → nothing downloads; the failed section's
  line says so and the shared read failure offers Retry (spec "An export is
  complete or not downloaded"). A file that cannot be built shows a toast and
  is reported.
- [Catalog name missing for a new unit] → the id is used as the name, as
  `useUnitName` already does.

## Migration Plan

Additive UI only; no stored data changes. Rollback is reverting the PRs.
Ships as two stacked PRs: PR 1 dialog, menu row and JSON; PR 2 CSV, zip and
the Collection shortcut.
