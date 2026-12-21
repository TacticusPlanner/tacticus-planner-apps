import type { CSSProperties } from "react"

import type { Band } from "@/entities/guild-raid/performance"

import type { TokensTone } from "../../model/tokens-view"

/** A band's cell tint. The value is printed on it in the foreground colour, so the tint is never the only signal. */
const BAND_TINT: Record<Band, string> = {
  above: "bg-band-above/20",
  around: "bg-band-around/25",
  below: "bg-band-below/20",
}

/** The same tints as colours, for a cell that keeps an opaque ground under its tint. */
const BAND_TINT_COLOUR: Record<Band, string> = {
  above: "color-mix(in oklch, var(--band-above) 20%, transparent)",
  around: "color-mix(in oklch, var(--band-around) 25%, transparent)",
  below: "color-mix(in oklch, var(--band-below) 20%, transparent)",
}

/** A band's bar fill (the mobile spark-bars), solid. */
export const BAND_FILL: Record<Band, string> = {
  above: "bg-band-above",
  around: "bg-band-around",
  below: "bg-band-below",
}

/** The "no hits recorded" hatch: grey stripes on a neutral ground. */
export const HATCH_CLASS =
  "bg-[repeating-linear-gradient(135deg,var(--color-muted)_0_4px,transparent_4px_8px)]"

/** The live season's column: one solid edge down its left side, in the Live chip's text colour. */
export const LIVE_CLASS = "border-l-2 border-l-success-foreground"

/** The hovered column's cells: a light veil over whatever tint the cell has. */
export const COLUMN_HOVER_CLASS =
  "shadow-[inset_0_0_0_999px_color-mix(in_oklch,var(--foreground)_8%,transparent)]"

/** `TableRow`'s hover on a sticky cell (its row carries `group/row`): the same tint, over the card so that the
 *  seasons scrolling beneath never show through. */
export const STICKY_ROW_HOVER_CLASS =
  "group-hover/row:bg-[color-mix(in_oklch,var(--muted)_50%,var(--card))]"

/** The ramp's colour at `at` (0 red … 1 green), mixed between the band colours. */
const rampColour = (at: number) =>
  `color-mix(in oklch, var(--band-above) ${Math.round(at * 100)}%, var(--band-below))`

/**
 * The class and style of a cell with `tone`; an empty cell is hatched. `opaque` keeps the cell's own background
 * colour (a sticky cell's `bg-card`) under the tint, so the seasons scrolling beneath never show through.
 */
export function toneOf(
  tone: TokensTone,
  empty: boolean,
  opaque = false
): { className: string; style?: CSSProperties } {
  if (empty) return { className: HATCH_CLASS }
  if (tone === null) return { className: "" }
  const tint =
    tone.kind === "band"
      ? BAND_TINT_COLOUR[tone.band]
      : `color-mix(in oklch, ${rampColour(tone.at)} 22%, transparent)`
  if (opaque) {
    return {
      className: "",
      style: { backgroundImage: `linear-gradient(${tint}, ${tint})` },
    }
  }
  return tone.kind === "band"
    ? { className: BAND_TINT[tone.band] }
    : { className: "", style: { backgroundColor: tint } }
}

/** The solid fill of a spark-bar with `tone`. */
export function barOf(tone: TokensTone): {
  className: string
  style?: CSSProperties
} {
  if (tone === null) return { className: "bg-muted-foreground/40" }
  if (tone.kind === "band") return { className: BAND_FILL[tone.band] }
  return { className: "", style: { backgroundColor: rampColour(tone.at) } }
}
