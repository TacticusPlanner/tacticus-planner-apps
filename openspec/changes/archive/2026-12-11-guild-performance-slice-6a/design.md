## Context

The Guild Raid pages live in `pages/guild-performance`: one layout (`guild-performance-layout.tsx`) reads `GET guild`, the Raid settings and the summary, owns the toolbar and the URL view (`model/performance-filters.ts`), and renders tabs as child routes (`route.tsx`). The entity `guild-raid/performance` holds the reads, query keys, formatters (`format.ts`, `band()`), access flags and raid display pieces (`TeamStrip`, `SpreadStrip`, markers). `guild-raid/setting` holds `BUILT_PAGES` and the first-page and hidden-page rules, which the layout, the landing and the nav (`use-hidden-guild-raid-paths.ts`) share. The app has no chart library; Loops draws its bars with plain elements.

## Goals / Non-Goals

**Goals:** Performance and Your overview per the build handout, the design canvas and apps #926; both pages joining the built-page rules.

**Non-Goals:** Right now cards and season day counts (6b, 6c); History; image share for Discord (stays text); a chart library.

## Decisions

### Bars, not a chart library

Every Performance and Your overview chart is a ranked bar list: a label, a bar whose width is the value over the list's scale, a dashed baseline and a printed value. That is what the canvas draws, it matches Loops, and it keeps the bundle as is. A shared `BarList` in the page slice takes rows `{ key, label, value, baseline, band, text }` and a scale; the four player charts, the per-boss charts and the mobile ranked list all use it. Each list is `role="img"` with a sentence label; the printed values are the data.

_Alternative:_ Recharts — adds a dependency for horizontal bars the app already draws.

### One view-model per page from the summary

`model/performance-view.ts` turns the summary (and, for one player or the member view, the hits) into one structure: player rows with PI, average, total and max and their percentages and bands, fair share, the breakdown in three orders, and the selected player's per-enemy rows and strip dots. Charts, the breakdown, the mobile list and the tour read from it, so a figure is computed once. `model/your-overview-view.ts` does the same for Your overview (stats and captions, per-encounter rows, top 5, Discord text). Both are pure and unit-tested with the spec's worked examples.

### Exclusion through the shared reads

`px` is parsed with the rest of the view and passed as `excludedPlayers` only by Performance; the summary and hits query keys include it, sorted, so equal exclusions share a cache entry. The layout's own summary read (season list, freshness) never sends it, so other pages and the toolbar keep the guild-wide figures. Performance therefore issues its own summary read when `px` is set, and reuses the layout's when it isn't. The exclusion list offers the players of the unexcluded summary, so an excluded player can be brought back.

### `pp` and `px` are Performance keys, dropped below Whole guild

`hp` already means the Damage hit list's multi-player filter; Performance needs one selected player, so it gets its own key rather than overloading `hp`. `parseView` drops `pp` and `px` when the flags lack `seesOthers`, the same way it drops `player` today, so a shared link never sends a 400-causing exclusion.

### Page ids and paths

API page ids are camelCase (`yourOverview`), routes are kebab-case (`your-overview`). A `pagePath(page)` map in `guild-raid/setting` gives the path for each built page; the layout's redirects, the landing and the nav use it instead of interpolating the id. `BUILT_PAGES` becomes `yourOverview, damage, leaderboard, loops, performance` (rail order, Overview and the rest arriving in 6b and 6c). With the default settings, Leaders, Co-Leaders and Officers (first page Overview, not built) therefore land on Your overview until Overview exists; Members land there by their own setting.

### Your overview's figures

Every Your season figure comes from the caller's `players` row and `overall`; bombs from the row's new `bombs`. Best hits and the Discord rarity lines come from the hits read, which at Own and Own-and-aggregates returns only the caller's hits and at Whole guild every hit, filtered to `isCaller`. Fair share uses `overall` (hits × average ÷ players), the same value Performance computes as the sum of rows over the count at Whole guild.

### Desktop and mobile

|                    | Desktop                                              | Mobile                                                     |
| ------------------ | ---------------------------------------------------- | ---------------------------------------------------------- |
| Performance charts | 2 × 2 cards, all players                             | one switcher (PI · Avg · Total · Max %) over a ranked list |
| Breakdown          | rows with chips, 8 + Show all                        | expandable rows, chips when opened                         |
| Player view        | summary bar, two per-boss charts side by side, strip | stacked                                                    |
| Your season stats  | 4 across                                             | 2 × 2                                                      |
| Best hits          | table with the full team strip                       | cards with the overlapped stack                            |

Tour targets are `data-testid`s present in both forms (`performance-charts`, `performance-breakdown`, `performance-player-select`, `performance-exclude`, `your-season`, `your-vs-guild`, `your-best-hits`); on mobile the chart step targets the switcher's list, which carries the same id.

### Contract

Pins `tacticus-planner-api` `guild-performance-slice-6a` with `api:pull --local` while building; re-pinned to the API merge SHA before merge.

## Risks / Trade-offs

- [Leaders land on Your overview rather than Damage until Overview is built] → it is the first built page in rail order and every leader has raid access to it; 6c moves them to Overview.
- [A second summary read while `px` is set] → only on Performance at Whole guild, cached by key.
- [Per-enemy max % at Own] → `maxDamage` is null there; the max chart is left out, as the spec says.

## Migration Plan

None. Ships behind `GuildRaidPerformance` with the rest of Guild Raid.

## Open Questions

None.
