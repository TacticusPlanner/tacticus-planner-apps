## Why

During a live season a guild leader needs to know who can attack now, where the guild stands on the current boss, and whether players improve from season to season. Guild Raid has no page for any of these. This is Slice 6c (#928, parent #925), the last slice of the Guild Raid pages. It is built on the Slice 6b branch (`feat/guild-raid-tokens`, #1063).

## What Changes

- **Overview** (`/guild/raid/overview`): the current boss with both primes and their modifiers, then readiness: tiles for tokens ready, bombs available and players capped, and a roster sorted capped first, with live countdowns and a comp filter. Hidden from Members by default, and the first page for Leaders, Co-Leaders and Officers.
- **History** (`/guild/raid/history`): PI by season against the guild median, with a chart and a table.
- **Your overview:** a Right now card with the caller's tokens and bomb, their tokens this season and their PI trend. A role that doesn't see the Overview also gets the guild's readiness tiles there.
- **Settings:** each new page gets its row in "Who sees each page". The readiness switch says what the guild sees now.
- **Privacy notice:** says that shared readiness is an estimate, and what it is worked out from.

### Differences from the design handout

- **Readiness is not a page of its own** (decided 2026-12-22). It would have repeated the Overview's tiles and roster, and Members could have seen only totals and their own row on it. `/guild/raid/readiness` redirects like any unknown page.
- The handout knows "shared" and "not shared". There is a third state, **No data**, while a guild's raid hits were never read and a guildmate has no recent sync. It gets its own chip and row text, so nobody looks as if they opted out.
- Token counts are **estimates**, and the pages say so and show how old the raid hits behind them are.
- The Teams column and comp filter show comps a player **has used** in the two newest seasons, not what their roster could field. The filter is labelled "Who has used".
- A prime of the current boss reads HP, Killed or Not started. "Skipped" is left out: a prime can only be skipped once its boss is dead, and then the card already shows the next boss.

The estimates and the used comps are confirmed decisions. See "Confirmed decisions" in the companion API proposal.

## Capabilities

### New Capabilities

- `guild-performance-readiness`: the readiness tiles and roster on the Overview, and the tiles on Your overview.
- `guild-performance-overview`: the guild Overview, with the current boss card and the comp filter.
- `guild-performance-history`: the History page, PI by season.

### Modified Capabilities

- `guild-performance-shell`: two more pages, a text per page for controls it does not use, and History's use of `pp`.
- `guild-performance-your-overview`: the Right now cards, the guild's totals for a role without the Overview, and their tour steps.
- `guild-raid-settings`: the landing now reaches Overview and History.
- `guild-raid-access-settings`: the readiness card describes what the guild sees now.
- `privacy-policy`: the readiness statement.
- `raid-boss-library`: prime modifiers use the game's own texts, not the data's field names. Dailies and the Overview share them.

## Impact

- **Code:** `pages/guild-performance`, `entities/guild-raid/setting`, `entities/guild-raid/performance`, a new `features/guild-raid/status` holding the boss and prime views moved out of `pages/dailies`, and the locale files in en, de, es and fr.
- **Companion:** `guild-performance-slice-6c` in `tacticus-planner-api`, which applies first.
- **Order:** #1063 merges first. The season history change (#1078) touches the same layout, and whichever merges second rebases.
- **Dependencies:** no new packages.
