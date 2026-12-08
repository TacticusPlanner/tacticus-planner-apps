## Context

Guild War draws its map-pool boards with `shared/battle-board`'s `BattleBoard`: the board art (hand-downscaled from data-mines `sprites/boards/{id}_Visual.webp` into `curated/guild_war_boards*`) and the grid served on each `guild-war` map. Every other mode shows a curated picture (`le_maps`, `quest_maps`, `incursion_boards`) through its own helper and id list, or nothing. The API change `battle-boards-for-all-modes` serves `battle-boards` (every served battle's board: grid, visual offsets, all spawn sets with each spawn's team) and `spawnPointsSet` on every battle kind.

## Goals / Non-Goals

**Goals:** every battle a page shows has its board drawn like Guild War; art for every board ships, generated from the pinned datamine, so a bump adds new boards' art in the same PR; nothing builds a URL for a missing file.

**Non-goals:** placing the battle's enemies on spawn hexes (wave units don't map to spawn points), boss platforms, a zoomed board view outside Guild War (later), Survival/Onslaught/Arena boards.

## Decisions

### Art: generated from the pinned datamine, one folder, two sizes

`scripts/datamine-boards.mjs` (`pnpm datamine:boards`) reads the battle configs of the pinned datamine (`campaigns.json`, `battleSets.json`, `linearHeroEvent.json`, `mowEvent.json`, guild raid season configs, `guildWar.json`, added to `datamine/files.txt`), collects every `BoardId`/`boardId`, fetches each `sprites/boards/{id}_Visual.webp` into the cache (sparse checkout of just those files; the folder is 348 MB), and writes `curated/boards/{id}.webp` at 360 px and `curated/boards_large/{id}.webp` at 1080 px (WebP q80, sharp), the sizes Guild War uses (picker tile and zoomed view). It deletes files for boards no battle uses and writes `packages/game-catalog/src/game-entities/battle-board-ids.ts`. A board with no art fails the run, naming it. It reads every raw battle (not the API's served subset), so it is a small superset of what the API serves and never misses one; the art lives in `curated/` because it is resized, not copied byte for byte (`datamines/` stays a byte-for-byte mirror).

Alternatives: keep curated crops for LE/quests (rejected: they bake in one spawn set, can't be regenerated and are the source of the gaps); serve the art from blob storage (rejected for now: needs infra; the static app fits).

### Grid: the `battle-boards` dataset, read by board and spawn set

`battle-boards` joins the synced datasets as optional. `entities/battle-board` owns `useBattleBoard(boardId, spawnPointsSet)`, which returns the art URL and maps a record and set to the existing `BattleBoardGrid` (`attackerSpawns` = team 0, `defenderSpawns` = every other team), so `BattleBoard` is unchanged for Guild War. Guild War keeps reading its embedded `board` in this change.

### Shared preview: `BoardMap` draws `BattleBoard`

`widgets/battle-preview`'s `BoardMap` takes `boardId`, `spawnPointsSet` and alt text, resolves art and grid itself, and renders `BattleBoard` with `fit="contain"` and the 1080 px art (the grid is about half the art's width, so the 360 px art would be blurry at 296 CSS px) in the existing 296 px column (desktop) or disclosure (mobile). States: art + grid → drawn board; grid, no art → hexes on the board's water colour; art, no grid (dataset absent or loading) → plain art; neither or image error → "Map not available". Every surface (LE preview, quest detail, campaign battle dialog, raid encounter detail) uses it, and the Incursion node card uses its inner `BattleBoardPicture` (no disclosure), so the placeholder logic lives once. Its copy moves to the `battleBoard` namespace, loaded without suspending the page.

### 11x12 art fit

`board-geometry`'s `ART_FITS` covers 13x14 and 13x15. 122 battles use 11x12 visual boards (PvP-style), which today get no geometry. A fit is calibrated the same way as 13x14: the art's border notches give the column and row steps and the origin, the rise per level scales with the column step as in the other two fits, and the result is checked by eye against water holes, rock blocks and raised pads (C1_01, C1_06). A size with no fit still shows plain art with no grid rather than a misaligned one.

### Desktop and mobile

No split beyond what each surface already has: desktop shows the board beside the enemies, mobile keeps the collapsed "Map"/"Board" disclosure. The Incursion node card and campaign battle dialog follow the same rule.

## Risks / Trade-offs

- [Repo and deploy grow by ~75 MB of WebP] → within the Static Web App limits (Free 250 MB staging, Standard 500 MB prod); each surface loads one board at a time, lazily.
- [The art's grid fit is empirical] → fits are per visual size and tested on several boards; a size with no fit falls back to plain art.
- [A bump adds boards] → the generator adds their art in the same bump PR; the API build fails for a served battle whose grid isn't pulled.
