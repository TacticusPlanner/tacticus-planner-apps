## Context

See proposal.md for why. The Guild Raid pages after Slice 6b:

- One layout (`pages/guild-performance/ui/guild-performance-layout.tsx`) owns the toolbar, the access notice and the shared states. Tabs are lazy child routes in `route.tsx`.
- `entities/guild-raid/setting` holds `BUILT_PAGES`, `SEASONLESS_PAGES`, the paths and the hidden-page rules. A seasonless page gets a small context (`flags`, `locale`) and is not blocked by the season summary.
- `entities/guild-raid/performance` holds the reads, formatters and band classes.
- The boss and prime cards, their view model and the modifier helpers live in `pages/dailies`. A page can't import another page, so the Overview can't use them there.
- `features/guild-raid/access` saves the readiness opt-out.
- The app has no chart library. Slice 6a's bars are plain elements.

## Goals / Non-Goals

**Goals:**

- One readiness view model behind the Overview and Your overview.
- Sharing the boss and prime views with Dailies without changing Dailies.
- A History chart that is usable by keyboard and screen reader.

**Non-Goals:**

- Changing how Dailies shows the player's own tokens. It keeps the synced values and never estimates.
- The season history work (#1078): loading older seasons, or its season picker.
- Editing boss and prime modifiers in Guild Settings. They come from the raid status.

## Decisions

### 1. Which controls a page uses

`SEASONLESS_PAGES` becomes a map in `guild-raid/setting`: page → `{ season: "last12" | "live", filters: boolean }`. Pages not in it use both controls. The layout reads the disabled state, the select's text and the reason from it.

| Page     | `season` | `filters` |
| -------- | -------- | --------- |
| Tokens   | `last12` | false     |
| History  | `last12` | true      |
| Overview | `live`   | false     |

`isSeasonlessPage` stays, meaning "in the map", so none of these pages waits for the season summary. History therefore needs the resolved filter in its context: `SeasonlessContext` gains `view`, `setView` and `base`. The Filters control's boss options come from the summary the layout already reads.

`BUILT_PAGES` follows the API's page order: Overview, Your overview, Damage, Leaderboard, Loops, Performance, History, Tokens. The API's `readiness` page id stays unbuilt, so the settings card gives it no row and the landing skips it.

### 2. One readiness view model that ticks

`entities/guild-raid/performance` gains `readiness()` (API, query and types) and `lib/advance-readiness.ts`, a pure function `(response, elapsedMs) → { rows, totals }`. It applies the API's regeneration step to each bucket and works the totals out again: held tokens, bombs ready and capped players change by the difference in the visible rows.

- Elapsed time is measured from when the response arrived with a monotonic clock, added to `asOf`.
- Below Whole guild the totals include rows the caller can't see. They change only by the caller's own row, and the page reads readiness again every five minutes while visible. That read is stored data only.
- `useNow` ticks once a second for countdowns under a minute, and once a minute otherwise.

`pages/guild-performance/model/readiness-view.ts` turns that into tiles, sorted rows and countdown kinds. The tiles and roster are components in `pages/guild-performance/ui/readiness/`, used by the Overview and, for the totals, by Your overview. Your overview reads readiness once and hands it to its card and its totals, so it asks for one refresh. Everything stays in one page slice, so no feature is needed.

### 3. Background refresh

`useRefreshOldHits(hitsObservedAt)` in the page's `model/` requests `POST guild/raid-status/refresh` once per mount when the hits are older than an hour or null, as Dailies does. On success it invalidates readiness and the raid status. The API's one-minute cooldown covers two pages opening in a row.

### 4. Boss and prime views move to a feature

A new `features/guild-raid/status` takes, from `pages/dailies`:

- `buildGuildRaidStatusView` and its types, the catalog resolver, and the modifier selection helpers
- the HP bar, the prime state and the modifier list as small components

Dailies' cards and the Overview's panels are built from those pieces. The cards themselves stay separate, because the Overview's three equal panels and Dailies' cards are different layouts. `buildGuildRaidResourcesView` stays in Dailies: it is about the player's own tokens.

_Alternative: put them in `entities/guild-raid-status`._ They need `entities/raid-boss` for names and modifier texts, and an entity shouldn't depend on another one.

This is a move, not a change: Dailies' tests must pass with only their import paths changed.

### 5. History's chart is SVG

`ui/history/history-chart.tsx` draws lines, the median, the reference line and the crosshair in one SVG. Its geometry comes from a pure `model/history-view.ts`: scales, line segments split at gaps, single points, labels and the tooltip's content.

- At most 30 lines over 12 seasons is small enough to draw directly, and 6a set the precedent of no chart library.
- The chart is one tab stop with arrow keys, Enter and Escape. It is a slider over the seasons whose value text reads the season under the crosshair, so assistive technology announces each move, and `aria-describedby` points at the table.

_Alternative: Recharts through shadcn's chart component._ It adds about 100 KB for one chart, and gaps, pinning and keyboard control would still need custom code.

`chart-ticks.ts` from 6a gives the y ticks.

### 6. Highlight colours

The selected player uses the primary colour. The top three use three categorical colours checked for contrast and colour-blind separation on both themes, each with its name at the line's end. The median is dashed, so no line depends on colour alone.

### 7. Desktop and mobile

|                                      | Desktop                                                                                                                                                                           | Mobile                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Readiness tiles                      | three cards in a row, chips inside                                                                                                                                                | three small tiles, chips below                                        |
| Roster (10 rows, then "Show N more") | a sortable table                                                                                                                                                                  | compact rows that open details                                        |
| Overview's boss card                 | three equal panels, modifiers as icons on the HP bar                                                                                                                              | boss at full width, primes below at full width, modifier hints on tap |
| Comp filter                          | wrapping row                                                                                                                                                                      | one row that scrolls within itself                                    |
| History chart                        | 320px tall, hover and pin                                                                                                                                                         | 240px tall, tap to pin, fewer season labels                           |
| Right now                            | three equal cards, the guild's tiles below                                                                                                                                        | one row card, two half-width cards, the guild's tiles below           |
| Tour targets                         | `readiness-tiles`, `readiness-table`, `readiness-hide`, `overview-boss`, `overview-comps`, `history-chart`, `history-player`, `history-table`, `your-right-now`, `your-guild-now` | the same, with `readiness-list` for `readiness-table`                 |

### 8. Contract

The web pins `tacticus-planner-api` `guild-performance-slice-6c` with `api:pull --local` while building, and re-pins to the API's merge commit before merge. A `GuildRaidPage` the app doesn't know still falls back to the first visible page.

## Risks / Trade-offs

- [People may take an estimate as exact] → The freshness line says "Estimated", rows show their sync age, and hits older than an hour are refreshed when the page opens.
- [Many guildmates may read "No data"] → The chip and row text say why, which also tells leaders whom to ask to sync.
- [Leaders land on a new page after the release] → It is the default #925 decided on, and a leader can change the first page.
- [Moving Dailies' code can break Dailies] → The move is its own task and commit, before anything uses it.
- [#1078 changes the same layout and season list] → Whichever merges second rebases. History takes its seasons from its own read, so it only gains older seasons.
- [Stacked on an unmerged branch] → The PR targets `feat/guild-raid-tokens` and moves to `main` after #1063 merges. Slice 6b is archived first, because this change modifies a shell requirement 6b adds.

## Migration Plan

Deploys after the API. No stored browser format changes, and rolling back the web leaves the API's new reads unused.
