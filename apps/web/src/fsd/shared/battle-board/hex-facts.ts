import { cellKey, deployment } from "./board-geometry"
import type { BattleBoardGrid, BoardCell } from "./board-geometry"

/**
 * Terrain no unit can enter: the battle config gives these tiles a blocked walkable type (water,
 * obstacles, the Space Hulk's walls and doors). A tile the board marks `blocked` is impassable too.
 */
const IMPASSABLE_TERRAIN = new Set(["Block", "Water", "HulkWall", "HulkDoor"])

/** What else a hex is for besides a side's deployment, as the board marks it. */
type HexMarker = "rival" | "wave" | "boss" | "trigger"

/**
 * What the game's hex info says about a hex: its terrain, height, whose deployment hex it is and
 * what else the board marks it as.
 */
export interface HexFacts extends BoardCell {
  /** The board config's `TileId` (Grass, DryBush, Swamp, Trench…), named by the `terrain` namespace. */
  terrain: string
  impassable: boolean
  /**
   * Levels above the board's ground (negative below it), as `boardGround` finds it: a unit
   * attacking from higher deals more Damage.
   */
  levelsAboveGround: number
  side?: "attacker" | "defender"
  /** A defender hex's slot, 1 to 5, as `boardGeometry` numbers it. */
  slot?: number
  /** A second enemy faction's, a wave spawn point, where a guild raid boss can start, or a door's trigger. */
  marker?: HexMarker
}

const isImpassable = (tile: BattleBoardGrid["tiles"][number]) =>
  tile.blocked || IMPASSABLE_TERRAIN.has(tile.terrain)

/**
 * The elevation a board's ground is at: the one most of the hexes units can enter share (the lower
 * on a tie). Boards differ: most lay their ground at 2, others at 1, so a hex's height is read
 * against its own board's ground, not a fixed level.
 */
export function boardGround(board: BattleBoardGrid): number {
  const counts = new Map<number, number>()
  for (const tile of board.tiles) {
    if (isImpassable(tile)) continue
    counts.set(tile.elevation, (counts.get(tile.elevation) ?? 0) + 1)
  }
  let ground: number | undefined
  let most = 0
  for (const [elevation, count] of counts) {
    if (
      count > most ||
      (count === most && ground !== undefined && elevation < ground)
    ) {
      ground = elevation
      most = count
    }
  }
  return ground ?? 2
}

const has = (cells: readonly BoardCell[] | undefined, key: string) =>
  cells?.some((cell) => cellKey(cell.column, cell.row) === key) ?? false

function markerOf(board: BattleBoardGrid, key: string): HexMarker | undefined {
  if (has(board.bossPlatforms?.flat(), key)) return "boss"
  if (has(board.rivalSpawns, key)) return "rival"
  if (has(board.waveSpawns, key)) return "wave"
  if (has(board.doorTriggers, key)) return "trigger"
  return undefined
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
  const marker = markerOf(board, key)
  return {
    column: tile.column,
    row: tile.row,
    terrain: tile.terrain,
    impassable: isImpassable(tile),
    levelsAboveGround: tile.elevation - boardGround(board),
    ...(attackers.has(key) ? { side: "attacker" as const } : {}),
    ...(slot === undefined ? {} : { side: "defender" as const, slot }),
    ...(marker ? { marker } : {}),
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
