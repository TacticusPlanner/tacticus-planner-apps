import { useMemo, useState } from "react"

import { parseLocalDate, toIsoDate } from "../../../model/events-calendar-calc"
import type { EventsCalendarWeek } from "../../../model/events-calendar.types"
import { DayColumnsBackdrop } from "./day-columns-backdrop"
import { EventLaneRow } from "./event-lane-row"
import { dateTimeFormat, useDateLocale } from "@/shared/lib"

// The month as whole weeks (starting on the device's first day of the week), each row the week view's Gantt lanes in compact form: an
// event running across a week boundary continues as a new bar on the next row. Days outside the month
// stay visible but muted so a week never looks cut short.
export function EventsCalendarMonth({
  month,
  weeks,
}: {
  /** Any date in the viewed month. */
  month: Date
  weeks: EventsCalendarWeek[]
}) {
  const dateLocale = useDateLocale()
  const weekdayFormatter = useMemo(
    () => dateTimeFormat(dateLocale, { weekday: "short" }),
    [dateLocale]
  )
  const dayFormatter = useMemo(
    () => dateTimeFormat(dateLocale, { day: "numeric" }),
    [dateLocale]
  )
  // The day the calendar was opened: render stays pure, and a reload picks up a new day.
  const [todayIso] = useState(() => toIsoDate(new Date()))
  const firstWeek = weeks[0]

  return (
    <div className="flex flex-col" data-testid="events-calendar-month">
      {firstWeek ? (
        <div className="grid grid-cols-7 gap-2 pb-1">
          {firstWeek.days.map((day) => (
            <div className="px-1 text-xs text-muted-foreground" key={day.date}>
              {weekdayFormatter.format(parseLocalDate(day.date))}
            </div>
          ))}
        </div>
      ) : null}
      {weeks.map((week) => (
        <div
          className="border-t py-1"
          data-testid="events-calendar-month-week"
          key={week.days[0]?.date}
        >
          <div className="relative flex min-h-20 flex-col gap-1 py-1">
            <DayColumnsBackdrop
              dates={week.days.map((day) => day.date)}
              todayIso={todayIso}
            />
            <div className="relative grid grid-cols-7 gap-2">
              {week.days.map((day) => {
                const date = parseLocalDate(day.date)
                const isToday = day.date === todayIso
                const inMonth = date.getMonth() === month.getMonth()

                return (
                  <div
                    className="px-1 text-xs font-medium data-[in-month=false]:text-muted-foreground/60 data-[today=true]:font-semibold data-[today=true]:text-primary"
                    data-in-month={inMonth}
                    data-testid="events-calendar-day-header"
                    data-today={isToday}
                    key={day.date}
                  >
                    {dayFormatter.format(date)}
                  </div>
                )
              })}
            </div>
            <div className="relative flex flex-col gap-1">
              {week.lanes.map((lane, laneIndex) => (
                <EventLaneRow compact key={laneIndex} lane={lane} />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
