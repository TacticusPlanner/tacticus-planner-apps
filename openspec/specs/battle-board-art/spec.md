# battle-board-art Specification

## Purpose

Ship the game's own render of every board a battle uses, generated from the pinned datamine, so no battle view is left without a picture of its board.

## Requirements

### Requirement: Board art ships for every board a battle uses

The app SHALL ship the game's board art for every board a battle of the pinned datamine uses: every `BoardId`/`boardId` in `battles/campaigns.json`, `battles/battleSets.json`, `liveEvents/linearHeroEvent.json`, `liveEvents/mowEvent.json`, `guildBoss/guildBossSeasonDataConfigsGDTO.json` and `guildWar.json`. Each board SHALL ship as `curated/boards/{id}.webp` (360 px) and `curated/boards_large/{id}.webp` (1080 px), scaled from data-mines `sprites/boards/{id}_Visual.webp`. No other board picture folder SHALL ship.

#### Scenario: A quest board that had no picture

- **GIVEN** quest event board `C4_02`, which had no curated picture
- **WHEN** the app is built
- **THEN** `curated/boards/C4_02.webp` and `curated/boards_large/C4_02.webp` ship

### Requirement: The board art is generated from the pinned datamine

`pnpm datamine:boards` SHALL read the battle configs of the pinned datamine, fetch the art of every board they use, write both sizes, delete the files of boards no battle uses and write the generated board id list. It SHALL fail, naming the board, when the datamine has no art for a board a battle uses. A datamine bump SHALL run it, so a new board's art ships in the bump.

#### Scenario: A bump adds a board

- **GIVEN** a datamine bump adds a campaign battle on `C9_01`
- **WHEN** `pnpm datamine:boards` runs
- **THEN** `C9_01` joins the id list and both folders

#### Scenario: The datamine has no art for a board

- **GIVEN** a battle uses `sr_02` and the datamine has no `sprites/boards/sr_02_Visual.webp`
- **WHEN** `pnpm datamine:boards` runs
- **THEN** it fails naming `sr_02`

### Requirement: The board id list and the folders cannot drift

A test SHALL fail when the generated board id list and either board folder name different boards. A board id outside the list SHALL resolve to no picture, so no page requests a file that does not ship.

#### Scenario: A file removed by hand

- **GIVEN** `curated/boards_large/C1_15.webp` is deleted but the list still names `C1_15`
- **WHEN** the tests run
- **THEN** the drift test fails naming `C1_15`
