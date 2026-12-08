## Why

Battle maps show where you deploy and where enemies start, but every enemy hex looks the same and none shows who stands there. In the game, wave spawn points (every Legendary Event board, Onslaught and Space Hulk) are where enemies keep arriving, while other battles place each enemy on its own hex, and some battles field two enemy factions that also fight each other. Severyn asked (2026-12-08) for wave spawn points in yellow, styled like the player's blue hexes, and for pre-placed enemy hexes to keep their red style with the enemy's portrait and details on tap, with a second faction in purple. Severyn then asked to show where Guild Raid bosses start (several hexes, sometimes one of two places) and noted that Campaign Event final battles field those bosses too.

Companion change: `battle-board-enemies` in `tacticus-planner-api` (serves `wave` on board spawns, `bossPlatforms` on boards and `enemyLineup` on campaign, quest and Incursion battles). The API half applies first.

## What Changes

- Wave spawn points are drawn in yellow with the player hexes' outline and fill, and the legend and hex labels name them.
- Campaign, quest and Incursion boards put each enemy's portrait on its starting hex: enemy N of the battle's K-th enemy team starts on the N-th non-wave spawn point of the K-th enemy team of the spawn set (teams in ascending order). Tapping or clicking a portrait opens the same enemy details the enemy list shows.
- A second enemy faction is drawn in purple, with its own legend entry.
- Enemies that do not start on the board (past their team's spawn points, or Stormboyz, which fly in on their first turn) are counted under it.
- A Guild Raid boss encounter's board marks the boss's start platforms and stands the boss's portrait over each (one of them when there are several). A campaign lineup led by a boss on a board with a boss platform puts the boss on the platform and the rest on the other spawn points (Campaign Event final battles).
- Guild War keeps its numbered defender slots; a prime's start in Guild Raids is not known and stays unmarked.

## Capabilities

### Modified Capabilities

- `battle-board-preview`: wave spawn points, enemy portraits on their hexes, a second enemy faction and boss platforms.

## Impact

- `shared/battle-board`: hex kinds for wave spawn points and a second enemy team, enemy portraits on hexes, legend entries, theme tokens.
- `widgets/battle-preview`: places a battle's `enemyLineup` on its board and opens enemy details from a hex.
- Campaign, quest and Incursion views pass their lineup, the Guild Raid encounter its boss; OpenAPI re-pinned to the API change.
