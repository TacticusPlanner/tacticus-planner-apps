// Battle boards: a battle board's grid placed on the game's art of it (`boardGeometry`), the
// component that draws the art with its hexes (and, zoomed in, numbered enemy slots, units and a
// picked hex) and what the game's hex info says about a hex, so any page showing a board (Guild
// War maps today) draws it as the game does.
export {
  boardGeometry,
  type BattleBoardGrid,
  type BoardCell,
} from "./board-geometry"
export { BattleBoard, BattleBoardLegend, type BoardUnit } from "./battle-board"
export { BattleBoardHexDetails } from "./hex-details"
export { BATTLE_BOARD_NAMESPACES } from "./namespaces"
