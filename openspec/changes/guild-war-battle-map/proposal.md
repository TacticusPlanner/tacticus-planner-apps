## Why

The Guild War map viewer shows a board's art with the deployment hexes marked, but players can't read the board the way the game's hex info lets them: which terrain each hex is, which hexes are raised, which enemy slot is which, or where the enemies they noted stand. The board grid the API already serves on each `guild-war` map (`maps[].board`, change `guild-war-board-grids`) has the terrain, elevation and spawn points to show all of that. No API change is needed.

## What Changes

- The board picture moves into a shared `shared/battle-board` (geometry, component, legend), so other features can show a battle board the same way (PR 1, no visible change).
- The large map viewer numbers the enemy's slots 1 to 5, in the order the game fills its spawn points.
- A hex can be tapped (or focused and moved across with the arrow keys) to see its terrain in the game's own words (Normal Terrain, Tall Grass, Razor Wire, Trench, Broken Ice, Bridge…), how many levels it is above or below the ground (with the game's High Ground rule above it), whether units can enter it, and whose deployment hex it is.
- The enemy characters noted in the attack's enemy details stand on the enemy slots as portraits, in the order they were listed, with a note saying so.
- Nothing new is saved: the picked hex and the portraits are view only.

## Capabilities

### Modified Capabilities

- `guild-war-offense`: the map viewer explains each hex and shows the noted enemies on their slots.

## Impact

- `apps/web`: `shared/battle-board` (moved from the Guild War page: geometry with hex centres and defender slots, `hexFacts`, `BattleBoard` with slot numbers, units and pickable hexes, `BattleBoardHexDetails`, `BattleBoardLegend`); the map picker and viewer; a `battleBoard` locale namespace (moving the legend's three keys out of `guildWar`); generated `terrain` and `terrainDescriptions` namespaces from the datamine (`generate-game-names-i18n.mjs`, curated names for Water and Block); `--guild-war-*` board tokens renamed `--battle-board-*`.
