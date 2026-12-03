## Why

The Guild Raid pages open on Damage with the API's automatic filter for everyone, and a guild has nowhere to record the boss and prime modifiers it plays around. Leaders need to set where their guild lands, which view each page opens with, and the season's modifiers, and everyone should get those choices without doing anything. The companion API change `guild-raid-settings` stores them.

## What Changes

- **Raid defaults card** in Guild Settings, for confirmed Leaders and Co-Leaders:
  - the first Guild Raid page for Leaders, Co-Leaders and Officers, and for Members;
  - the default filters: Bosses Automatic or a custom boss × rarity pick, plus Encounters, Damage and Kills;
  - each field saves as it changes (no Save button), with "Last changed by" and a conflict message.
- **Boss and prime modifiers card** in Guild Settings, for the same leaders: a text field per Legendary and Mythic encounter of the latest stored season that saves on Enter or when left, and a "Copy from season" menu.
- **First page:** `/guild/raid` opens the caller's role group's first page. A page the app has not built yet opens Damage.
- **Default filters:** a Guild Raid page with no filter in its URL uses the guild's default filters instead of the API's automatic pick. The filter count, the "Default view" summary line and Reset all measure against that default.
- **Loop and enemy positions (with the API change):** the API's automatic pick becomes the loop (the season's five highest sets), and an enemy is keyed by its position instead of its unit, so Silent King's two Menhir primes are two enemies. The web keys enemies by `<Difficulty>:<set>:<encounterIndex>` and words Automatic as "the loop".
- **Leaderboard and Loops layout:** Leaderboard shows one row per boss set (left prime, boss, right prime). Loops shows the pick's boss cards side by side with compact loop rows; on mobile they scroll sideways.
- **Order and defaults:** Loops reads in fight order left to right (L4, L5, M1, M2, M3); Leaderboard (and, until it was removed, the Damage encounter list) read the highest set first (M3 at the top). Encounters defaults to boss and primes, and the third Encounters and Damage options read "Boss + primes" and "Battle + bombs" instead of "All".
- **Loops dialog:** the boss dialog on Loops shows the season's modifiers under the boss and each prime, and hides empty ones.
- **Shared filter pieces:** the boss × rarity grid and the filter body move from `pages/guild-performance` to a new `features/guild-raid-filters`, so Guild Settings can reuse them.
- **Tour and strings:** Guild Settings' tour gains a step per card. The new strings come in en, de, es and fr.
- **Who sees each page:** the Raid defaults card lets leaders hide each built Guild Raid page from Officers or Members (with the API change). Leaders and Co-Leaders see every page, everyone sees Your overview, and the guild Overview starts hidden from Members. A hidden page leaves the nav and opens the role's first visible page.
- **Privacy:** the Raid defaults card sets how many players must have used a team before others see it (1 to 10, default 3) and whether others' top hits are named below Whole guild (with the API change). The Team hidden tooltip and the access notice follow both.
- **Target column:** the Damage hit table shows a Target column with the encounter's icon, name and rarity whenever its hits cover more than one encounter, and hit cards show the same line.
- **Hit list filters:** the Damage hit list filters by player, target, time and team (heroes it must hold), in the browser and kept in the URL; the figures above follow them at Whole guild (and the caller's own figures at Own hits only), and stay the summary's at the levels between, where the browser has only the caller's hits. The encounter list beside the detail is removed; the Target filter replaces it. The toolbar Player select goes too; the hit list's Player filter replaces it.

- **No feature flag:** Guild Raid is not released until it is ready, so it ships in one release with the API change instead of behind `GuildRaidPerformance`; the nav entries, `/guild/raid` and Guild Settings' Raid and Personal tabs are always there.
- **Testing switches on staging:** the guild role switch shows in development and in builds with `VITE_GUILD_TESTING_SWITCHES=true` (staging), where the API now allows it.

## Capabilities

### New Capabilities

- `guild-raid-settings`: the two Guild Settings cards, the first-page landing, the guild default filters on the Guild Raid pages, and the modifiers in the Loops dialog.

### Modified Capabilities

- `guild-performance-damage`, `guild-performance-leaderboard`, `guild-performance-loops` and `guild-performance-shell` (from `guild-performance-slice-5`, which archives first): the set rows, the card order, the side-by-side Loops cards, and the boss picker by position (a row per rarity, a chip per set led by its code).

The first page and the default filters refine `guild-performance-shell` from the in-flight change `guild-performance-slice-5`, which is not in the main specs yet. They are written here as new requirements, and design.md says which shell defaults they replace.

## Impact

- **API contract and settings slice:** `openapi/api.json` and `schema.d.ts` pulled from the API change. A new `entities/guild-raid/settings` slice holds the reads, writes and query keys.
- **Filter feature:** `features/guild-raid-filters` holds the moved grid and filter body, plus the Raid defaults card. `features/guild-raid-modifiers` holds the modifiers card.
- **Pages:** `pages/guild` (Guild Settings route and tour) and `pages/guild-performance` (index route, layout defaults, Loops dialog).
- **Locales:** `common` and `guildPerformance` in en, de, es and fr.
- **Order:** builds on `guild-performance-slice-5` (the Guild Raid pages) and on this repo's `guild-raid-access` change, whose raid access card sits above the new cards. The companion API change `guild-raid-settings` applies first.
