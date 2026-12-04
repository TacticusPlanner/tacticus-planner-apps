## Why

V1's Guild Performance lets a guild see who hit how hard, the best hits per boss and how many tokens each loop cost. V2 has the gated data source (`guild-raid-access`) but no page. This change ships Slice 5 of the port, built to the "Guild Performance V2 — build handout for Claude Code" (and its design canvas): the shared shell, and the Damage, Leaderboard and Loops tabs.

## What Changes

- New pages Damage, Leaderboard and Loops at `/guild/raid/*`, in a **Guild Raid** nav group of the Guild section, sharing one layout with a toolbar per page holding the Season select, Filters, the Player select (Damage), freshness and a leader-only Refresh, with an access notice under it. The handout's "Shell C" rail was adapted to the V2 style guide.
- One filter for every tab, in the URL: a boss × rarity pick, Encounters (Boss · Primes · All), Damage (Battle · Bomb · All) and Include killing blows. It persists across tabs, defaults to the API's automatic pick, and is edited in a popover on desktop and a bottom sheet on mobile.
- **Damage**: a whole-season totals line with "Copy season summary"; an encounter list with "All encounters" first; a detail panel with stats, the best hit, a spread strip and a hit table that virtualises a full season.
- **Leaderboard**: top hits per boss and per prime, top N capped at 5, rank badges, share-of-best bars.
- **Loops**: boss cards with one bar per loop and four metrics (tokens, tokens per 10M HP, players, bombs); two bar scales; kill/alive/skip marks; season summary tiles; a boss dialog.
- What each access level sees follows the handout's tables. Other players become "Guildmate" below Whole guild, teams fewer than 3 players used show as "Team hidden", the caller's rows always say "You", and the shared states cover loading, failure, no season, empty filter, no boss picked, awaiting confirmation, own hits only and no access.
- Image capture on every table and chart card, a tour per tab plus shell steps, and every string in en, de, es and fr.
- Guild navigation gains **Performance**.
- Damage is the default tab until Slice 6 adds Overview and Your overview.

Out of scope: Raid settings, the guild default filter and the default tab per role (all three come with Raid settings), the Slice 6 tabs, leaderboard depth past 5, and season dates (the API has none).

## Capabilities

### New Capabilities

- `guild-performance-shell`: the route, header, tabs and toolbar, filters and boss × rarity picker, URL state, access levels and their copy, shared states, number formats and bands, capture, and tours.
- `guild-performance-damage`: the Damage tab.
- `guild-performance-leaderboard`: the Leaderboard tab.
- `guild-performance-loops`: the Loops tab.

### Modified Capabilities

- `app-navigation`: the Guild section gains a Performance child.

## Impact

- **New page slice** `pages/guild-performance`, and a new entity `guild-raid/performance` (API reads, query keys, formatters, access flags, raid display pieces).
- **New dependencies**: `@tanstack/react-virtual` (the hit table) and `modern-screenshot` (capture, as in V1).
- **New i18n namespace** `guildPerformance` in all four locales, plus tour keys.
- **API**: pins the companion `tacticus-planner-api` change `guild-performance-slice-5`, which applies first. It adds the `latest` season, loop outcomes, fight-order fields and `overall` to the reads that `guild-raid-access` added.
- **Re-scopes** the planned apps change `guild-raid-access`: its access card and readiness opt-out move to the later Raid settings change, and only its privacy update remains. That is done in that change, not here.
