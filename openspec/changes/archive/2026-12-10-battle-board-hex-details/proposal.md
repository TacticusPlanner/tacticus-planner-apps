## Why

Severyn (Dec 10, 2026): tapping a hex on a battle map showed only the enemy standing there, and only Guild War maps said what a hex's terrain does. Every board should say the same about a tapped hex: its terrain first, then the enemy on it.

## What Changes

- Any hex of a board can be tapped in every mode (quests, Legendary Events, Library campaigns, Incursions, guild raids, Guild War). Its details open in one shared overlay: a popover beside the board on desktop, a details sheet on phones, titled with the hex's terrain.
- The details show the game's terrain glyph, the hex's height against the board's own ground and its role (deployment, enemy slot, wave spawn point, boss start, door trigger), what the terrain does, High Ground when raised, then the enemy's details when one stands there.
- Height is read against the board's ground (the elevation most enterable hexes share), not a fixed level 2: boards built at level 1 no longer read "1 level below the ground" everywhere.
- The game's glyphs for normal terrain, Tall Grass, Razor Wire, bridges and healing hexes ship from the datamine.
- Guild War's map viewer uses the same overlay instead of its inline hex panel.

## Impact

- Specs: battle-board-preview.
- Code: apps/web shared `battle-board` (hex facts, hex details, new hex overlay), `widgets/battle-preview` board picture, Guild War map viewer, `@workspace/game-catalog` tile icons, datamine sprite list, battleBoard and guildWar copy (en, de, es, fr).
