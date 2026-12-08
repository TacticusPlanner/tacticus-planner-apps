import { useId, useMemo, useRef } from "react"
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
// outlined in the game's blue, the defender's in a thinner red and blocked hexes only shaded, so
// the board art stays readable underneath.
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
  attacker: {
    className:
      "fill-(--battle-board-attacker)/20 stroke-(--battle-board-attacker)",
    width: 2.5,
  },
}

// Coloured outlines are drawn last, so a neighbour's grid line never covers them.
const drawOrder: BoardHexKind[] = ["open", "blocked", "defender", "attacker"]

/** A unit drawn on a hex: its portrait in a circle, named by `label`. */
interface BoardUnit extends BoardCell {
  src: string
  label: string
}

// A unit's portrait and a slot number, as parts of a hex's height.
const UNIT_RADIUS = 0.42
const SLOT_RADIUS = 0.17

type BoardHex = NonNullable<ReturnType<typeof boardGeometry>>["hexes"][number]

/** Units on their hexes: each portrait in a circle ringed in its side's colour. */
function BoardUnits({
  placed,
  clipId,
  radius,
}: {
  placed: readonly { unit: BoardUnit; hex: BoardHex }[]
  clipId: string
  radius: number
}) {
  return placed.map(({ unit, hex }, index) => (
    <g data-testid="battle-board-unit" key={cellKey(hex.column, hex.row)}>
      <title>{unit.label}</title>
      <clipPath id={`${clipId}-unit-${index}`}>
        <circle cx={hex.centre.x} cy={hex.centre.y} r={radius} />
      </clipPath>
      <image
        clipPath={`url(#${clipId}-unit-${index})`}
        data-testid="battle-board-unit-art"
        height={radius * 2}
        href={unit.src}
        preserveAspectRatio="xMidYMid slice"
        width={radius * 2}
        x={hex.centre.x - radius}
        y={hex.centre.y - radius}
      />
      <circle
        className={cn(
          "fill-none",
          hex.kind === "attacker"
            ? "stroke-(--battle-board-attacker)"
            : "stroke-(--battle-board-defender)"
        )}
        cx={hex.centre.x}
        cy={hex.centre.y}
        r={radius}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  ))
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
) {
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
    placed: tile
      ? []
      : units.flatMap((unit) => {
          const hex = byKey.get(cellKey(unit.column, unit.row))
          return hex ? [{ unit, hex }] : []
        }),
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
 * or focused and moved across with the arrow keys) and mark the `selected` one. Without a board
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
  const unitRadius = geometry.hexHeight * UNIT_RADIUS
  return (
    <svg
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
      data-testid="battle-board-grid"
      preserveAspectRatio="xMidYMid meet"
      role={alt ? (interactive ? "group" : "img") : undefined}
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
        <BoardUnits clipId={clipId} placed={placed} radius={unitRadius} />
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
    kind: "blocked",
    className: "border border-border bg-(--battle-board-blocked)/30",
  },
]

/** What the marked hexes of `BattleBoard` mean. */
export function BattleBoardLegend() {
  const { t } = useTranslation("battleBoard")
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      data-testid="battle-board-legend"
    >
      {legendSwatches.map(({ kind, className }) => (
        <li className="flex items-center gap-1.5" key={kind}>
          <span aria-hidden className={cn("size-3 rounded-sm", className)} />
          {t(`legend.${kind}`)}
        </li>
      ))}
    </ul>
  )
}
