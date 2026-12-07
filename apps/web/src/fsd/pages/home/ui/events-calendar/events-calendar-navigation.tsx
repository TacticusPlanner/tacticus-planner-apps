import { useMemo } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import type {
  EventsCalendarView,
  EventsCalendarViewModel,
} from "../../model/events-calendar.types"
import { dateTimeFormat, useDateLocale } from "@/shared/lib"
import { SegmentedControl } from "@/shared/ui"

const VIEWS: readonly EventsCalendarView[] = ["day", "week", "month"]

const PREVIOUS_LABEL_KEYS = {
  day: "navigation.previousDay",
  week: "navigation.previousWeek",
  month: "navigation.previousMonth",
} as const satisfies Record<EventsCalendarView, string>

const NEXT_LABEL_KEYS = {
  day: "navigation.nextDay",
  week: "navigation.nextWeek",
  month: "navigation.nextMonth",
} as const satisfies Record<EventsCalendarView, string>

export function EventsCalendarNavigation({
  calendar,
}: {
  calendar: Pick<
    EventsCalendarViewModel,
    | "view"
    | "setView"
    | "rangeStart"
    | "rangeEnd"
    | "goToPrevious"
    | "goToNext"
    | "goToToday"
  >
}) {
  const { t } = useTranslation("events")
  const dateLocale = useDateLocale()
  const rangeFormatter = useMemo(
    () =>
      dateTimeFormat(dateLocale, {
        month: "short",
        day: "numeric",
      }),
    [dateLocale]
  )
  const monthFormatter = useMemo(
    () =>
      dateTimeFormat(dateLocale, {
        month: "long",
        year: "numeric",
      }),
    [dateLocale]
  )
  const dayFormatter = useMemo(
    () =>
      dateTimeFormat(dateLocale, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    [dateLocale]
  )
  const lastVisibleDay = new Date(calendar.rangeEnd.getTime() - 1)
  const rangeLabel =
    calendar.view === "month"
      ? monthFormatter.format(calendar.rangeStart)
      : calendar.view === "day"
        ? dayFormatter.format(calendar.rangeStart)
        : rangeFormatter.formatRange(calendar.rangeStart, lastVisibleDay)

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2"
      data-testid="events-calendar-navigation"
    >
      <div className="flex items-center gap-2">
        <Button
          aria-label={t(PREVIOUS_LABEL_KEYS[calendar.view])}
          data-testid="events-calendar-previous"
          onClick={calendar.goToPrevious}
          size="icon"
          variant="outline"
        >
          <ChevronLeft />
        </Button>
        <span
          className="min-w-32 text-center text-sm font-medium"
          data-testid="events-calendar-range-label"
        >
          {rangeLabel}
        </span>
        <Button
          aria-label={t(NEXT_LABEL_KEYS[calendar.view])}
          data-testid="events-calendar-next"
          onClick={calendar.goToNext}
          size="icon"
          variant="outline"
        >
          <ChevronRight />
        </Button>
        <Button onClick={calendar.goToToday} variant="outline">
          {t("navigation.today")}
        </Button>
      </div>
      <SegmentedControl
        label={t("navigation.view")}
        onValueChange={calendar.setView}
        options={VIEWS.map((view) => ({
          value: view,
          label: t(`navigation.views.${view}`),
        }))}
        testId="events-calendar-view"
        value={calendar.view}
      />
    </div>
  )
}
