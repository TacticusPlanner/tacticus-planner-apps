import { useId, useMemo } from "react"
import { cn } from "@workspace/ui/lib/utils"

import { BOARD_ART_SIZE, boardGeometry, squareViewBox } from "./board-geometry"
import type { BattleBoardGrid, BoardHexKind } from "./board-geometry"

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

/**
 * A battle board's art (the game's square top-down render of it) cropped to its battle grid, with a
 * faint hex grid, the attacker's and defender's deployment hexes outlined and the blocked hexes
 * shaded, so it reads like the game's deploy screen. `fit` "cover" fills a square tile (a picker)
 * with the grid and the art around it, marking only the deployment and blocked hexes; "contain"
 * shows the whole grid (a zoomed view). Without a board grid (or one whose art size has no fit),
 * the plain art.
 */
export function BattleBoard({
  src,
  board,
  alt,
  fit,
  className,
  lazy = false,
}: {
  src: string
  board: BattleBoardGrid | undefined
  alt: string
  fit: "cover" | "contain"
  className?: string
  lazy?: boolean
}) {
  const clipId = useId()
  const geometry = useMemo(
    () => (board ? boardGeometry(board) : undefined),
    [board]
  )
  if (!geometry) {
    return (
      <img
        alt={alt}
        className={cn(
          fit === "cover" ? "object-cover" : "object-contain",
          className
        )}
        decoding="async"
        loading={lazy ? "lazy" : undefined}
        src={src}
      />
    )
  }
  // A tile is too small for the whole grid: it shows only the marked hexes, with thinner lines,
  // on a square around the grid.
  const tile = fit === "cover"
  const { x, y, width, height } = tile
    ? squareViewBox(geometry.viewBox)
    : geometry.viewBox
  const hexes = geometry.hexes
    .filter((hex) => !tile || hex.kind !== "open")
    .toSorted((a, b) => drawOrder.indexOf(a.kind) - drawOrder.indexOf(b.kind))
  return (
    <svg
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
      data-testid="battle-board-grid"
      preserveAspectRatio="xMidYMid meet"
      role={alt ? "img" : undefined}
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
        <image
          data-testid="battle-board-art"
          height={BOARD_ART_SIZE}
          href={src}
          preserveAspectRatio="none"
          width={BOARD_ART_SIZE}
        />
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
export function BattleBoardLegend({
  labels,
}: {
  labels: Record<Exclude<BoardHexKind, "open">, string>
}) {
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      data-testid="battle-board-legend"
    >
      {legendSwatches.map(({ kind, className }) => (
        <li className="flex items-center gap-1.5" key={kind}>
          <span aria-hidden className={cn("size-3 rounded-sm", className)} />
          {labels[kind]}
        </li>
      ))}
    </ul>
  )
}
