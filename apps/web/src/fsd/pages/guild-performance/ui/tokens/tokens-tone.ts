import type { CSSProperties } from "react"

import type { Band } from "@/entities/guild-raid/performance"

import type { TokensTone } from "../../model/tokens-view"

/** A band's cell tint. The value is printed on it in the foreground colour, so the tint is never the only signal. */
const BAND_TINT: Record<Band, string> = {
  above: "bg-band-above/20",
  around: "bg-band-around/25",
  below: "bg-band-below/20",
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

/** A cell of the live season: a dashed outline inside its edges. */
export const LIVE_CLASS =
  "outline-1 -outline-offset-2 outline-dashed outline-muted-foreground/60"

/** The ramp's colour at `at` (0 red … 1 green), mixed between the band colours. */
const rampColour = (at: number) =>
  `color-mix(in oklch, var(--band-above) ${Math.round(at * 100)}%, var(--band-below))`

/** The class and style of a cell with `tone`; an empty cell is hatched. */
export function toneOf(
  tone: TokensTone,
  empty: boolean
): { className: string; style?: CSSProperties } {
  if (empty) return { className: HATCH_CLASS }
  if (tone === null) return { className: "" }
  if (tone.kind === "band") return { className: BAND_TINT[tone.band] }
  return {
    className: "",
    style: {
      backgroundColor: `color-mix(in oklch, ${rampColour(tone.at)} 22%, transparent)`,
    },
  }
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
