## Why

Only Guild War maps are drawn the way the game shows them: the board art cropped to the battle grid, with the hex grid and both sides' deployment hexes. Legendary Event and quest battles show hand-made crops with the spawns painted in, Incursions show the plain art (and a broken image for 8 boards with no picture), guild raids and campaigns show no board, and many boards have no picture at all (45 of 83 quest boards, 7 of 83 LE boards). The game ships the art of every board (data-mines `sprites/boards/`), and the API now serves every board's grid and spawn sets, so every mode can be drawn like Guild War with no gaps, and a game update can't leave a board without a picture.

Companion API change: `battle-boards-for-all-modes` in `tacticus-planner-api` (the `battle-boards` dataset and `spawnPointsSet` on every battle kind). The API half applies first.

## What Changes

- A `pnpm datamine:boards` generator scales the game's board art (`sprites/boards/{id}_Visual.webp`, 2048 px) of the pinned datamine into one `curated/boards/` folder (360 px) and `curated/boards_large/` (1080 px) for every board a battle in the pinned datamine uses (campaigns, Legendary Events, quest events, Incursions, guild raids, Guild War). It fails when the datamine has no art for one. It replaces `le_maps/`, `quest_maps/`, `incursion_boards/`, `guild_war_boards/` and `guild_war_boards_large/` and their id lists with one generated `BATTLE_BOARD_IDS`; a test fails when the list and the folders drift.
- The client syncs the new `battle-boards` dataset (optional, so an API without it leaves the client ready).
- One shared board preview draws any battle's board with the shared `BattleBoard`: the art cropped to the grid, the player's deployment hexes in blue and the other sides' in red, blocked hexes shaded. It replaces the image in the Legendary Event battle preview, the quest battle detail and the Incursion node card, and is added to the campaign battle dialog (Library campaigns, Today, Home, HSE, HRE) and the raid encounter detail. Guild War's pictures move to the shared folder.
- No art and no grid shows "Map not available"; grid without art draws the hexes on a plain background; art without grid (dataset not served yet) shows the plain art. No mode builds a URL for a missing file any more (the Incursion broken image).
- The 11x12 visual boards (PvP-style boards used by 122 campaign, quest and Incursion battles) get an art fit, so their grid lines up too.

## Capabilities

### New Capabilities

- `battle-board-art`: where board art comes from, the shipped folders and the drift check.
- `battle-board-preview`: the shared board preview and where it is shown.

### Modified Capabilities

- `legendary-event-battle-preview`: the battle map is the shared board preview.
- `quest-event-battle-detail`: the board is the shared board preview.

## Impact

- `apps/web/scripts/datamine-boards.mjs` (new), `datamine/files.txt` (battle configs), `public/game_catalog/curated/boards*/` (about 640 boards, about 100 MB, replacing about 24 MB of curated maps), `packages/game-catalog` (generated board ids, `battleBoardImage`/`battleBoardImageLarge`, `battle-boards` schema and query; `legendaryEventMap`, `incursionBoardImage`, `guildWarBoardImage*`, `LE_MAP_IDS`, `QUEST_MAP_IDS`, `GUILD_WAR_BOARD_IDS` go).
- `shared/battle-board` (11x12 art fit, grid with no art), `widgets/battle-preview` (`BoardMap` draws the board), LE battles, quest battle detail, Incursion node card, campaign battle dialog, raid boss detail, Guild War map picker.
- The `tp-bump-datamine` skill (tacticus-planner-dev) runs `pnpm datamine:boards` in the bump.
- Deploy size: static assets grow by about 75 MB net; staging's Static Web App (Free, 250 MB) still fits.
