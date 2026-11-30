import { zoneKindId } from "./season"
import type { GuildWarSeason } from "./season"

/** The battlefield's rows (row 0 is the Frontline trenches, at the bottom) and columns. */
export const GRID_ROWS = 5
export const GRID_COLUMNS = 3

/** A battlefield cell, as an attack stores it. */
export interface GridCell {
  row: number
  column: number
}

/** A cell's place in a row-by-row list from row 0. */
export const cellIndex = ({ row, column }: GridCell) =>
  row * GRID_COLUMNS + column

/** Whether a stored row and column name a cell of the battlefield. */
export function asCell(
  row: number | null | undefined,
  column: number | null | undefined
): GridCell | null {
  if (row === null || row === undefined) return null
  if (column === null || column === undefined) return null
  const inside =
    Number.isInteger(row) &&
    Number.isInteger(column) &&
    row >= 0 &&
    row < GRID_ROWS &&
    column >= 0 &&
    column < GRID_COLUMNS
  return inside ? { row, column } : null
}

/** A logged attack's zone and cell, as the battlefield rules read it. */
interface PlacedAttack {
  zoneId: string
  row?: number | null
  column?: number | null
}

/** The war's attacks that were logged with a cell: each cell's index and the zone kind attacked. */
function placed(season: GuildWarSeason, attacks: readonly PlacedAttack[]) {
  return attacks.flatMap((attack) => {
    const cell = asCell(attack.row, attack.column)
    return cell
      ? [{ index: cellIndex(cell), kind: zoneKindId(season, attack.zoneId) }]
      : []
  })
}

/** The cells the war's attacks were logged in, each with the zone kind attacked there (oldest
 *  attack first; a later one in a taken cell does not count). */
export function attackedCells(
  season: GuildWarSeason | undefined,
  attacks: readonly PlacedAttack[]
): Map<number, string> {
  const cells = new Map<number, string>()
  if (!season) return cells
  for (const { index, kind } of placed(season, attacks)) {
    if (!cells.has(index)) cells.set(index, kind)
  }
  return cells
}

/**
 * Whether a zone can be attacked at a cell, as the API checks it: the Frontline trenches (the
 * season's fixed zones) only in row 0 and every other zone above them, no other zone kind attacked
 * in that cell this war, and no more cells for a kind than the battlefield has copies of it.
 * `attacks` are the war's other attacks.
 */
export function cellFits(
  season: GuildWarSeason | undefined,
  zoneId: string | null,
  cell: GridCell,
  attacks: readonly PlacedAttack[]
): boolean {
  const zone = season?.zones.find((entry) => entry.id === zoneId)
  if (!season || !zone) return false
  if ((zone.canBeMoved === false) !== (cell.row === 0)) return false
  const kind = zoneKindId(season, zone.id)
  const index = cellIndex(cell)
  const taken = placed(season, attacks)
  if (taken.some((entry) => entry.index === index && entry.kind !== kind)) {
    return false
  }
  const cells = new Set(
    taken.filter((entry) => entry.kind === kind).map((entry) => entry.index)
  ).add(index)
  const copies = season.zones.filter(
    (entry) => zoneKindId(season, entry.id) === kind
  ).length
  return cells.size <= copies
}

/** The cell to log a zone at: `preferred` while the zone can be attacked there, else none. */
export function cellForZone(
  season: GuildWarSeason | undefined,
  zoneId: string | null,
  preferred: GridCell | null,
  attacks: readonly PlacedAttack[]
): GridCell | null {
  return preferred && cellFits(season, zoneId, preferred, attacks)
    ? preferred
    : null
}

/** A cell as one stored string ("row,column"). */
export const cellText = ({ row, column }: GridCell) => `${row},${column}`

/** A stored cell string back as a cell; null when it is not one. */
export function parseCell(text: string): GridCell | null {
  const [row, column] = text.split(",").map(Number)
  return asCell(row, column)
}

/** The column's side, as the cell's label says it ("left", "middle", "right"). */
export const COLUMN_SIDES = ["left", "middle", "right"] as const
