## Why

Battle maps show where you deploy and where enemies start, but every enemy hex looks the same and none shows who stands there. In the game, wave spawn points (every Legendary Event board, Onslaught and Space Hulk) are where enemies keep arriving, while other battles place each enemy on its own hex, and some battles field two enemy factions that also fight each other. Severyn asked (2026-12-08) for wave spawn points in yellow, styled like the player's blue hexes, and for pre-placed enemy hexes to keep their red style with the enemy's portrait and details on tap, with a second faction in purple.

Companion change: `battle-board-enemies` in `tacticus-planner-api` (serves `wave` on board spawns and `enemyLineup` on campaign, quest and Incursion battles). The API half applies first.

## What Changes

- Wave spawn points are drawn in yellow with the player hexes' outline and fill, and the legend and hex labels name them.
- Campaign, quest and Incursion boards put each enemy's portrait on its starting hex: enemy N of the battle's K-th enemy team starts on the N-th non-wave spawn point of the K-th enemy team of the spawn set (teams in ascending order). Tapping or clicking a portrait opens the same enemy details the enemy list shows.
- A second enemy faction is drawn in purple, with its own legend entry.
- Guild War keeps its numbered defender slots; Guild Raid boss placement is out of scope (separate datamine research).

## Capabilities

### Modified Capabilities

- `battle-board-preview`: wave spawn points, enemy portraits on their hexes and a second enemy faction.

## Impact

- `shared/battle-board`: hex kinds for wave spawn points and a second enemy team, enemy portraits on hexes, legend entries, theme tokens.
- `widgets/battle-preview`: places a battle's `enemyLineup` on its board and opens enemy details from a hex.
- Campaign, quest and Incursion views pass their lineup; OpenAPI re-pinned to the API change.
