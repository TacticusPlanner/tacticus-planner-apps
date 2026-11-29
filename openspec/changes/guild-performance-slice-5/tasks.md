## 1. Contract and dependencies

- [ ] 1.1 Pin the companion API change: `pnpm api:pull <sha>` once `guild-performance-slice-5` lands on the API branch (`--local` while building); verify `schema.d.ts` has the `latest` season, loop outcomes, fight-order fields and `overall`
- [x] 1.2 Add `@tanstack/react-virtual` and `modern-screenshot` to `apps/web`; verify the vulnerability scan and `knip` pass

## 2. Entity `guild-raid-performance`

- [x] 2.1 Add the API reads (`summary`, `hits`, `latest` support) and query options keyed by season and serialised filter; verify unit tests for the keys of equal picks
- [x] 2.2 Add the formatters (`fmtFull`, `fmtCompact`, `fmtHp`, `fmtSignedPct`, `fmtTime`) and `band()`; verify unit tests including the spec's worked examples (+30% above, 18.72M/31.00M, 2.40 tokens per 10M HP)
- [x] 2.3 Add `useRaidAccess()`, `displayName()` and `teamVisible()`; verify unit tests for all five levels
- [x] 2.4 Add `TeamStrip`, `LockedTeam`, `EncounterIcon`, `PlacementBadge`, `SpreadStrip` and `OutcomeMark` with id-based boss, hero, Machine of War and rarity icons; verify component tests

## 3. Shared UI and theme

- [x] 3.1 Add `StatTile`, `StatusChip`, `CaptureButton` (via `modern-screenshot`) and `NoticeCard` to `shared/ui`; add the band, slot and placement tokens (and `--warning` if missing) to the theme; verify component tests and that capture excludes its own button

## 4. Shell

- [x] 4.1 Add the `GuildPerformanceLayout` route under `/guild` (index → `damage`, unknown tab → `damage`, unregistered → `/guild`); verify route tests
- [x] 4.2 Add `usePerformanceFilters()` (parse, defaults, sorted pair serialisation, drop invalid values, drop `player` without `seesOthers`); verify a URL round-trip test and that a tab switch keeps the query
- [x] 4.3 Build the shared layout: the page question and the per-page `PageToolbar` (Season select from `latest`/`seasons`, freshness and leader-only Refresh), and the access notice with its "What you can see" hint per level; verify tests per level, and that mobile wraps the toolbar
- [x] 4.4 Build the toolbar's Filters (`FiltersControl` with the boss × rarity grid: row/column toggles, unfought "·", checkbox roles and labels; Encounters, Damage, Include killing blows), the Player select or locked chip, the tab question line and the filter summary chips; verify component tests for toggles, count and summary wording
- [x] 4.5 Add the shared state switch (loading skeletons, failure with Retry, no season, empty filter, no boss picked, unconfirmed banner, own-only note, no access in bare header, Former chip); verify a test per state

## 5. Tabs

- [x] 5.1 Damage: totals line with Copy season summary, encounter list with nested primes, detail card with stats from the enemy or `overall`, best hit, spread, and the virtualised hit table (All: newest first; one encounter: top 10 + Show all); level variants and mobile cards; verify tests per level, the hidden-hits count, the worked row example and the "—" average
- [x] 5.2 Leaderboard: steppers (1–5), boss then prime cards in fight order, placement ties, share bars, Guildmate and Team hidden, the Own-only best-hit view, mobile jump chips; verify tests including the 100/80/80 example
- [x] 5.3 Loops: metric and scale controls, legend, boss cards with loop rows, NOW and striped running loop, outcome marks, summary tiles, boss dialog (sheet on mobile), Own-only note; verify tests including the efficiency and tiles worked examples

## 6. Navigation, tours and copy

- [x] 6.1 Add the Guild Raid group to `nav-items.ts` (Damage, Leaderboard, Loops at `/guild/raid/*`, art or icons, keywords), with labels and descriptions in en, de, es and fr, and keep the view when a nav link opens another page; verify navigation, search, section-tab and layout tests
- [x] 6.2 Add the page tour (`guild-performance.tutorial.ts`, desktop and mobile, `data-testid` targets): shell steps then the open tab's steps, optional where hidden at the caller's level, with their `tour.guildPerformance.*` keys in en, de, es and fr; verify tour tests
- [x] 6.3 Add the `guildPerformance` namespace in en, de, es and fr, register its resource type, and translate every key at the quality of the sibling namespaces; verify the i18n completeness test

## 7. Verification

- [x] 7.1 Run `pnpm --filter web typecheck`, `lint`, `lint:fsd` and `test:run`; verify all pass
- [ ] 7.2 On the local Aspire stack, walk each tab on desktop (1280px) and mobile (390px) as Leader, Officer and Member (the dev role switch) and as an unconfirmed member; verify the handout's acceptance checklist items for the shell, access and Slice 5 tabs
