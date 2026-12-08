import type { LegendaryEventLifecycle } from "@/entities/legendary-event"
import {
  dateTimeFormat,
  formatEventCountdown,
  formatShortDate,
} from "@/shared/lib"

export interface EventTimingText {
  /** The local date, with the time of day unless the caller drops it. */
  date: string
  inKey: "hub.endsIn" | "hub.startsIn"
  /** Date and countdown on one line: "Starts Dec 13 · in 25 days". */
  lineKey: "hub.endsLine" | "hub.startsLine"
  when: string
}

/** The local date and time of an instant in the device timezone (event windows stay UTC). */
function formatLocalDateTime(epochMs: number, dateLocale: string): string {
  return dateTimeFormat(dateLocale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(epochMs)
}

/** The timing lines for an event: run end for an active one, next run start for an upcoming one,
 *  nothing for an archived one. */
export function eventTiming(
  lifecycle: LegendaryEventLifecycle,
  nowMs: number,
  locale: string,
  /** Locale for the date stamp (see `useDateLocale`); `locale` words the countdown. */
  dateLocale: string = locale,
  /** False shows the date without the time of day (the hub cards). */
  withTime = true
): EventTimingText | undefined {
  if (lifecycle.runStartMs === undefined) return undefined
  const active = lifecycle.state === "active"
  const targetMs = active ? lifecycle.runEndMs : lifecycle.runStartMs
  // A date without a time names the run's last playable day: a run ending at 00:00 UTC on Dec 20
  // is last played on Dec 19 (LE audit 4, N8).
  const dateMs = active && !withTime ? targetMs - 1 : targetMs
  return {
    date: withTime
      ? formatLocalDateTime(targetMs, dateLocale)
      : formatShortDate(dateMs, dateLocale, nowMs),
    inKey: active ? "hub.endsIn" : "hub.startsIn",
    lineKey: active ? "hub.endsLine" : "hub.startsLine",
    // Calendar days in the device's zone, so the span matches the date beside it (LE audit 4, N8).
    when: formatEventCountdown(dateMs, nowMs, locale, { calendarDays: true }),
  }
}
