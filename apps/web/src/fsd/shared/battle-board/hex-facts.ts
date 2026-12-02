import { GROUND, cellKey, deployment } from "./board-geometry"
import type { BattleBoardGrid, BoardCell } from "./board-geometry"

/**
 * Terrain no unit can enter: the battle config gives these tiles a blocked walkable type (water,
 * obstacles, the Space Hulk's walls and doors). A tile the board marks `blocked` is impassable too.
 */
const IMPASSABLE_TERRAIN = new Set(["Block", "Water", "HulkWall", "HulkDoor"])

/** What the game's hex info says about a hex: its terrain, height and whose deployment hex it is. */
export interface HexFacts extends BoardCell {
  /** The board config's `TileId` (Grass, DryBush, Swamp, Trench…), named by the `terrain` namespace. */
  terrain: string
  impassable: boolean
  /** Levels above the ground (negative below it): a unit attacking from higher deals more Damage. */
  levelsAboveGround: number
  side?: "attacker" | "defender"
  /** A defender hex's slot, 1 to 5, as `boardGeometry` numbers it. */
  slot?: number
}

/** The facts of a board's hex, or undefined for a cell outside its grid. */
export function hexFacts(
  board: BattleBoardGrid,
  cell: BoardCell
): HexFacts | undefined {
  const tile = board.tiles.find(
    (entry) => entry.column === cell.column && entry.row === cell.row
  )
  if (!tile) return undefined
  const key = cellKey(tile.column, tile.row)
  const { attackers, defenderSlots } = deployment(board)
  const slot = defenderSlots.get(key)
  return {
    column: tile.column,
    row: tile.row,
    terrain: tile.terrain,
    impassable: tile.blocked || IMPASSABLE_TERRAIN.has(tile.terrain),
    levelsAboveGround: tile.elevation - GROUND,
    ...(attackers.has(key) ? { side: "attacker" as const } : {}),
    ...(slot === undefined ? {} : { side: "defender" as const, slot }),
  }
}

const clamp = (value: number, size: number) =>
  Math.min(size - 1, Math.max(0, value))

const STEPS: Record<string, BoardCell> = {
  ArrowLeft: { column: -1, row: 0 },
  ArrowRight: { column: 1, row: 0 },
  // Row 0 is at the bottom, on the attacker's side.
  ArrowUp: { column: 0, row: 1 },
  ArrowDown: { column: 0, row: -1 },
}

/**
 * The hex an arrow key moves to from `cell`, kept on the grid (`cell` itself at its edge), or
 * undefined for any other key.
 */
export function stepCell(
  board: BattleBoardGrid,
  cell: BoardCell,
  key: string
): BoardCell | undefined {
  const step = STEPS[key]
  if (!step) return undefined
  return {
    column: clamp(cell.column + step.column, board.columns),
    row: clamp(cell.row + step.row, board.rows),
  }
}
