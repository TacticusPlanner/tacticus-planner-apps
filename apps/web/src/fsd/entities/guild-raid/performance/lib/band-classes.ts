import type { Band } from "./format"

/** The text colour of a band. */
export const bandTextClass: Record<Band, string> = {
  above: "text-band-above",
  around: "text-band-around",
  below: "text-band-below",
}

/** The fill colour of a band (dots, bars). */
export const bandFillClass: Record<Band, string> = {
  above: "bg-band-above",
  around: "bg-band-around",
  below: "bg-band-below",
}
