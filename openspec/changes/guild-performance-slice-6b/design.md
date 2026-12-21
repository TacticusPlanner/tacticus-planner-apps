## Context

The Guild Raid pages live in `pages/guild-performance`:

- One layout (`ui/guild-performance-layout.tsx`) reads `GET guild`, the Raid settings and the season summary.
- The layout owns the toolbar (`PerformanceToolbar`: refresh, Season, Filters) and the shared empty states (`NoSeasonYet`, `NoHitsInSeason`).
- Each tab is a child route (`route.tsx`).

Two entities hold the shared pieces:

- `guild-raid/setting`: `BUILT_PAGES`, `pagePath`, the first-page and hidden-page rules, and `useSaveGuildRaidSettings`. The save sends every settings field, on the stored revision, as each field changes.
- `guild-raid/performance`: the reads, query keys, formatters and band classes.

Guild Settings (`pages/guild/ui/guild-settings-route.tsx`) has the categories General, Raid and Personal. Its tours come from `guild.tutorial.ts` (`useGuildTutorial(<category>)`).

User settings belong to `entities/planning-setting`. `features/guild-raid-access/model/use-raid-readiness-share.ts` already saves one guild-raid preference through it with optimistic state and a revert.

This change is stacked on `guild-performance-slice-6a`, so Your overview, Performance and `pagePath` exist.

## Goals / Non-Goals

**Goals:**

- The Tokens page, its personal view and the Tokens settings category, per the build handout and #927.
- Your overview's season line.

**Non-Goals:**

- Readiness, Overview, History and the Right now cards (6c).
- A chart library: spark-bars are plain elements, like the 6a bars.
- Showing season dates in the Season select.

## Decisions

### The layout knows which pages ignore the season and filters

`guild-raid/setting` gains `SEASONLESS_PAGES = ["tokens"]`, alongside `BUILT_PAGES`. For those pages the layout:

- disables the Season select and the Filters control and keeps both focusable, with the reason as a tooltip
- skips `NoHitsInSeason`. A season with no hits says nothing about Tokens. `NoSeasonYet` still applies, because the shared summary's 404 means the guild stored nothing.
- keeps reading the summary for the season list, the freshness line and refresh, so switching tabs is instant and the toolbar reads the same everywhere

The URL view is parsed but not rewritten, so the keys survive the visit.

- _Alternative: a separate layout for Tokens._ That would duplicate the shell, nav, access card and refresh logic, which 6c's Readiness and Overview would duplicate again.

### One view-model from the tokens read

`pages/guild-performance/model/tokens-view.ts` is a pure function of `(response, bands, colourBy, now)`. It returns:

- the columns: season, label, live flag, `tokensPerSeason`, and the live column's N, M and pro-rated thresholds
- rows with per-cell `{ value, band, hatched, tooltip }`
- the Avg cells
- the guild row
- the legend entries
- the sort comparator

The desktop tables, the mobile cards and the tour all read from it, so a band is computed once. It is unit-tested with the spec's worked examples (day 9 of 13 with the break day counted, the last play day, equal thresholds, gradient). `now` is passed in, not read inside, so tests stay deterministic. The page ticks it once a minute, which is enough for a day count.

The effective bands come from `effectiveTokenBands(guildTokens, guildRaidTokens)` in the same model file: the caller's own bands if `allowPersonalBands` is on and both are set, else the guild's. They are clamped per column.

### Personal view through the user settings entity

`entities/planning-setting` gains `guildRaidTokens` in its type and save payload, defaulting to `Thresholds` with null bands when an older API omits it. A page-level hook, `useTokensView()` in `pages/guild-performance/model`, follows `use-raid-readiness-share.ts`:

- optimistic local state
- one save per change on the current revision
- a revert and toast on failure

Only Tokens uses it, so it stays in the page slice rather than becoming a feature. The editor `usePlanningSettingsEditor` joins the entity's public API, so the page does not reach into `model/`.

### The tokens read in `guild-raid/performance`

`getGuildRaidTokens()` and `guildRaidPerformanceQueries.tokens()` join the entity's API. The query key holds nothing variable: one entry per session. It is invalidated by the toolbar's refresh, like the summary.

The `403 guildRaidPageHidden` handler invalidates the Raid settings query. The layout's existing hidden-page redirect then moves the caller.

### Tokens settings card in `features/guild-raid-filters`

That feature already owns `GuildRaidDefaultsCard` and the save wiring. A new `GuildRaidTokensCard` sits beside it, and `useSaveGuildRaidSettings` adds `tokens` to the payload it builds. Guild Settings adds `tokens` to `GUILD_SETTINGS_CATEGORIES`:

- The category is listed only when `guild.canManageMembers` holds.
- A `GuildSettingsTokens` route element redirects anyone else to General.

The clamping rules (Warn below ≤ Full spend at ≤ the season's tokens) live in one pure helper, `fitTokenBands`, in `guild-raid/setting/model`. The card and the Tokens page steppers share it.

### Desktop and mobile

|              | Desktop                                                                                 | Mobile                                                                  |
| ------------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Settings     | the page's Settings dialog: Colour by, two steppers; the legend stays above the tables  | the same dialog as a sheet; the legend sits above the cards             |
| Tokens       | a table with sticky label and Avg columns, scrolling sideways when the seasons overflow | one card per player: newest 6 seasons as spark-bars, latest, avg, bombs |
| Bombs        | a second table                                                                          | folded into each card ("avg 2.5 bombs")                                 |
| Sort         | season and Avg headers                                                                  | a select (Lowest average first, Highest average first, Name)            |
| Long lists   | every row                                                                               | first 8, then "Show all N players"                                      |
| Tour targets | `gp-settings`, `tokens-table`, `tokens-bombs`                                           | `gp-settings`, `tokens-cards`                                           |

The split follows the handout's decided mobile form: a 13-column heat table is unreadable at 390px. The Tokens settings card has no separate mobile layout; it only reflows.

### Hatch and colour

The hatch is a CSS `repeating-linear-gradient` on a neutral token. Band colours reuse `guild-raid/performance/lib/band-classes.ts` (above, around, below → green, amber, red), so the light theme's AA contrast from 6a carries over. The live column is marked by one solid left edge in the Live chip's text colour (`success-foreground`), from its header through the Guild average row. The hovered row and column are veiled with an inset shadow mixed from the foreground colour, so the veil lies over a cell's band colour without replacing it.

### Contract

The web pins `tacticus-planner-api` `guild-performance-slice-6b` with `api:pull --local` while building, and re-pins to the API's merge SHA before merge. `api.ref` is already `local` for 6a.

## Risks / Trade-offs

- [Dates projected back from the anchor are wrong for old seasons] → Only the live season's day count drives colour. A final season's dates are a caption.
- [A current member who never attacked in a past season reads as hatched, not red] → The legend says "No hits recorded: not in the guild, or no attacks". The live season shows them as 0, in red.
- [The user settings revision is shared with every other user setting] → One save at a time through the editor, as the readiness switch does. A 409 refetches and reapplies the one change.
- [Stacked on an unmerged 6a] → The PR stays a draft until #1058 merges, then it is rebased onto `main`.

## Migration Plan

Deploys after the API. No stored browser format changes: personal choices live in user settings, not in local storage.
