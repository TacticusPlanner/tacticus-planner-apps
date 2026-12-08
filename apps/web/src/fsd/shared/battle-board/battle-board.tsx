import { useId, useMemo, useRef } from "react"
import type { KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import {
  BOARD_ART_SIZE,
  boardGeometry,
  cellKey,
  squareViewBox,
} from "./board-geometry"
import type { BattleBoardGrid, BoardCell, BoardHexKind } from "./board-geometry"
import { stepCell } from "./hex-facts"

// Kept light, as the game's own deploy screen is: a faint grid, the attacker's deployment hexes
// outlined in the game's blue, wave spawn points and Space Hulk door triggers the same way in its
// yellow, the defender's in a thinner red (a second enemy faction's in purple), a boss's start a
// stronger red and blocked hexes only shaded, so the board art stays readable underneath.
const hexStyles: Record<BoardHexKind, { className: string; width: number }> = {
  open: {
    className: "fill-transparent stroke-(--battle-board-grid)/35",
    width: 1,
  },
  blocked: {
    className:
      "fill-(--battle-board-blocked)/30 stroke-(--battle-board-grid)/20",
    width: 1,
  },
  defender: {
    className:
      "fill-(--battle-board-defender)/10 stroke-(--battle-board-defender)/80",
    width: 1.5,
  },
  rival: {
    className:
      "fill-(--battle-board-rival)/10 stroke-(--battle-board-rival)/80",
    width: 1.5,
  },
  boss: {
    className:
      "fill-(--battle-board-defender)/25 stroke-(--battle-board-defender)",
    width: 2,
  },
  wave: {
    className: "fill-(--battle-board-wave)/20 stroke-(--battle-board-wave)",
    width: 2.5,
  },
  trigger: {
    className: "fill-(--battle-board-wave)/20 stroke-(--battle-board-wave)",
    width: 2.5,
  },
  attacker: {
    className:
      "fill-(--battle-board-attacker)/20 stroke-(--battle-board-attacker)",
    width: 2.5,
  },
}

// Coloured outlines are drawn last, so a neighbour's grid line never covers them.
const drawOrder: BoardHexKind[] = [
  "open",
  "blocked",
  "defender",
  "rival",
  "boss",
  "wave",
  "trigger",
  "attacker",
]

const ringClassName: Partial<Record<BoardHexKind, string>> = {
  attacker: "stroke-(--battle-board-attacker)",
  rival: "stroke-(--battle-board-rival)",
}

/**
 * A unit drawn on a hex: its portrait in a circle, named by `label`. A unit larger than a hex (a
 * guild raid boss) names the hexes it covers in `footprint`, and is drawn over their middle. `id`
 * tells units apart when the board reports which one was picked.
 */
export interface BoardUnit extends BoardCell {
  /** The portrait; without one the unit is a disc in its side's colour. */
  src?: string | undefined
  label: string
  id?: string
  footprint?: readonly BoardCell[]
}

// A unit's portrait and a slot number, as parts of a hex's height.
const UNIT_RADIUS = 0.42
const SLOT_RADIUS = 0.17

type BoardHex = NonNullable<ReturnType<typeof boardGeometry>>["hexes"][number]

/** A unit where it is drawn: its hex (the first of its footprint), centre and portrait radius. */
interface PlacedUnit {
  unit: BoardUnit
  hex: BoardHex
  centre: { x: number; y: number }
  radius: number
}

/**
 * Units on their hexes: each portrait in a circle ringed in its side's colour. With `onSelect`, each
 * is a button (in the tab order, Enter or Space picks it) that reports the unit and its element.
 */
function BoardUnits({
  placed,
  clipId,
  onSelect,
}: {
  placed: readonly PlacedUnit[]
  clipId: string
  onSelect: ((unit: BoardUnit, element: SVGGElement) => void) | undefined
}) {
  return placed.map(({ unit, hex, centre, radius }, index) => {
    const pick = (element: SVGGElement) => onSelect?.(unit, element)
    const button = onSelect
      ? {
          role: "button",
          tabIndex: 0,
          "aria-label": unit.label,
          className: "group/unit cursor-pointer outline-none",
          onClick: (event: { currentTarget: SVGGElement }) =>
            pick(event.currentTarget),
          onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
            if (event.key !== "Enter" && event.key !== " ") return
            event.preventDefault()
            pick(event.currentTarget)
          },
        }
      : {}
    return (
      <g
        data-testid="battle-board-unit"
        data-unit={unit.id}
        key={unit.id ?? cellKey(hex.column, hex.row)}
        {...button}
      >
        <title>{unit.label}</title>
        <clipPath id={`${clipId}-unit-${index}`}>
          <circle cx={centre.x} cy={centre.y} r={radius} />
        </clipPath>
        {unit.src ? (
          <image
            clipPath={`url(#${clipId}-unit-${index})`}
            data-testid="battle-board-unit-art"
            height={radius * 2}
            href={unit.src}
            preserveAspectRatio="xMidYMid slice"
            width={radius * 2}
            x={centre.x - radius}
            y={centre.y - radius}
          />
        ) : (
          <circle
            className="fill-black/60"
            cx={centre.x}
            cy={centre.y}
            r={radius}
          />
        )}
        <circle
          className={cn(
            "fill-none group-hover/unit:stroke-white group-focus-visible/unit:stroke-white",
            ringClassName[hex.kind] ?? "stroke-(--battle-board-defender)"
          )}
          cx={centre.x}
          cy={centre.y}
          r={radius}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </g>
    )
  })
}

/**
 * Where each unit is drawn: on its hex, or over the middle of its footprint with a portrait that
 * grows with it (about as wide as the footprint), skipping a unit whose hex is not on the grid.
 */
function placeUnits(
  units: readonly BoardUnit[],
  byKey: ReadonlyMap<string, BoardHex>,
  hexHeight: number
): PlacedUnit[] {
  return units.flatMap((unit) => {
    const hexes = (unit.footprint ?? [unit]).flatMap((cell) => {
      const hex = byKey.get(cellKey(cell.column, cell.row))
      return hex ? [hex] : []
    })
    const hex = byKey.get(cellKey(unit.column, unit.row)) ?? hexes[0]
    if (!hex) return []
    const size = Math.max(1, hexes.length)
    const centre =
      size === 1
        ? hex.centre
        : {
            x: hexes.reduce((sum, at) => sum + at.centre.x, 0) / size,
            y: hexes.reduce((sum, at) => sum + at.centre.y, 0) / size,
          }
    const radius =
      hexHeight * UNIT_RADIUS * (size === 1 ? 1 : 1.1 * Math.sqrt(size))
    return [{ unit, hex, centre, radius }]
  })
}

/** The defender's slot numbers: on the hex, or as a badge at the portrait's top-right when a unit
 *  stands there. */
function SlotNumbers({
  hexes,
  occupied,
  unitRadius,
  radius,
}: {
  hexes: readonly BoardHex[]
  occupied: ReadonlySet<string>
  unitRadius: number
  radius: number
}) {
  return hexes.map((hex) => {
    const offset = occupied.has(cellKey(hex.column, hex.row))
      ? unitRadius * 0.75
      : 0
    const cx = hex.centre.x + offset
    const cy = hex.centre.y - offset
    return (
      <g
        aria-hidden
        data-testid="battle-board-slot"
        key={cellKey(hex.column, hex.row)}
      >
        <circle
          className="fill-(--battle-board-defender)"
          cx={cx}
          cy={cy}
          r={radius}
        />
        <text
          className="fill-white font-semibold"
          dominantBaseline="central"
          fontSize={radius * 1.3}
          textAnchor="middle"
          x={cx}
          y={cy}
        >
          {hex.slot}
        </text>
      </g>
    )
  })
}

/**
 * A transparent button over each hex, named by its position, terrain and deployment role. One hex
 * is in the tab order (the selected one, else the first): the arrow keys move between them.
 */
function HexButtons({
  board,
  hexes,
  selectedKey,
  onSelect,
}: {
  board: BattleBoardGrid
  hexes: readonly BoardHex[]
  selectedKey: string | undefined
  onSelect: (cell: BoardCell) => void
}) {
  const { t } = useTranslation(["battleBoard", "terrain"])
  const groupRef = useRef<SVGGElement>(null)
  const terrainOf = new Map(
    board.tiles.map((tile) => [cellKey(tile.column, tile.row), tile.terrain])
  )
  const first = hexes[0]
  const focusKey =
    selectedKey ?? (first ? cellKey(first.column, first.row) : undefined)
  const pick = (cell: BoardCell) => {
    onSelect(cell)
    groupRef.current
      ?.querySelector<SVGElement>(
        `[data-cell="${cellKey(cell.column, cell.row)}"]`
      )
      ?.focus()
  }
  const labelOf = (hex: BoardHex) => {
    const terrain = terrainOf.get(cellKey(hex.column, hex.row)) ?? ""
    return [
      t("battleBoard:hex", { column: hex.column + 1, row: hex.row + 1 }),
      t(`terrain:${terrain}`, { defaultValue: terrain }),
      ...(hex.slot === undefined
        ? []
        : [t("battleBoard:enemySlot", { slot: hex.slot })]),
      ...(hex.kind === "attacker" ? [t("battleBoard:yourDeployment")] : []),
      ...(hex.kind === "wave" ||
      hex.kind === "trigger" ||
      hex.kind === "rival" ||
      hex.kind === "boss"
        ? [t(`battleBoard:legend.${hex.kind}`)]
        : []),
    ].join(", ")
  }
  return (
    <g ref={groupRef}>
      {hexes.map((hex) => {
        const key = cellKey(hex.column, hex.row)
        return (
          <polygon
            aria-current={key === selectedKey ? "true" : undefined}
            aria-label={labelOf(hex)}
            className="cursor-pointer fill-transparent outline-none hover:fill-white/10 focus-visible:fill-white/20"
            data-cell={key}
            key={key}
            onClick={() => pick(hex)}
            onKeyDown={(event) => {
              const next =
                event.key === "Enter" || event.key === " "
                  ? hex
                  : stepCell(board, hex, event.key)
              if (!next) return
              event.preventDefault()
              pick(next)
            }}
            points={hex.points}
            role="button"
            tabIndex={key === focusKey ? 0 : -1}
          />
        )
      })}
    </g>
  )
}

/**
 * What a board draws: the crop, the outlined hexes in draw order, the units on hexes and the picked
 * hex. A tile (a picker's "cover") is too small for the whole grid: it shows only the marked hexes,
 * with thinner lines, on a square around the grid, and nothing more.
 */
function boardLayers(
  geometry: NonNullable<ReturnType<typeof boardGeometry>>,
  tile: boolean,
  units: readonly BoardUnit[],
  selected: BoardCell | null
): {
  viewBox: ReturnType<typeof squareViewBox>
  hexes: BoardHex[]
  byKey: Map<string, BoardHex>
  placed: PlacedUnit[]
  selectedKey: string | undefined
} {
  const byKey = new Map(
    geometry.hexes.map((hex) => [cellKey(hex.column, hex.row), hex])
  )
  return {
    viewBox: tile ? squareViewBox(geometry.viewBox) : geometry.viewBox,
    hexes: geometry.hexes
      .filter((hex) => !tile || hex.kind !== "open")
      .toSorted(
        (a, b) => drawOrder.indexOf(a.kind) - drawOrder.indexOf(b.kind)
      ),
    byKey,
    placed: tile ? [] : placeUnits(units, byKey, geometry.hexHeight),
    selectedKey:
      selected && !tile ? cellKey(selected.column, selected.row) : undefined,
  }
}

/** The board art alone, for a board with no grid (or no fit for its art size); nothing without art. */
function PlainArt({
  src,
  alt,
  fit,
  className,
  lazy,
  onArtError,
}: {
  src: string | undefined
  alt: string
  fit: "cover" | "contain"
  className: string | undefined
  lazy: boolean
  onArtError: (() => void) | undefined
}) {
  if (src === undefined) return null
  return (
    <img
      alt={alt}
      className={cn(
        fit === "cover" ? "object-cover" : "object-contain",
        className
      )}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      onError={onArtError}
      src={src}
    />
  )
}

/** The board art under the grid, at `BOARD_ART_SIZE`; nothing without art (the water shows). */
function BoardArt({
  src,
  onArtError,
}: {
  src: string | undefined
  onArtError: (() => void) | undefined
}) {
  if (src === undefined) return null
  return (
    <image
      data-testid="battle-board-art"
      height={BOARD_ART_SIZE}
      href={src}
      onError={onArtError}
      preserveAspectRatio="none"
      width={BOARD_ART_SIZE}
    />
  )
}

/**
 * A battle board's art (the game's square top-down render of it) cropped to its battle grid, with a
 * faint hex grid, the attacker's and defender's deployment hexes outlined and the blocked hexes
 * shaded, so it reads like the game's deploy screen. `fit` "cover" fills a square tile (a picker)
 * with the grid and the art around it, marking only the deployment and blocked hexes; "contain"
 * shows the whole grid (a zoomed view), where it can also number the defender's slots
 * (`numberSlots`), draw `units` on their hexes and, with `onSelect`, let each hex be picked (tapped,
 * or focused and moved across with the arrow keys) and mark the `selected` one; with `onUnitSelect`
 * each unit is a button instead (a battle preview opens the unit's details from it). Without a board
 * grid (or one whose art size has no fit), the plain art; without art (`src` undefined), the grid on
 * the board's water colour; with neither, nothing.
 */
export function BattleBoard({
  src,
  board,
  alt,
  fit,
  className,
  lazy = false,
  numberSlots = false,
  units = [],
  selected = null,
  onSelect,
  onUnitSelect,
  onArtError,
}: {
  src: string | undefined
  board: BattleBoardGrid | undefined
  alt: string
  fit: "cover" | "contain"
  className?: string
  lazy?: boolean
  numberSlots?: boolean
  units?: readonly BoardUnit[]
  selected?: BoardCell | null
  onSelect?: (cell: BoardCell) => void
  /** Called with the picked unit and its element (to anchor a popover on). */
  onUnitSelect?: (unit: BoardUnit, element: SVGGElement) => void
  /** Called when the art fails to load. */
  onArtError?: () => void
}) {
  const clipId = useId()
  const geometry = useMemo(
    () => (board ? boardGeometry(board) : undefined),
    [board]
  )
  if (!board || !geometry) {
    return (
      <PlainArt
        alt={alt}
        className={className}
        fit={fit}
        lazy={lazy}
        onArtError={onArtError}
        src={src}
      />
    )
  }
  const tile = fit === "cover"
  const { viewBox, hexes, byKey, placed, selectedKey } = boardLayers(
    geometry,
    tile,
    units,
    selected
  )
  const { x, y, width, height } = viewBox
  const selectedHex = selectedKey ? byKey.get(selectedKey) : undefined
  const interactive = !tile && onSelect !== undefined
  const unitsInteractive =
    !tile && onUnitSelect !== undefined && placed.length > 0
  const unitRadius = geometry.hexHeight * UNIT_RADIUS
  return (
    <svg
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
      data-testid="battle-board-grid"
      preserveAspectRatio="xMidYMid meet"
      role={
        alt ? (interactive || unitsInteractive ? "group" : "img") : undefined
      }
      viewBox={`${x} ${y} ${width} ${height}`}
    >
      {/* "contain" letterboxes the crop: clip to it so the rest of the art stays hidden. */}
      <clipPath id={clipId}>
        <rect height={height} width={width} x={x} y={y} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect
          className="fill-(--battle-board-water)"
          height={height}
          width={width}
          x={x}
          y={y}
        />
        <BoardArt onArtError={onArtError} src={src} />
        {hexes.map((hex) => (
          <polygon
            className={hexStyles[hex.kind].className}
            data-hex={hex.kind}
            data-testid="battle-board-hex"
            key={`${hex.column}:${hex.row}`}
            points={hex.points}
            strokeLinejoin="round"
            strokeWidth={hexStyles[hex.kind].width * (tile ? 0.6 : 1)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <BoardUnits
          clipId={clipId}
          onSelect={tile ? undefined : onUnitSelect}
          placed={placed}
        />
        {numberSlots && !tile ? (
          <SlotNumbers
            hexes={geometry.hexes.filter((hex) => hex.slot !== undefined)}
            occupied={
              new Set(placed.map(({ hex }) => cellKey(hex.column, hex.row)))
            }
            radius={geometry.hexHeight * SLOT_RADIUS}
            unitRadius={unitRadius}
          />
        ) : null}
        {selectedHex ? (
          <polygon
            className="fill-white/15 stroke-white"
            data-testid="battle-board-selected"
            points={selectedHex.points}
            strokeLinejoin="round"
            strokeWidth={3}
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
        {interactive ? (
          <HexButtons
            board={board}
            hexes={geometry.hexes}
            onSelect={onSelect}
            selectedKey={selectedKey}
          />
        ) : null}
      </g>
    </svg>
  )
}

const legendSwatches: {
  kind: Exclude<BoardHexKind, "open">
  className: string
}[] = [
  {
    kind: "attacker",
    className:
      "border-2 border-(--battle-board-attacker) bg-(--battle-board-attacker)/20",
  },
  {
    kind: "defender",
    className:
      "border border-(--battle-board-defender)/80 bg-(--battle-board-defender)/10",
  },
  {
    kind: "rival",
    className:
      "border border-(--battle-board-rival)/80 bg-(--battle-board-rival)/10",
  },
  {
    kind: "boss",
    className:
      "border-2 border-(--battle-board-defender) bg-(--battle-board-defender)/25",
  },
  {
    kind: "wave",
    className:
      "border-2 border-(--battle-board-wave) bg-(--battle-board-wave)/20",
  },
  {
    kind: "trigger",
    className:
      "border-2 border-(--battle-board-wave) bg-(--battle-board-wave)/20",
  },
  {
    kind: "blocked",
    className: "border border-border bg-(--battle-board-blocked)/30",
  },
]

const DEFAULT_LEGEND: readonly BoardHexKind[] = [
  "attacker",
  "defender",
  "blocked",
]

/**
 * What the marked hexes of `BattleBoard` mean: the hexes `board` marks, or (without one) the
 * attacker's, the defender's and blocked hexes.
 */
export function BattleBoardLegend({
  board,
  className,
}: {
  board?: BattleBoardGrid
  className?: string
}) {
  const { t } = useTranslation("battleBoard")
  const kinds = useMemo(() => {
    if (!board) return DEFAULT_LEGEND
    const geometry = boardGeometry(board)
    return geometry ? geometry.hexes.map((hex) => hex.kind) : []
  }, [board])
  const shown = legendSwatches.filter(({ kind }) => kinds.includes(kind))
  if (shown.length === 0) return null
  return (
    <ul
      className={cn(
        "flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground",
        className
      )}
      data-testid="battle-board-legend"
    >
      {shown.map(({ kind, className: swatch }) => (
        <li className="flex items-center gap-1.5" key={kind}>
          <span aria-hidden className={cn("size-3 rounded-sm", swatch)} />
          {t(`legend.${kind}`)}
        </li>
      ))}
    </ul>
  )
}
