import { DAY_MS } from "./durations"
import { dateTimeFormat } from "./format-date-time"

/**
 * Formats a farming estimate's completion date (an ISO `yyyy-mm-dd` calendar day from
 * `estimate.ts`'s `formatDate`, counted from `localToday()`) as a locale-aware short date, e.g. "Oct 11".
 *
 * The date's components are parsed explicitly through `Date.UTC` rather than handing the string to
 * `new Date(...)`: the value names a calendar day, not an instant, and letting the formatter apply
 * the viewer's local time zone rolls that day back by one for anyone west of UTC. The formatter is
 * pinned to UTC for the same reason.
 *
 * Lives in `shared` rather than beside its first caller because both the Goals list (a page) and
 * the project row (a feature) render this same value, and a feature may not import from a page.
 *
 * Returns null for a value that is not a well-formed `yyyy-mm-dd` date, so callers can fall back to
 * their own empty-state copy rather than rendering "Invalid Date". `full` gives the long form with the
 * weekday and year, for a tooltip on the short date; `shortWithYear` follows `formatShortDate`'s
 * rule, "Jan 5, 2027" when that is not the viewer's current year.
 */
export function formatEstimateDate(
  isoDate: string | null | undefined,
  locale: string,
  style: "short" | "shortWithYear" | "full" = "short"
): string | null {
  if (!isoDate) return null

  const [year, month, day] = isoDate.split("-").map(Number)
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return null
  }

  const date = new Date(Date.UTC(year, month - 1, day))
  if (Number.isNaN(date.getTime())) return null

  // `full` ("Tuesday, October 11, 2026") is the short date's tooltip, where the year and weekday fit.
  if (style === "full") {
    return dateTimeFormat(locale, {
      dateStyle: "full",
      timeZone: "UTC",
    }).format(date)
  }
  const withYear =
    style === "shortWithYear" && year !== new Date().getFullYear()
  return dateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date)
}

/** The `YYYY-MM-DD` an instant falls on in the viewer's own zone, as `formatEstimateDate` reads it. */
export function localIsoDate(ms: number): string {
  const date = new Date(ms)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * The viewer's own calendar day as a UTC-midnight `Date`: farming Day 1 for every estimate.
 * Estimates add whole UTC days to it and print the UTC day, so Plan › Goals and Plan › Schedule both
 * count from the day the viewer sees on their clock, never the UTC day (tacticus-planner-apps#816).
 */
export function localToday(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

/** Whole days from `today` to the ISO `yyyy-mm-dd` date, never negative (0 is today). `today` is the
 *  viewer's own day, the one estimate dates count from (#816). Insights' outlook and the project
 *  cards' "Done by" read the same count. */
export function daysUntil(isoDate: string, today: Date = localToday()): number {
  const [year = 0, month = 1, day = 1] = isoDate.split("-").map(Number)
  const target = Date.UTC(year, month - 1, day)
  const start = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  )
  return Math.max(0, Math.round((target - start) / DAY_MS))
}
