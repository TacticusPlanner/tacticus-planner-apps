## Context

See proposal.md for why. The Guild Raid pages (`guild-performance-slice-5`) share one layout under `/guild/raid`. It parses the view from the URL with `parseView`/`writeView` and treats omitted filter keys as the constant `DEFAULT_FILTER`, the API's automatic pick. The boss × rarity grid and the filter body are page-internal (`pages/guild-performance/ui/filters`). Guild Settings (`pages/guild`, `GuildSettingsRoute`) is a stack of independent cards, each saving on its own; the raid access card from this repo's `guild-raid-access` change joins it. The guild read carries `callerRole` and `canManageMembers` (a confirmed Leader or Co-Leader).

Companion: API change `guild-raid-settings`. It adds `GET`/`PUT guild/raid/settings` and `GET`/`PUT guild/raid/seasons/{season}/modifiers`.

## Goals / Non-Goals

**Goals:**

- One owner for the guild default filter, read before the first summary request, so a page never flashes the API's automatic view.
- Reuse the Guild Raid filter controls in Guild Settings without page-to-page or feature-to-feature imports.

**Non-Goals:**

- Token and readiness settings (Slice 6b).
- The handout's save bar. The style guide saves planner settings as they change, with no Save or Discard button (`ui-style-guide` rule 3), so there is no unsaved state and no leave prompt.

## Decisions

### Slices

| Slice                           | Owns                                                                                                        | Public API                                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `entities/guild-raid/settings`  | the settings and modifiers reads and writes, query keys, `firstPageFor(settings, role)`, `BUILT_PAGES`      | `guildRaidSettingsQueries`, `useSaveGuildRaidSettings`, `useSaveGuildRaidModifiers`, the types, `firstPageFor` |
| `features/guild-raid-filters`   | the moved `BossRarityGrid`, `bossRows`, `sortPicks`, `DIFFICULTIES` and filter body; the Raid defaults card | `GuildRaidFilterFields`, `BossRarityGrid`, `GuildRaidDefaultsCard`, `sortPicks`                                |
| `features/guild-raid-modifiers` | the modifiers card and its copy-from-season merge                                                           | `GuildRaidModifiersCard`                                                                                       |
| `pages/guild-performance`       | the layout's default filter, the index redirect, the Loops dialog's modifiers                               | unchanged                                                                                                      |
| `pages/guild`                   | placing both cards in Guild Settings, its tour                                                              | unchanged                                                                                                      |

The Raid defaults card lives in `features/guild-raid-filters` because it edits the same fields with the same controls. A separate feature could not import the grid. The modifiers card needs only `entities/raid-boss` for names and portraits, so it gets its own feature.

### The layout owns the default filter

`GuildPerformanceLayout` reads `guildRaidSettingsQueries.settings()` next to the guild read. `parseView(params, base)` and `writeView(view, base)` take the guild default as `base` instead of the module constant. `changedFilterCount` and the filter summary compare against it too. The summary query waits for the settings, and the page shows its skeleton meanwhile. A failed settings read falls back to `DEFAULT_FILTER`, so the pages still work.

The request always carries the full filter, so the API never applies its own automatic pick when the guild default differs. The URL leaves out what equals the default. A shared link therefore opens the sender's view only where it differs from the guild default; the rest follows the opener's guild, which is the same guild.

Alternative considered: applying the default on the server when parameters are absent. Rejected, because the client must still know the default to tell an explicit "Boss" apart from an omitted one.

### First page

The `/guild/raid` index element becomes a small component in the page slice. It reads the guild and the settings, calls `firstPageFor`, and redirects with the query kept. `firstPageFor` maps `Leader`, `CoLeader` and `Officer` to `firstPage.leaders` and `Member` to `firstPage.members`. It returns `damage` for any page outside `BUILT_PAGES` (Damage, Leaderboard, Loops; Slice 6 extends it).

### Cards save as they change

Each settings field writes the moment it changes: `useSaveGuildRaidSettings` applies the change to the cached settings at once, sends the full object with the cached revision, and on success stores the returned settings (with their new revision). A failure rolls the cache back and toasts; a 409 `concurrency` refetches and shows the conflict line. Saves are serialised through one mutation scope, so a quick run of grid clicks goes out one after another, each on the revision the previous one returned, and never conflicts with itself.

A modifier field is the player-name editor's pattern: a local draft that commits on Enter or blur and reverts on Escape. It sends only its own encounter, which the API merges, so two leaders editing different encounters never overwrite each other. "Copy from season" reads that season's modifiers through the same query, computes the encounters both seasons share, asks first with `ConfirmationDialog` when any of them already has a text in the shown season, and then sends those encounters in one merge.

### Loops dialog

`LoopsTab` reads `guildRaidSettingsQueries.modifiers(season)` once per shown season, with `retry: false`. It passes the texts, keyed by position, into the boss dialog, which renders them under each encounter's name. A 403 or a failed read means no texts.

### Leaderboard, Loops and the enemy key

The API now keys an enemy by `(difficulty, set, encounterIndex)` and adds those fields to comps and player rows, so `enemyKey` becomes `<Difficulty>:<set>:<encounterIndex>` everywhere: Damage's selection (an old `encounter` URL value just selects nothing), the averages, the Leaderboard's own-best lookup and the hit tables.

Leaderboard groups its cards into set rows with `encounterRows` (pages model), keeping a slot's column when a prime has no hits. With no prime in the filter a row would be a lone boss, so it keeps the plain boss grid.

Loops already showed only the pick's cards; the automatic pick (the loop) now leaves out the first-pass sets. Its cards sort by `byRarityThenSet` for display only, because the tiles' "now at" relies on `groupLoops`' fight order. The cards use `auto-fit` columns of at least 11rem, so the five loop cards share one row on desktop, and they scroll sideways with snap on mobile.

### Desktop and mobile

Both cards reflow and need no separate mobile form:

- **Grid:** it scrolls sideways inside the card on narrow screens, as in the filter sheet.
- **Modifier rows:** each set is a row of three (left prime, boss, right prime) from 768px up, and the three stack below it. Each encounter shows its name over its field.

The tour targets are `data-testid="guild-raid-defaults"` and `data-testid="guild-raid-modifiers"` on both forms. Both steps are optional, because Officers and Members never see the cards.

## Risks / Trade-offs

- [The settings read adds a request before the first summary] → it is small, cached for the session and shared by every Guild Raid page and the index redirect. The skeleton covers it.
- [A custom default names a boss pair the shown season lacks] → the grid shows it as not fought, the API matches nothing for it, and the card lists it as "not in Season N" so a leader can drop it.
- [Moving the grid out of the page breaks its tests] → the moved files keep their tests, the page's filter tests run against the feature's public API, and `pnpm lint:fsd` checks the new boundaries.
