## Why

Slice 5 shipped Damage, Leaderboard and Loops. Guild members still can't see who hits above or below the guild average on which bosses, and Members land on Damage because Your overview (their default first page) isn't built. Slice 6a (apps #926, parent #925) adds both pages from the "Guild Performance V2 — build handout" and its design canvas (PerfDesktop, PerfPlayer, PerfMobile, YoursDesktop, YoursMobile).

## What Changes

- **Performance** at `/guild/raid/performance`. At Whole guild: four per-player bar charts (PI, average vs guild, total vs fair share, max as % of the guild's max) sorted high to low with a baseline, and a per-player boss breakdown (By token efficiency · By encounter order · Per boss/prime) with 8 rows and "Show all N players". A Player select opens one player's view: a summary bar, two per-boss charts and a hit strip. Exclude players recomputes the guild average and PI through the API. Below Whole guild: the caller's own PI on a scale, their per-boss bars against the guild average and their hit strip. On mobile: a chart switcher and ranked list, and the breakdown as expandable rows.
- **Your overview** at `/guild/raid/your-overview`. A Your season card (damage vs fair share, hits and bombs, PI, best hit), the caller's average against the guild's per encounter, their top 5 hits with teams, and "Copy my season for Discord". The handout's Right now cards (6c) and "day 9 of 14" (6b, season dates) are left out, not shown as placeholders.
- Both follow the shell's season and filters. Two new URL keys: `pp` (Performance's selected player) and `px` (excluded players), both Whole guild only.
- **Page access**: both join the built pages. Performance gets a row in Guild Settings › Raid › "Who sees each page" (shown by default); Your overview never has one, since it can't be hidden. Members now land on Your overview by default, as the Raid defaults already store.
- Nav: Your overview first in the Guild Raid group, Performance after Loops, with tour steps and every string in en, de, es and fr.

Out of scope: Right now cards, season day counts, History, Tokens, Readiness and Overview (6b, 6c).

## Capabilities

### New Capabilities

- `guild-performance-performance`: the Performance page.
- `guild-performance-your-overview`: the Your overview page.

### Modified Capabilities

- `guild-performance-shell`: the route serves the two new pages; the URL gains `pp` and `px`.
- `guild-raid-settings`: the landing opens Your overview, now built.

## Impact

- **Page slice** `pages/guild-performance`: two new tabs, their view-models and tests; route and nav entries; tour steps.
- **Entity** `guild-raid/setting`: `BUILT_PAGES` gains `yourOverview` and `performance`; `guild-raid/performance` gains the exclusion in its query keys.
- **i18n**: new keys in the `guildPerformance` namespace and nav labels in `common`, in all four locales.
- **API**: companion `tacticus-planner-api` change `guild-performance-slice-6a`, applied first: `excludedPlayers` on the summary and hits reads, `bombs` on player rows. `api.ref` stays `local` until it merges.
