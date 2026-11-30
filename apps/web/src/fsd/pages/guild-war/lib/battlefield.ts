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

/** Which zone sits in each cell, row by row from row 0 (index `row * GRID_COLUMNS + column`). An
 *  empty string is a cell no zone of the season sits in. */
export type BattlefieldLayout = readonly string[]

const CELLS = GRID_ROWS * GRID_COLUMNS

export const cellIndex = ({ row, column }: GridCell) =>
  row * GRID_COLUMNS + column

export const indexCell = (index: number): GridCell => ({
  row: Math.floor(index / GRID_COLUMNS),
  column: index % GRID_COLUMNS,
})

const sameCell = (a: GridCell, b: GridCell) =>
  a.row === b.row && a.column === b.column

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

/** The game's own layout: each zone in the cell the season places it in. */
export function defaultLayout(season: GuildWarSeason): BattlefieldLayout {
  const layout = Array.from({ length: CELLS }, () => "")
  for (const zone of season.zones) {
    const cell = asCell(zone.row, zone.column)
    if (cell) layout[cellIndex(cell)] = zone.id
  }
  return layout
}

/** Whether a zone keeps its cell (the Frontline trenches can't be moved). */
function fixedZone(season: GuildWarSeason, zoneId: string): boolean {
  return season.zones.find((zone) => zone.id === zoneId)?.canBeMoved === false
}

/** Whether a stored layout still fits the season: every zone once, the trenches where the game
 *  puts them. */
function fitsSeason(
  season: GuildWarSeason,
  layout: BattlefieldLayout
): boolean {
  if (layout.length !== CELLS) return false
  const placed = layout.filter((zoneId) => zoneId !== "")
  const ids = season.zones.map((zone) => zone.id)
  const sameZones =
    placed.length === ids.length &&
    new Set(placed).size === placed.length &&
    placed.every((zoneId) => ids.includes(zoneId))
  return (
    sameZones &&
    season.zones.every(
      (zone) =>
        zone.canBeMoved ||
        layout[cellIndex({ row: zone.row, column: zone.column })] === zone.id
    )
  )
}

/** The cells the war's attacks were logged in, each with the zone kind attacked there (oldest
 *  attack first; a later one in a taken cell does not count). */
export function attackedCells(
  season: GuildWarSeason | undefined,
  attacks: readonly {
    zoneId: string
    row?: number | null
    column?: number | null
  }[]
): Map<number, string> {
  const cells = new Map<number, string>()
  for (const attack of attacks) {
    const cell = asCell(attack.row, attack.column)
    if (!cell || cells.has(cellIndex(cell))) continue
    cells.set(cellIndex(cell), zoneKindId(season, attack.zoneId))
  }
  return cells
}

const swapped = (layout: BattlefieldLayout, a: number, b: number) =>
  layout.map((zoneId, index) =>
    index === a ? (layout[b] ?? "") : index === b ? (layout[a] ?? "") : zoneId
  )

/**
 * The war's battlefield: the layout last arranged on this device (`stored`, when it still fits the
 * season), else the game's, with each cell an attack was logged in holding the zone kind attacked
 * there (a copy of that kind moves in from a cell no attack holds).
 */
export function warLayout(
  season: GuildWarSeason,
  stored: BattlefieldLayout | null,
  attacks: Parameters<typeof attackedCells>[1]
): BattlefieldLayout {
  let layout =
    stored && fitsSeason(season, stored) ? stored : defaultLayout(season)
  const pinned = attackedCells(season, attacks)
  const kindAt = (index: number) => zoneKindId(season, layout[index] ?? "")
  for (const [index, kind] of pinned) {
    if (kindAt(index) === kind) continue
    if (fixedZone(season, layout[index] ?? "")) continue
    const from = layout.findIndex(
      (zoneId, at) =>
        zoneId !== "" &&
        zoneKindId(season, zoneId) === kind &&
        !fixedZone(season, zoneId) &&
        pinned.get(at) !== kind
    )
    if (from >= 0) layout = swapped(layout, index, from)
  }
  return layout
}

/** Whether two cells can trade zones: they hold different kinds, neither a fixed zone (the
 *  trenches), and no attack was logged in either. */
export function canSwap(
  season: GuildWarSeason,
  layout: BattlefieldLayout,
  pinned: ReadonlyMap<number, string>,
  a: GridCell,
  b: GridCell
): boolean {
  if (sameCell(a, b)) return false
  const [first, second] = [layout[cellIndex(a)], layout[cellIndex(b)]]
  if (!first || !second) return false
  if (fixedZone(season, first) || fixedZone(season, second)) return false
  if (zoneKindId(season, first) === zoneKindId(season, second)) return false
  return !pinned.has(cellIndex(a)) && !pinned.has(cellIndex(b))
}

/** The layout with two cells' zones traded. */
export function swapCells(
  layout: BattlefieldLayout,
  a: GridCell,
  b: GridCell
): BattlefieldLayout {
  return swapped(layout, cellIndex(a), cellIndex(b))
}

/** The zone in a cell, or undefined for an empty one. */
export function zoneAt(
  layout: BattlefieldLayout,
  cell: GridCell
): string | undefined {
  return layout[cellIndex(cell)] || undefined
}

/** The cell to attack a zone kind at: `preferred` when that cell holds the kind, else the kind's
 *  first cell; none without a zone. */
export function cellForZone(
  season: GuildWarSeason | undefined,
  layout: BattlefieldLayout,
  zoneId: string | null,
  preferred: GridCell | null
): GridCell | null {
  if (zoneId === null) return null
  const kind = zoneKindId(season, zoneId)
  const holds = (index: number) =>
    zoneKindId(season, layout[index] ?? "") === kind
  if (preferred && holds(cellIndex(preferred))) return preferred
  const index = layout.findIndex((_, at) => holds(at))
  return index >= 0 ? indexCell(index) : null
}

/** A layout as one stored string (cells joined by ","). */
export const layoutText = (layout: BattlefieldLayout) => layout.join(",")

/** A stored layout string back as a layout; null when it is not one. */
export function parseLayout(text: string): BattlefieldLayout | null {
  const cells = text.split(",")
  return cells.length === CELLS ? cells : null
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
