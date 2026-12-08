import type { LegendaryEventSchedule } from "@/entities/legendary-event"
import { formatShortDate, useDateLocale } from "@/shared/lib"

import type { RunHistory } from "../../../lib/run-history"
import { recordRunDays } from "./run-results.view-model"

/** The local date of a record's last progress, in the shared short format. */
export function useRunDate(progressAt: string): string {
  const dateLocale = useDateLocale()
  return formatShortDate(progressAt, dateLocale)
}

/** A record's run days ("Dec 13 – Dec 19") when the schedule knows them, else its last progress
 *  date (LE audit 4, A3). */
export function useRunDays(
  history: Pick<RunHistory, "run" | "progressAt">,
  schedule: LegendaryEventSchedule | undefined
): string {
  const dateLocale = useDateLocale()
  const days = schedule ? recordRunDays(schedule, history) : null
  if (!days) return formatShortDate(history.progressAt, dateLocale)
  const first = formatShortDate(days.firstMs, dateLocale)
  const last = formatShortDate(days.lastMs, dateLocale)
  return `${first} – ${last}`
}
