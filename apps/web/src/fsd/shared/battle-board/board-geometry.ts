import type { GuildWarSeasonStorageModel } from "@workspace/game-catalog"

/**
 * A battle board's grid as the game catalog serves it: the logical grid (`columns` x `rows`, row 0
 * on the attacker's side), each hex's terrain, elevation and whether it is blocked, the visual board
 * the art draws around it, and the hexes each side deploys on. The Guild War map pool serves it on
 * each map; every other battle reads it from `battle-boards` by board and spawn set
 * (`useBattleBoard` in `@/widgets/battle-preview`). `defenderSlots` is how many of the defender's spawn points the game
 * fills: Guild War fields as many defenders as the attacker has spawn points (the default); other
 * modes mark every enemy spawn point. Outside Guild War a board can also mark `waveSpawns` (where
 * enemies spawn during the battle), `rivalSpawns` (a second enemy faction that also fights the
 * first), `bossPlatforms` (the hexes a guild raid boss can start on) and `doorTriggers`.
 */
export type BattleBoardGrid = NonNullable<
  GuildWarSeasonStorageModel["maps"][number]["board"]
> & {
  defenderSlots?: number
  waveSpawns?: readonly BoardCell[]
  rivalSpawns?: readonly BoardCell[]
  bossPlatforms?: readonly (readonly BoardCell[])[]
  /** Space Hulk hexes that open the next sector's door when a unit steps on them. */
  doorTriggers?: readonly BoardCell[]
}

/** The board art is square; the geometry works on it at this width, whatever size it is shipped at. */
export const BOARD_ART_SIZE = 512

/**
 * Where the game's board art draws its grid, by the visual board's size (`columns`x`rows`), at
 * `BOARD_ART_SIZE`. The art is the game's own battle view (the deploy screen shows it scaled, with
 * no other distortion) and draws flat-top hexes: visual column c, row r at ground level sits at
 * `originX + c * columnStep`, `originY - r * rowStep`, odd columns half a row higher, and each level
 * above the ground `risePerLevel` higher (a raised platform's top shows higher on the art). The
 * camera looks down at an angle, so a row is not as tall as a regular hex would be. Fitted against
 * the game: 13x15 to the deploy screen's deployment hexes, mapped onto its art, and 13x14 to its
 * art's border notches (one per row, half a column outside the grid) and raised platform rims.
 * 11x12 (small campaign and PvP boards) is fitted the same way as 13x14: its border notches give the
 * steps and the origin, checked against water holes, rock blocks and raised pads. A size not listed
 * gets no geometry (the plain art is shown).
 */
const ART_FITS: Record<
  string,
  {
    originX: number
    originY: number
    columnStep: number
    rowStep: number
    risePerLevel: number
  }
> = {
  "13x14": {
    originX: 25.2,
    originY: 519.7,
    columnStep: 38.4,
    rowStep: 39.6,
    risePerLevel: 6.1,
  },
  "13x15": {
    originX: 47.8,
    originY: 503.4,
    columnStep: 34.5,
    rowStep: 35.5,
    risePerLevel: 5.5,
  },
  "11x12": {
    originX: 38.9,
    originY: 492.2,
    columnStep: 43.1,
    rowStep: 44.55,
    risePerLevel: 6.85,
  },
}

/** Elevation 2 is the ground; water sits a level below it, platforms one or two above. */
export const GROUND = 2
// The picture is cropped to the grid plus half a hex on every side.
const MARGIN_HEXES = 0.5

/**
 * What a hex shows: where each side deploys (a second enemy faction as `rival`), a wave spawn point,
 * a Space Hulk hex that opens the next sector, a hex a guild raid boss can start on, a hex no unit
 * can stand on, or an open hex.
 */
export type BoardHexKind =
  | "attacker"
  | "defender"
  | "rival"
  | "wave"
  | "trigger"
  | "boss"
  | "blocked"
  | "open"

/** A hex of a board's logical grid: column and row (row 0 on the attacker's side). */
export interface BoardCell {
  column: number
  row: number
}

interface BoardHex extends BoardCell {
  kind: BoardHexKind
  /** A defender hex's slot, 1 to 5: the order the game fills the defender's spawn points in. */
  slot?: number
  /** The hex outline as SVG polygon points, on the art at `BOARD_ART_SIZE`. */
  points: string
  /** The hex's centre on the art, where a unit standing on it is drawn. */
  centre: { x: number; y: number }
}

interface BoardViewBox {
  x: number
  y: number
  width: number
  height: number
}

interface BoardGeometry {
  /** The part of the art to show: the grid and its margin, at `BOARD_ART_SIZE`. */
  viewBox: BoardViewBox
  hexes: BoardHex[]
  /** A hex's height on the art (a row step): how large a unit on it is drawn. */
  hexHeight: number
}

export const cellKey = (column: number, row: number) => `${column}:${row}`

/**
 * Where each side deploys: the attacker's spawn points, and the defender's that the game fills, by
 * slot (1-based). The game fills the defender's spawn points in order, one per unit; in Guild War a
 * side fields as many units as the attacker has spawn points, and the rest are spares the deploy
 * screen never uses (`defenderSlots` overrides that count).
 */
export function deployment(board: BattleBoardGrid): {
  attackers: Set<string>
  defenderSlots: Map<string, number>
} {
  return {
    attackers: new Set(
      board.attackerSpawns.map((cell) => cellKey(cell.column, cell.row))
    ),
    defenderSlots: new Map(
      board.defenderSpawns
        .slice(0, board.defenderSlots ?? board.attackerSpawns.length)
        .map((cell, index) => [cellKey(cell.column, cell.row), index + 1])
    ),
  }
}

const keys = (cells: readonly BoardCell[] | undefined) =>
  new Set((cells ?? []).map((cell) => cellKey(cell.column, cell.row)))

const round = (value: number) => Math.round(value * 10) / 10

/**
 * Where a board's battle grid falls on its art: each hex's outline and kind, and the crop that
 * frames the grid. Undefined for a board whose art size has no fit, so the caller shows the plain
 * picture.
 */
export function boardGeometry(
  board: BattleBoardGrid
): BoardGeometry | undefined {
  const fit = ART_FITS[`${board.visualColumns}x${board.visualRows}`]
  if (!fit) return undefined

  const { attackers, defenderSlots } = deployment(board)
  const boss = keys(board.bossPlatforms?.flat())
  const rivals = keys(board.rivalSpawns)
  const waves = keys(board.waveSpawns)
  const triggers = keys(board.doorTriggers)
  const kindOf = (tile: BattleBoardGrid["tiles"][number]): BoardHexKind => {
    const key = cellKey(tile.column, tile.row)
    if (attackers.has(key)) return "attacker"
    if (boss.has(key)) return "boss"
    if (defenderSlots.has(key)) return "defender"
    if (rivals.has(key)) return "rival"
    if (waves.has(key)) return "wave"
    if (triggers.has(key)) return "trigger"
    return tile.blocked ? "blocked" : "open"
  }

  // A flat-top hex is 4/3 of a column step wide (neighbouring columns interlock) and a row tall.
  const halfWidth = (2 / 3) * fit.columnStep
  const halfHeight = fit.rowStep / 2
  // The centre, then the six corners.
  const corners = (column: number, row: number, elevation: number) => {
    const visualColumn = column + board.visualFirstColumn
    const visualRow =
      row + board.visualFirstRow + (visualColumn % 2 === 1 ? 0.5 : 0)
    const x = fit.originX + visualColumn * fit.columnStep
    const y =
      fit.originY -
      visualRow * fit.rowStep -
      (elevation - GROUND) * fit.risePerLevel
    return [
      [x, y],
      [x + halfWidth, y],
      [x + halfWidth / 2, y + halfHeight],
      [x - halfWidth / 2, y + halfHeight],
      [x - halfWidth, y],
      [x - halfWidth / 2, y - halfHeight],
      [x + halfWidth / 2, y - halfHeight],
    ] as const
  }

  const hexes = board.tiles.map((tile) => {
    const [centre, ...hexCorners] = corners(
      tile.column,
      tile.row,
      tile.elevation
    )
    const slot = defenderSlots.get(cellKey(tile.column, tile.row))
    return {
      column: tile.column,
      row: tile.row,
      kind: kindOf(tile),
      ...(slot === undefined ? {} : { slot }),
      centre: { x: round(centre[0]), y: round(centre[1]) },
      corners: hexCorners,
    }
  })

  const xs = hexes.flatMap((hex) => hex.corners.map(([x]) => x))
  const ys = hexes.flatMap((hex) => hex.corners.map(([, y]) => y))
  const marginX = MARGIN_HEXES * 2 * halfWidth
  const marginY = MARGIN_HEXES * 2 * halfHeight
  const left = Math.max(0, Math.min(...xs) - marginX)
  const top = Math.max(0, Math.min(...ys) - marginY)
  const right = Math.min(BOARD_ART_SIZE, Math.max(...xs) + marginX)
  const bottom = Math.min(BOARD_ART_SIZE, Math.max(...ys) + marginY)

  return {
    viewBox: {
      x: round(left),
      y: round(top),
      width: round(right - left),
      height: round(bottom - top),
    },
    hexes: hexes.map(({ corners: points, ...hex }) => ({
      ...hex,
      points: points.map(([x, y]) => `${round(x)},${round(y)}`).join(" "),
    })),
    hexHeight: fit.rowStep,
  }
}

/**
 * A square part of the art around a crop, for a square tile: as tall or wide as the crop and
 * centred on it, so the whole grid shows with the art around it filling the sides (no letterbox),
 * kept on the art.
 */
export function squareViewBox(viewBox: BoardViewBox): BoardViewBox {
  const side = Math.min(BOARD_ART_SIZE, Math.max(viewBox.width, viewBox.height))
  const clamp = (start: number) =>
    Math.min(BOARD_ART_SIZE - side, Math.max(0, start))
  return {
    x: round(clamp(viewBox.x + (viewBox.width - side) / 2)),
    y: round(clamp(viewBox.y + (viewBox.height - side) / 2)),
    width: round(side),
    height: round(side),
  }
}
