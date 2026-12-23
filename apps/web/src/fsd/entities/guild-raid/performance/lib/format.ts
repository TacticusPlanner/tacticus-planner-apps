/**
 * Guild Performance number formats (spec: guild-performance-shell, "Numbers and bands have one format").
 * Every function takes the viewer's locale so digits and separators follow the language.
 */

import { dateTimeFormat, numberFormat } from "@/shared/lib"

/** Shown for a value that is missing; never a 0. */
const MISSING = "—"

/** Damage in a table: full and grouped, e.g. "1,234,567". */
export function fmtFull(value: number | null | undefined, locale: string) {
  return value == null
    ? MISSING
    : numberFormat(locale).format(Math.round(value))
}

/** Damage in a tile or caption: compact with two decimals, e.g. "1.42M", "412.63M". */
export function fmtCompact(value: number | null | undefined, locale: string) {
  if (value == null) return MISSING
  return numberFormat(locale, {
    notation: "compact",
    minimumFractionDigits: Math.abs(value) >= 1000 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value)
}

/** HP left as a pair, e.g. "2.10M/37.50M". */
export function fmtHp(
  remaining: number | null | undefined,
  maximum: number | null | undefined,
  locale: string
) {
  return `${fmtCompact(remaining, locale)}/${fmtCompact(maximum, locale)}`
}

/** A ratio against an average as a signed whole percent, e.g. 1.3028 → "+30%", 0.92 → "−8%". */
export function fmtSignedPct(ratio: number | null | undefined, locale: string) {
  if (ratio == null || !Number.isFinite(ratio)) return MISSING
  const percent = Math.round((ratio - 1) * 100)
  const digits = numberFormat(locale).format(Math.abs(percent))
  return percent > 0
    ? `+${digits}%`
    : percent < 0
      ? `−${digits}%`
      : `${digits}%`
}

/** A difference with its sign and two decimals, e.g. 0.04 → "+0.04", −0.1 → "−0.10"; no sign when it rounds to 0. */
export function fmtSignedDecimal(
  value: number | null | undefined,
  locale: string
) {
  if (value == null || !Number.isFinite(value)) return MISSING
  const hundredths = Math.round(value * 100)
  const digits = fmtDecimal(Math.abs(hundredths) / 100, 2, locale)
  return hundredths > 0 ? `+${digits}` : hundredths < 0 ? `−${digits}` : digits
}

/** A fraction as an unsigned whole percent in the viewer's locale, e.g. 0.86 → "86%" ("86 %" in French). */
export function fmtPct(fraction: number | null | undefined, locale: string) {
  if (fraction == null || !Number.isFinite(fraction)) return MISSING
  return numberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(fraction)
}

/** A time as a short date and time in the viewer's locale, e.g. "Nov 27, 14:05". */
export function fmtTime(value: string | number | Date, locale: string) {
  return dateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value))
}

/** A plain decimal with a fixed number of places, e.g. tokens per 10M HP "2.40". */
export function fmtDecimal(
  value: number | null | undefined,
  digits: number,
  locale: string
) {
  if (value == null || !Number.isFinite(value)) return MISSING
  return numberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export type Band = "above" | "around" | "below"

/** A value against a guild average: above at +20% or more, around within ±20%, below under −20%. */
export function band(ratio: number): Band {
  if (ratio >= 1.2) return "above"
  if (ratio > 0.8) return "around"
  return "below"
}

/** `value / average`, or null when there is no average to compare with. */
export function ratioTo(value: number, average: number | null | undefined) {
  return average != null && average > 0 ? value / average : null
}

/** Tokens per 10M of boss HP, e.g. 9 tokens on 37,500,000 HP → 2.4; null without a maximum HP. */
export function tokensPer10M(tokens: number, bossMaximumHp: number | null) {
  return bossMaximumHp != null && bossMaximumHp > 0
    ? tokens / (bossMaximumHp / 10_000_000)
    : null
}
