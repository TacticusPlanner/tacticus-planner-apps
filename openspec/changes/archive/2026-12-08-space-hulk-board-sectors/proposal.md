## Why

Space Hulk battles (the Death Guard campaign event) were drawn as if their enemies arrived in waves, and every board showed all its enemy spawn points even when the battle fields fewer enemies, so some red hexes stood empty. Severyn pointed out (2026-12-08) that Space Hulk enemies are pre-placed, that the map opens sector by sector when a unit steps on a trigger hex, and asked for those triggers in yellow with the enemies placed as usual. Severyn also agreed to mark only the enemy hexes a battle's lineup stands on.

Companion change: `space-hulk-board-doors` in `tacticus-planner-api` (serves Space Hulk spawn points as pre-placed, marks spare ones `secondary` and serves each board's `doors` with their trigger hexes). The API half applies first.

## What Changes

- When a battle's lineup is known, only the enemy hexes an enemy stands on are marked; spare spawn points stay unmarked.
- Space Hulk enemies stand on their pre-placed hexes like any campaign battle; spare (`secondary`) spawn points are left out.
- Hexes that open the next sector's door are drawn in yellow, with a legend entry ("Opens the next sector") in every locale.

## Capabilities

### Modified Capabilities

- `battle-board-preview`: occupied-only enemy hexes, Space Hulk enemies pre-placed, door trigger hexes.

## Impact

- `shared/battle-board`: a `trigger` hex kind with its style and legend entry.
- `widgets/battle-preview`: drops secondary spawn points, passes door triggers and keeps only occupied enemy hexes.
- OpenAPI re-pinned to the API change.
