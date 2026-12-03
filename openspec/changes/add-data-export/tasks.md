# Tasks

## 1. Export model (PR 1)

- [x] 1.1 Scaffold `widgets/data-export` (model/, ui/, index.ts public API) and verify `pnpm lint:fsd` passes with the account card, `app/providers` and `pages/my-game` as its only consumers.
- [x] 1.2 Section and format types, defaults and section availability (roster synced or not) in `model/export-sections.ts`; verify with `export-sections.test.ts`.
- [x] 1.3 Collection records (owned characters and MoWs, locked units with shards; rarity, stars, stars level, rank, level, xp, shards, abilities, upgrades applied, equipment) in `model/collection.records.ts`; verify `collection.records.test.ts` covers the Legendary Diamond 1 example, a MoW and a locked unit.
- [x] 1.4 Inventory records (upgrades, equipment, resources by alliance and rarity, zero amounts left out) in `model/inventory.records.ts`; verify `inventory.records.test.ts` covers the 12 Legendary Imperial orbs example.
- [x] 1.5 Goals, projects and teams records (archived goals included, project names on goals, teams in saved order) in `model/goals.records.ts`, `projects.records.ts`, `teams.records.ts`; verify their tests cover each goal type and a team with a MoW.
- [x] 1.6 Campaign progress records (standard, mirror, elite, elite mirror, event; medals through `trackMedalStats` / `eventTrackMedalStats` when overrides loaded) in `model/campaigns.records.ts`; verify the 75-battle example (50 completed, 67%) and a row without medal data.
- [x] 1.7 `ExportDocument` envelope and JSON writer (`format`, `version` 1, `exportedAt`, `appVersion`, `rosterSyncedAt`, only ticked sections) in `model/export-document.ts`; verify `export-document.test.ts` matches the Goals + Teams scenario.
- [x] 1.8 File naming (slug, `player` fallback, local date, single-table suffix) in `model/export-file.ts`; verify the "Space Wolf" scenarios in `export-file.test.ts`.

## 2. Dialog and account menu (PR 1)

- [x] 2.1 `shared/lib/browser/download-file.ts` (`downloadBlob`, object URL revoked after); verify with a jsdom test.
- [x] 2.2 `use-export-inputs.ts`: chunk, catalog and server reads mounted only while the dialog is open, per-section status and count lines; `use-export-choices.ts` remembers sections and format through the stored-preference helpers (which fall back when storage fails); verify in `export-data-dialog.test.tsx` that the menu choice is remembered and the Collection shortcut's is not.
- [x] 2.3 `ExportDataDialog` (`ResponsiveDialog` narrow): six checkboxes with counts, the file hint (the format toggle lands with CSV in 3.2), roster-missing note linking to Account settings, synced-ago line, busy and error states, Close and Export data; verify `export-data-dialog.test.tsx` covers nothing ticked, unsynced roster, a failing section and a successful JSON download.
- [x] 2.4 "Export data" row (`FileDown`) after Import from V1 in `AccountCard`, `onExportData` wired in `app/providers/auth-control.tsx` with the dialog lazy-loaded; verify `auth-control.test.tsx` shows the row in order on desktop and mobile and opens the dialog, and that `pnpm --filter web bundle:budget` passes in CI.
- [x] 2.5 `data_exported` analytics event (`sections`, `format`, `source`); verify the dialog test asserts the payload has no data values.
- [x] 2.6 i18n keys for the dialog, sections, hints, errors and menu row in en, de, es and fr (real translations); verify every locale has the same keys.

## 3. CSV and Collection shortcut (PR 2)

- [x] 3.1 CSV writer: table definitions for `units`, `upgrades`, `equipment`, `resources`, `goals`, `projects`, `teams`, `campaigns`; RFC 4180 quoting, BOM, `; ` list joins and the formula guard; verify `export-csv.test.ts` covers the comma/quote/newline note, `=HYPERLINK("x")` and -3.
- [x] 3.2 Add `fflate`, zip several tables via dynamic import, single table as `.csv`; verify `export-download.test.ts` covers the Collection + Inventory zip contents and the dialog hint "A .zip with N .csv files".
- [x] 3.3 CSV column headers translated in en, de, es and fr; verify every locale has the same keys.
- [x] 3.4 Collection "Export" button in the Find slot after Snapshots, signed-in only, opening the dialog with only Collection and not persisting the choice; verify `collection-page.test.tsx` covers opening and signed out, and `export-data-dialog.test.tsx` that the account menu's choice is kept.
- [x] 3.5 iOS standalone fallback through `navigator.share` when files can be shared; verify with a unit test of the branch.

## 4. Desktop verification (at or above 768px)

- [ ] 4.1 On the local stack with the test account (synced roster, goals, a project, teams), open Export data from the account menu at 1440px, export JSON and a CSV zip, and check the files open (JSON parses; CSVs open in a spreadsheet with accents intact).
- [ ] 4.2 Open Export from the Collection page at 1440px and check only Collection is ticked and the account menu choice is unchanged afterwards.

## 5. Mobile verification (below 768px)

- [ ] 5.1 In a 390px same-origin iframe, open Export data from the mobile account drawer and check the full-screen sheet, footer buttons and that the export downloads.
- [ ] 5.2 In the same iframe, check the Collection Export button fits the Find row without horizontal scroll at 420px.

## 6. Gates

- [ ] 6.1 Targeted tests, `pnpm typecheck`, `pnpm lint` and `pnpm lint:fsd` pass locally on changed files, and CI (`pnpm test:run`, build) is green on both PRs.

## Workflow follow-up

- After both PRs merge: add the change to the draft UserJot changelog with REQ-170 linked, then sync and archive this change.
