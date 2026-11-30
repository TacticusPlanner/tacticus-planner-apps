## 1. Shared battle board (PR 1)

- [x] 1.1 Move the board geometry and picture from the Guild War page into `shared/battle-board`; rename the tokens and test ids. No visible change.

## 2. Interactive map viewer (PR 2)

- [x] 2.1 Geometry: each hex's centre and defender slot (1-based, in spawn order); `hexFacts` (terrain, impassable, levels above ground, side, slot) and arrow-key stepping.
- [x] 2.2 `BattleBoard`: numbered slots, unit portraits on hexes, pickable hexes (one tab stop, arrow keys move) with the picked one outlined; `BattleBoardHexDetails`; the legend reads its own copy.
- [x] 2.3 Terrain names and descriptions generated from the datamine in every locale; the `battleBoard` namespace in every locale.
- [x] 2.4 Map viewer: slots numbered, a hex can be picked, the noted enemy characters on the slots in listed order.

## 3. Checks

- [x] 3.1 Geometry, hex facts, component, enemies-on-board and Offense page tests; translation tests.
- [x] 3.2 Checked in the running app on phone and desktop.
