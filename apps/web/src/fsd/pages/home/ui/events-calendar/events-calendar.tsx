import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import type { EventsCalendarViewModel } from "../../model/events-calendar.types"
import { useEventsCalendar } from "../../model/use-events-calendar"
import { EventsCalendarDesktop } from "./desktop/events-calendar-desktop"
import { EventsCalendarMonth } from "./desktop/events-calendar-month"
import { EventsCalendarDayView } from "./events-calendar-day"
import { EventsCalendarLegend } from "./events-calendar-legend"
import { EventsCalendarMobile } from "./mobile/events-calendar-mobile"
import { EventsCalendarNavigation } from "./events-calendar-navigation"
import { EventsCalendarState } from "./events-calendar-state"

export function EventsCalendar() {
  const { t } = useTranslation("common")
  const calendar = useEventsCalendar()
  const isMobile = useIsMobile()
  const showLegend = calendar.status === "ready"

  return (
    <Card data-testid="events-calendar" id="home-calendar">
      <CardHeader>
        <CardTitle>{t("home.calendar.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex w-full flex-col gap-4">
        <EventsCalendarNavigation calendar={calendar} />
        {showLegend ? <EventsCalendarLegend days={calendar.days} /> : null}
        <EventsCalendarBody calendar={calendar} isMobile={isMobile} />
      </CardContent>
    </Card>
  )
}

function EventsCalendarBody({
  calendar,
  isMobile,
}: {
  calendar: EventsCalendarViewModel
  isMobile: boolean
}) {
  if (calendar.status === "loading") {
    return <EventsCalendarState state="loading" />
  }
  if (calendar.status === "error") {
    return <EventsCalendarState onRetry={calendar.retry} state="error" />
  }
  // Mobile's agenda renders its own empty state per range (see EventsCalendarMobile); the grids and the
  // day list need the shared full-width one instead of an empty-looking layout.
  if (calendar.status === "empty" && (!isMobile || calendar.view === "day")) {
    return <EventsCalendarState state="empty" />
  }
  // The day list fits a phone as well as a desktop, so both show it.
  const [day] = calendar.days
  if (calendar.view === "day" && day) {
    return <EventsCalendarDayView day={day} />
  }
  if (isMobile) {
    return <EventsCalendarMobile agenda={calendar.agenda} />
  }
  if (calendar.view === "month") {
    return (
      <EventsCalendarMonth month={calendar.rangeStart} weeks={calendar.weeks} />
    )
  }
  return <EventsCalendarDesktop days={calendar.days} lanes={calendar.lanes} />
}
