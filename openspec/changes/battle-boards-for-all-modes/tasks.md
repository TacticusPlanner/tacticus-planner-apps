## 1. Board art

- [x] 1.1 Add the battle configs to `datamine/files.txt`; write `scripts/datamine-boards.mjs` (`pnpm datamine:boards`): collect board ids, sparse-fetch `sprites/boards/{id}_Visual.webp`, write `curated/boards` (360) and `curated/boards_large` (1080), prune, generate `battle-board-ids.ts`, fail on missing art.
- [x] 1.2 Run it on the pinned datamine; delete `le_maps/`, `quest_maps/`, `incursion_boards/`, `guild_war_boards*/` and their id lists; replace `battleBoardImage`, `legendaryEventMap`, `incursionBoardImage`, `guildWarBoardImage*` with `battleBoardImage`/`battleBoardImageLarge` over the generated ids; drift test.

## 2. Grid data

- [x] 2.1 Add the `battle-boards` schema, optional dataset key, storage model and mapper; `spawnPointsSet` on the LE battle, Incursion battle, raid encounter and campaign battle schemas and `boardId` on campaign battles (optional until the API ships).
- [x] 2.2 `entities/battle-board`: `useBattleBoard(boardId, spawnPointsSet)` returning the art and mapping a record and set to `BattleBoardGrid` (team 0 attackers, other teams defenders), with tests.

## 3. Shared preview

- [x] 3.1 `BattleBoard`: draw the grid on a plain background when there is no art; 11x12 art fit calibrated on several boards, with geometry tests.
- [x] 3.2 `BoardMap` takes `boardId` + `spawnPointsSet`, resolves art and grid, and renders the four states; tests for each.
- [x] 3.3 Use it in the LE battle preview, quest battle detail, Incursion node card (inline picture), campaign battle dialog and raid encounter detail; move the Guild War map picker to the shared art.

## 4. Wrap-up

- [ ] 4.1 Add `pnpm datamine:boards` to the `tp-bump-datamine` skill (tacticus-planner-dev).
- [ ] 4.2 Targeted tests, typecheck and lint on changed files; desktop and phone screenshots of each surface in the PR.
