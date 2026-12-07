import { useMemo } from "react"

import type { EventsCalendarDay } from "../../model/events-calendar.types"
import { EventAgendaRow } from "./event-entry-card"
import { dateTimeFormat, useDateLocale } from "@/shared/lib"

// One day in full: every event running that day as its own row, with the whole name and when it starts
// and ends, so nothing is cut short the way a narrow Gantt bar is. Same layout on desktop and mobile.
export function EventsCalendarDayView({ day }: { day: EventsCalendarDay }) {
  const dateLocale = useDateLocale()
  const windowFormatter = useMemo(
    () =>
      dateTimeFormat(dateLocale, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    [dateLocale]
  )

  return (
    <div
      className="grid gap-1.5 md:grid-cols-2"
      data-testid="events-calendar-day"
    >
      {day.entries.map((entry) => (
        <EventAgendaRow
          detail={windowFormatter.formatRange(
            new Date(entry.startUtc),
            new Date(entry.endUtc)
          )}
          entry={entry}
          isOccurrenceEnd={entry.isOccurrenceEnd}
          isOccurrenceStart={entry.isOccurrenceStart}
          key={entry.key}
        />
      ))}
    </div>
  )
}
