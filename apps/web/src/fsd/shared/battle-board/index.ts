// Battle boards: a battle board's grid placed on the game's art of it (`boardGeometry`), the
// component that draws the art with its hexes (and, zoomed in, numbered enemy slots, units and a
// picked hex) and what the game's hex info says about a picked hex (its terrain first, then who
// stands on it), so every page showing a board draws it, and its hexes' details, as the game does.
export {
  boardGeometry,
  type BattleBoardGrid,
  type BoardCell,
} from "./board-geometry"
export { BattleBoard, BattleBoardLegend, type BoardUnit } from "./battle-board"
export { BattleBoardHexOverlay, type PickedHex } from "./hex-overlay"
export { BATTLE_BOARD_NAMESPACES } from "./namespaces"
