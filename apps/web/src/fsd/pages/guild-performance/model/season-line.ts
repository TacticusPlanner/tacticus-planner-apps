import { dateTimeFormat } from "@/shared/lib"

import { seasonDay } from "./tokens-view"

export type SeasonLine =
  | { kind: "live"; n: number; m: number }
  | { kind: "dates"; range: string }
  | { kind: "plain" }

/**
 * Your overview's season line (spec: guild-performance-your-overview): the day of a live season, the short date
 * range of a final one, or the season alone when its dates are unknown.
 */
export function seasonLine(
  season: { final: boolean; startsAt: string | null; endsAt: string | null },
  now: number,
  locale: string | undefined
): SeasonLine {
  if (season.startsAt === null || season.endsAt === null) {
    return { kind: "plain" }
  }
  if (!season.final) {
    const day = seasonDay(season, now)
    if (day) return { kind: "live", ...day }
  }
  const start = new Date(season.startsAt)
  const end = new Date(season.endsAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { kind: "plain" }
  }
  return {
    kind: "dates",
    range: dateTimeFormat(locale, {
      month: "short",
      day: "numeric",
    }).formatRange(start, end),
  }
}
