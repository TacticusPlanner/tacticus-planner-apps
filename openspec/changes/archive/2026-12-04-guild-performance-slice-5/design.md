## Context

The build handout fixes what the screens do (it wins over its design canvas, which wins over the original handout). This design fixes how they fit V2.

- **API.** `guild-raid-access` serves `GET guild/raid/seasons/{season}/summary` and `/hits` with the boss × rarity filter, and `callerRaidAccess` on `GET guild`. The companion API change `guild-performance-slice-5` adds the `latest` season, loop outcomes, fight-order fields and `overall`; it applies first and is pinned in `apps/web/openapi/api.ref`.
- **Web.** Guild pages live under `/guild` with `GuildPage` as the registered-guild boundary and `war` as a sibling layout. `entities/raid-boss` and `entities/unit` render boss and hero portraits by id, `entities/guild-raid-status` reads and refreshes the raid status, and `@workspace/game-catalog` provides rarity icons.
- **Shared UI.** `shared/ui` has `RarityIcon`, `NumberStepper`, `ResponsiveDialog`, `EmptyState`, `FiltersControl`, `LiveBadge` and `EntityIcon`.
- **Libraries.** There is no charting, virtualisation or capture library; V1 used AG Grid for the hit log and `modern-screenshot` for capture.

## Goals / Non-Goals

**Goals:** the shell and three tabs to the handout, at every access level, on desktop and mobile; nothing figure-shaped computed in the web beyond the divisions the handout allows (vs-average ratio, share of best, tokens per 10M HP, loop tiles).

**Non-Goals:** Raid settings and guild defaults; the Slice 6 tabs; light-theme polish beyond using the theme's tokens; leaderboard depth past 5.

## Decisions

### Slices: one page, one new entity

- `pages/guild-performance`: the shared layout (question, toolbar, filters, access notice), the three Guild Raid pages, the URL hook and the tours. The pages are nested routes of one FSD page slice, so they share the layout without page-to-page imports.
- `entities/guild-raid/performance` (a slice in the `guild-raid` group, because Steiger allows 20 ungrouped entity slices): the API reads and query options (`summary`, `hits`, keyed by season and the serialised filter), `raidAccessFlags()` (flags from `callerRaidAccess`), `displayName()`, the formatters and `band()`, and raid display pieces (`TeamStrip`, which shows the locked team itself for a null team, `PlacementBadge`, `SpreadStrip`, `OutcomeMark`, `StatusChip`). Slice 6 pages and Raid settings will consume these through its public API.
- `entities/raid-boss` gains `useRaidBossDisplay()` (boss and prime names and portraits, moved from Dailies' Guild Raids so both pages share it) and `EncounterIcon`.
- `shared/ui` gains `StatTile` and `CaptureButton`, which carry no raid meaning. `StatusChip` stays in the entity, because its kinds (you, former, live, final, now, battle, bomb) are raid words; notices reuse the app's existing notice pattern, so no `NoticeCard` was needed. The leaderboard's place badge is `PlacementBadge`, because `shared/ui`'s `RankBadge` already means a character's rank.

### Route as a sibling layout under `/guild`

`path: "performance"` sits beside `war` under `/guild`, with its own `GuildPerformanceLayout`. It is not a child of `GuildPage`, whose summary card and claim notice would sit above the rail. The layout reads the guild query and redirects to `/guild` when the guild is unregistered or the user is unlinked. Child routes are `:tab`, and an index route redirects to `damage`.

### URL is the state; the layout owns it

`usePerformanceFilters()` in the page parses and writes `season`, `bosses`, `enc`, `dmg`, `kills`, `player` and `encounter`, and fills omitted values with defaults. The layout owns it and passes the parsed filter down, so switching tabs (a path change) keeps the query. The boss pick is serialised in the API's own form, `<bossId>:<Difficulty>`, sorted, comma-joined. That matches the API, so the query cache key, the URL and the request are the same string. The handout's `sk-L` short form would need a lookup table. The default is "omitted" (the API's automatic pick); the echoed `filter.bosses` fills the grid.

### Season bootstrap with `latest`

Without `season`, the page reads `seasons/latest/summary`, then shows the echoed `season`. It does not write the number into the URL, so a bookmark keeps meaning "newest". The `seasons` list comes from the same response. A 404 `guildRaidSeasonNotFound` on `latest` is the "No raid data yet" state.

### Data per tab

| Tab         | Reads                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| Damage      | summary (stats, list, best hit, `overall`); hits (spread, table), only when the level reads own hits |
| Leaderboard | summary                                                                                              |
| Loops       | summary                                                                                              |

TanStack Query caches by `[season, filterKey]`, so Damage, Leaderboard and Loops share one summary read per filter. Refresh (verified leaders) uses `entities/guild-raid-status`'s refresh mutation, then invalidates the performance queries. Freshness comes from the raid status read's observation time.

### Access in one place

`raidAccessFlags(level)`, a plain function over `callerRaidAccess`, maps the five levels to `seesOthers`, `seesTotals`, `seesAverages`, `seesOwnHits`, `isUnconfirmed` and `noAccess`. Tabs branch on flags only. `displayName(player, flags)` returns the label or "Guildmate" (and "You" handling); `TeamStrip` shows the locked team for a null `units`. The API already trims per level; the web still hides anything a flag forbids.

### Shell adapted to the V2 page layout (decided with the user)

Shell C's left rail, per-tab H1 and mobile tab menu break the style guide (one tab style, the shell's single `<h1>`, the toolbar slots, `FiltersControl`). The pages instead sit in a **Guild Raid** nav group beside Guild and Guild War (decided with the user, since nine tabs would not fit one strip and three of Slice 6's pages ignore the filters): the shell's header shows each page's label and description, the section menu and mobile section tabs switch pages, and each page owns a `PageToolbar`: Find = Season select, `FiltersControl` (`size="form"`, with the boss × rarity grid), Player select on Damage; Actions = freshness and leader-only Refresh. The rail's access card becomes an access notice under the toolbar with a `HintTrigger` for the ✓/✕ details; each tab's question is a `text-sm` line, not a heading. Every tab body, state and figure from the handout is unchanged. Touch targets are the app's 48px and sizes come from the theme scale (no 248px/340px/44px values).

### Desktop and mobile are two forms

| Piece             | Desktop                                               | Mobile                                     | Tour target                                        |
| ----------------- | ----------------------------------------------------- | ------------------------------------------ | -------------------------------------------------- |
| Header and pages  | shell header; section menu's Guild Raid group         | the app's mobile header; section tabs      | (none)                                             |
| Toolbar           | one row: Season, Filters, Player · freshness, Refresh | Season, Filters and Player wrap row by row | `gp-season`, `gp-filters`                          |
| Filters           | form-width dialog, applies at once                    | bottom sheet, applies at once              | `gp-filters`                                       |
| Damage encounters | 300px list beside the detail                          | horizontal card scroller                   | `gp-dmg-encounters` / `gp-mobile-encounter-picker` |
| Damage hits       | virtualised table                                     | hit cards with "Load more hits"            | `gp-dmg-hits`                                      |
| Leaderboard       | 3-across grid                                         | jump chips, one card per row               | `gp-lb-card` / `gp-mobile-lb-jump`                 |
| Loops             | 2-across cards, scale control                         | stacked cards, metric select, no scale     | `gp-loops-card`                                    |
| Boss dialog       | dialog                                                | full-height sheet                          | (none)                                             |

Targets use `data-testid` as the app's tours do, not the handout's `data-tour` attribute. The filters close with "Done" instead of "Show N hits", because a live count would need a read per change. One page tour holds the shell steps and the open tab's steps; "Tour this page" replaces the handout's per-tab "?" button.

### Virtualisation and capture libraries

`@tanstack/react-virtual` virtualises the Damage table. It is headless, so it keeps the table in V2's own markup, comes from the TanStack family already used for queries, and adds about 15 kB. AG Grid, as V1 used, would bring its own styling and filter UI. `modern-screenshot` captures cards, as in V1. Both go through the repo's dependency and vulnerability checks.

### Theme tokens, not handout hex values

The handout's colours are mapped to the theme. Bands use the theme's success, warning and destructive tokens, with chip backgrounds from the same tokens at low opacity. Slots and ranks get named tokens added to the theme. Text uses foreground and muted-foreground. A `--warning` token is added if the theme lacks one. Light mode keeps working through the tokens; the handout's dark-only scope means light is not visually reviewed in this change.

### Fight order and grouping from the API

Encounter order and prime nesting come from the summary's `enemies` order, `bossId`, `set` and `encounterIndex`. Loop cards come from `loops`, grouped by `unitSetId`, `difficulty` and `set`. The web keeps no catalog lookup of the season's line-up.

### One canonical result per tab

Each tab derives its view from the summary as served. Loop tiles and the boss dialog both derive from the same per-boss grouping of `loops`. The hit table's "vs avg" uses the selected enemy's `averageDamage`, or each hit's own enemy average on All encounters, from the same `enemies` list.

### i18n

A new `guildPerformance` namespace in en, de, es and fr, registered in the resource types. Tour copy goes under `tour.guildPerformance.*`. German labels may run about 30% longer: rail rows truncate with a tooltip, segmented controls and chips wrap. Filter summaries use one template per shape; nothing is concatenated.

### V1 parity checklist

| V1 piece                                                                           | Decision                                                                                             |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Tabs Overview, Damage, Leaderboard, Loops, Token Usage, Performance, Historical    | Damage, Leaderboard, Loops now; the rest in Slice 6                                                  |
| Season and player selectors above the tabs, disabled where ignored                 | keep, in each tab's toolbar                                                                          |
| Damage: summary tables (bosses, primes), text summary with Copy, Every-hit AG Grid | redesign: encounter workspace; keep text summary and Copy; table virtualised in V2 markup            |
| Damage: Hit type / Slot quick filters, boss picker                                 | drop: the shell's filters cover them                                                                 |
| Damage: vs avg green/red by sign                                                   | redesign: three bands                                                                                |
| Leaderboard: top N steppers, boss picker, "Other guilds"                           | keep steppers (max 5); drop picker (shell pick); "Other guilds" is Slice 7                           |
| Loops: metric switch, bar scale, boss cards, dialog, summary tiles                 | keep                                                                                                 |
| Loops: "outcomes not stored for past seasons" note                                 | drop: V2 stores HP for every season                                                                  |
| Capture-as-image buttons                                                           | keep, every card                                                                                     |
| Icons: boss portraits, hero round icons, Machine of War, rarity icons              | keep, by id through `entities/raid-boss`, `entities/unit` and `@workspace/game-catalog` rarity icons |
| Tooltips with exact numbers                                                        | keep (full figure on hover of compact values)                                                        |
| Empty "No legendary or mythic boss encounters"                                     | keep, under "Season at a glance"                                                                     |

## Risks / Trade-offs

- [The hits read for a full season is ~550 rows on every Damage visit at Whole guild] → it is cached per season and filter, and only Damage reads it.
- [`player` is set but the level later drops below Whole guild] → the hook drops `player` when `seesOthers` is false.
- [The guild default stays "automatic" until Raid settings] → the Reset copy says "default", so nothing changes in the UI when Raid settings arrives.
- [Two new dependencies] → both are small and maintained, and the vulnerability scan runs in CI.
