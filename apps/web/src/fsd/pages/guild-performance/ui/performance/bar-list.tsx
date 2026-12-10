import type { ReactNode } from "react"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { bandFillClass } from "@/entities/guild-raid/performance"
import type { Band } from "@/entities/guild-raid/performance"
import { TruncatedText } from "@/shared/ui"

/** A gridline across the bars, labelled under them. */
export type BarTick = { value: number; label: string }

export type BarRow = {
  key: string
  label: ReactNode
  /** The bar's length, on the list's `scale`. */
  value: number
  /** Null draws a neutral bar (max %). */
  band: Band | null
  /** The printed value, e.g. "1.42M (+9%)". */
  text: string
  /** The caller's row, highlighted while Highlight me is on. */
  highlight?: boolean
  /** A rank shown before the label (the mobile list). */
  rank?: number
  /** The row's button name while the list is clickable, e.g. "Open Varro: 1.17 (+17%)". */
  action?: string
}

/**
 * A ranked bar list: a label, a bar whose width is the value over `scale`, a dashed line at `baseline`
 * and the printed value. `diverging` grows each bar from a centre line instead (the baseline): right for
 * a positive value, left for a negative one, `scale` reaching either edge. A labelled list: each row
 * reads as its label and printed value (the bars are decoration). With `onSelect`, each row is a button
 * named by its `action`. Rows and the axis share the list's column tracks (subgrid), so the bars, the
 * gridlines and their labels line up however wide each row's value is.
 */
export function BarList({
  rows,
  scale,
  baseline,
  label,
  dense = false,
  className,
  testId,
  onSelect,
  ticks = [],
  diverging = false,
}: {
  rows: readonly BarRow[]
  scale: number
  /** Where the dashed line sits, on `scale`; null draws none. */
  baseline: number | null
  /** The list's sentence label, e.g. "Performance Index, 24 players, high to low". */
  label: string
  /** Shorter rows for the four player charts. */
  dense?: boolean
  className?: string
  testId?: string
  /** Makes each row a button that picks its `key`. */
  onSelect?: (key: string) => void
  /** Faint gridlines at these values, on `scale`, labelled under the list. */
  ticks?: readonly BarTick[]
  /** Bars grow from the centre: values are signed differences from the baseline. */
  diverging?: boolean
}) {
  const clamp = (n: number, min: number) => Math.max(min, Math.min(1, n))
  /** A value's position across the bar column, 0–100. */
  const at = (value: number) => {
    const share = scale > 0 ? value / scale : 0
    return diverging ? 50 + clamp(share, -1) * 50 : clamp(share, 0) * 100
  }
  const origin = diverging ? 50 : 0
  const geometry = { at, origin }

  const ranked = rows[0]?.rank != null
  const listClass = cn(
    "grid gap-x-2",
    columns(ranked),
    dense ? "gap-y-0.5" : "gap-y-1.5",
    className
  )
  const axis =
    ticks.length === 0 ? null : (
      <li aria-hidden className={cn(SUBGRID, onSelect && "px-2")}>
        <Axis at={at} ranked={ranked} ticks={ticks} />
      </li>
    )
  if (onSelect) {
    return (
      <ul
        aria-label={label}
        className={cn(listClass, "-mx-2")}
        data-testid={testId}
      >
        {rows.map((row) => (
          <li className={SUBGRID} key={row.key}>
            <Pressable
              aria-label={row.action}
              className={cn(
                SUBGRID,
                // On a touch screen each row is a 48px target; a mouse keeps the dense rows.
                "w-full cursor-pointer items-center rounded-md px-2 py-0.5 text-left hover:bg-muted focus-visible:bg-muted pointer-coarse:min-h-12",
                row.highlight && "bg-primary/10"
              )}
              onClick={() => onSelect(row.key)}
              type="button"
            >
              <Row
                baseline={diverging ? 0 : baseline}
                dense={dense}
                geometry={geometry}
                row={row}
                ticks={ticks}
              />
            </Pressable>
          </li>
        ))}
        {axis}
      </ul>
    )
  }
  return (
    <ul aria-label={label} className={listClass} data-testid={testId}>
      {rows.map((row) => (
        <li
          className={cn(
            SUBGRID,
            // The caller's band, padded past the row like a clickable row's.
            row.highlight && "-mx-2 rounded-md bg-primary/10 px-2"
          )}
          key={row.key}
        >
          <Row
            baseline={diverging ? 0 : baseline}
            dense={dense}
            geometry={geometry}
            row={row}
            ticks={ticks}
          />
        </li>
      ))}
      {axis}
    </ul>
  )
}

/** A row that takes the list's column tracks. */
const SUBGRID = "col-span-full grid grid-cols-subgrid"

const columns = (ranked: boolean) =>
  ranked
    ? // Ranked (phones): rank, label and value, with a thin full-width bar beneath.
      "grid-cols-[1.5rem_minmax(0,1fr)_auto]"
    : "grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] md:grid-cols-[9rem_minmax(0,1fr)_6.5rem]"

/** The gridlines' labels, under the bars' column. */
function Axis({
  ticks,
  ranked,
  at,
}: {
  ticks: readonly BarTick[]
  ranked: boolean
  at: (value: number) => number
}) {
  return (
    <div className={cn(SUBGRID, "text-xs text-muted-foreground tabular-nums")}>
      {/* Under the bars: column 2, or 2–3 where ranked rows run their bar under the value. */}
      <span className={cn("relative col-start-2 h-4", ranked && "col-span-2")}>
        {ticks.map((tick) => (
          <span
            className={cn(
              "absolute top-0 whitespace-nowrap",
              // Labels at the edges end (or start) at their line, so they never run past the bars.
              at(tick.value) >= 100
                ? "-translate-x-full"
                : at(tick.value) <= 0
                  ? null
                  : "-translate-x-1/2"
            )}
            key={tick.value}
            style={{ left: `${at(tick.value)}%` }}
          >
            {tick.label}
          </span>
        ))}
      </span>
    </div>
  )
}

function Row({
  row,
  baseline,
  dense,
  ticks,
  geometry: { at, origin },
}: {
  row: BarRow
  baseline: number | null
  dense: boolean
  ticks: readonly BarTick[]
  geometry: { at: (value: number) => number; origin: number }
}) {
  const end = at(row.value)
  return (
    <div
      className={cn(
        SUBGRID,
        "items-center",
        row.rank != null && "gap-y-1 py-1",
        dense ? "min-h-5 text-xs" : "min-h-8 text-sm"
      )}
      data-band={row.band ?? "neutral"}
    >
      {row.rank == null ? null : (
        <span className="text-right text-muted-foreground tabular-nums">
          {row.rank}
        </span>
      )}
      <span className="flex min-w-0 items-center gap-1.5">
        {typeof row.label === "string" ? (
          <TruncatedText>{row.label}</TruncatedText>
        ) : (
          row.label
        )}
      </span>
      <span
        className={cn(
          // Full row height, so the gridlines run on from row to row.
          "relative flex items-center self-stretch",
          row.rank != null && "col-span-2 col-start-2 row-start-2"
        )}
      >
        {ticks.map((tick) => (
          <span
            aria-hidden
            className="absolute -inset-y-0.75 border-l border-muted-foreground/25"
            key={tick.value}
            style={{ left: `${at(tick.value)}%` }}
          />
        ))}
        <span
          className={cn(
            "relative w-full",
            row.rank == null ? (dense ? "h-2.5" : "h-3") : "h-1.5"
          )}
        >
          <span
            aria-hidden
            className={cn(
              "absolute inset-y-0",
              end >= origin ? "rounded-r-sm" : "rounded-l-sm",
              row.band ? bandFillClass[row.band] : "bg-muted-foreground"
            )}
            style={{
              left: `${Math.min(origin, end)}%`,
              width: `${Math.abs(end - origin)}%`,
            }}
          />
          {baseline == null ? null : (
            <span
              aria-hidden
              className="absolute -inset-y-1 border-l-2 border-dashed border-foreground/70"
              style={{ left: `${at(baseline)}%` }}
            />
          )}
        </span>
      </span>
      <span
        className={cn(
          "text-right whitespace-nowrap tabular-nums",
          row.rank != null && "col-start-3 row-start-1"
        )}
      >
        {row.text}
      </span>
    </div>
  )
}
