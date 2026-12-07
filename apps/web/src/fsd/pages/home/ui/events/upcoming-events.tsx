import { useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Button } from "@workspace/ui/components/button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  dateTimeFormat,
  formatEventCountdown,
  useDateLocale,
} from "@/shared/lib"
import { CountdownChip } from "@/shared/ui"

import { homeCardLimit } from "../../model/home-card-limit"
import {
  homeRememberedCounts,
  listSkeletonShape,
} from "../../model/remembered-count"
import { useRememberedCount } from "../../model/use-remembered-count"
import { collapseUpcoming } from "../../model/select-home-events"
import type { HomeEventRow } from "../../model/select-home-events"
import type { HomeEventsState } from "../../model/use-home-events"
import { HomeEventTile } from "./home-event-tile"
import { LegendaryEventPlanButton } from "./legendary-event-plan-button"
import { HomeListSkeleton } from "../home-list-skeleton"

/** Home's "Upcoming events" card: the next occurrence of each kind (Home Screen Event, Legendary
 *  Event, Campaign Event, Incursion, Quest, Hero Release Event, Survival, event shop) by start, the next
 *  Legendary Event pinned among the shown rows unless one is live. A shop with no
 *  start date yet reads "Start date TBA". Distinct from the Events calendar. Each row links to its
 *  own planner page; the header's "See all upcoming" opens the Legendary Events hub at its upcoming
 *  groups. Shows Home's card count (`homeCardLimit`) until "Show more". */
export function UpcomingEvents({ events }: { events: HomeEventsState }) {
  const { t } = useTranslation("common")
  const [expanded, setExpanded] = useState(false)
  const isMobile = useIsMobile()
  const limit = homeCardLimit(isMobile)
  // As many placeholder rows as the card showed last time, so it doesn't grow on arrival.
  const remembered = useRememberedCount(
    homeRememberedCounts.upcomingEvents,
    events.status === "ready" ? events.upcoming.length : null
  )

  const body = (() => {
    if (events.status === "loading") {
      return (
        <HomeListSkeleton
          data-testid="home-events-loading"
          // The empty state's two lines: its message and the planner links.
          messageClassName="h-11 w-full"
          {...listSkeletonShape(remembered, limit)}
        >
          <span className="sr-only">{t("home.events.loading")}</span>
        </HomeListSkeleton>
      )
    }
    if (events.status === "error") {
      return (
        <p className="text-sm text-destructive" data-testid="home-events-error">
          {t("home.events.error")}
        </p>
      )
    }

    const failedType =
      events.failedSource === "homeScreen"
        ? t("home.events.openHse")
        : events.failedSource === "legendary"
          ? t("home.events.openLegendaryEvents")
          : undefined

    const collapsed = collapseUpcoming(events, limit)
    const hiddenCount = events.upcoming.length - collapsed.length
    const shown = expanded ? events.upcoming : collapsed

    return (
      <div className="flex flex-col gap-2">
        {failedType ? (
          <p
            className="text-sm text-destructive"
            data-testid="home-events-source-failed"
          >
            {t("home.events.sourceFailed", { type: failedType })}
          </p>
        ) : null}
        {events.upcoming.length === 0 ? (
          <EmptyBody />
        ) : (
          <ul className="flex flex-col gap-2" data-testid="home-events-list">
            {shown.map((row) => (
              <li key={row.key}>
                <UpcomingEventRow nowMs={events.nowMs} row={row} />
              </li>
            ))}
          </ul>
        )}
        {hiddenCount > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              aria-expanded={expanded}
              data-testid="home-events-toggle"
              onClick={() => setExpanded((value) => !value)}
              size="sm"
              variant="ghost"
            >
              {expanded
                ? t("home.events.showLess")
                : t("home.events.showMore", { count: hiddenCount })}
            </Button>
            {expanded ? (
              <Button
                data-testid="home-events-view-calendar"
                onClick={scrollToCalendar}
                size="sm"
                variant="outline"
              >
                {t("home.events.viewCalendar")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    )
  })()

  return (
    <Card data-testid="home-events-widget" id="home-upcoming">
      <CardHeader>
        <CardTitle>{t("home.events.title")}</CardTitle>
        <CardAction>
          {/* Home lists only the next Legendary Event; the hub lists every one still to come. */}
          <Button asChild size="sm" variant="ghost">
            <Link data-testid="home-events-see-all" to={LE_HUB_UPCOMING_PATH}>
              {t("home.events.seeAllUpcoming")}
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  )
}

/** The Legendary Events hub, scrolled to its Up next / Not announced yet groups. */
const LE_HUB_UPCOMING_PATH = "/legendary-events#upcoming"

/** The Events calendar's card id on Home. */
const CALENDAR_ID = "home-calendar"

/** Brings the Events calendar further down Home into view. */
function scrollToCalendar() {
  document
    .getElementById(CALENDAR_ID)
    ?.scrollIntoView({ behavior: "smooth", block: "start" })
}

function EmptyBody() {
  const { t } = useTranslation("common")
  const link = "font-medium text-primary underline-offset-4 hover:underline"
  return (
    <div
      className="flex flex-col gap-1 text-sm text-muted-foreground"
      data-testid="home-events-empty"
    >
      <p>{t("home.events.empty")}</p>
      <p className="flex flex-wrap gap-x-4">
        <Link className={link} to="/dailies/hse">
          {t("home.events.openHse")}
        </Link>
        <Link className={link} to="/legendary-events">
          {t("home.events.openLegendaryEvents")}
        </Link>
      </p>
    </div>
  )
}

/** An upcoming event as a list row in Right now's tile style: its name, then when it starts and a
 *  short countdown. A Legendary Event keeps its plan action at the end of the row. */
function UpcomingEventRow({
  nowMs,
  row,
}: {
  nowMs: number
  row: HomeEventRow
}) {
  const { t, i18n } = useTranslation("common")
  const dateLocale = useDateLocale()
  const dateTba = row.type === "eventShop" && row.dateTba
  const countdown = (narrow: boolean) =>
    formatEventCountdown(row.startMs, nowMs, i18n.language, {
      withHours: true,
      narrow,
    })

  return (
    <HomeEventTile
      action={
        row.type === "legendaryEvent" ? (
          <LegendaryEventPlanButton eventId={row.unitId} />
        ) : undefined
      }
      details={
        <>
          <span className="whitespace-nowrap" data-testid="home-events-start">
            {dateTba
              ? t("home.events.startDateTba")
              : dateTimeFormat(dateLocale, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                }).format(row.startMs)}
          </span>
          {dateTba ? null : (
            <CountdownChip
              srText={t("home.events.startsIn", { when: countdown(false) })}
              text={countdown(true)}
            />
          )}
        </>
      }
      row={row}
    />
  )
}
