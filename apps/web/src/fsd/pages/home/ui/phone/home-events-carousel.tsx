import { Link } from "react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { formatEventCountdown } from "@/shared/lib"
import { LiveBadge, TruncatedText } from "@/shared/ui"

import { useHomeEventName } from "../../model/events/use-home-event-name"
import { useHomeItemTap } from "../../model/use-home-analytics"
import type { HomeEventRow } from "../../model/select-home-events"
import type { HomeEventsState } from "../../model/use-home-events"
import { HomeEventVisual } from "../events/home-event-visual"
import { HomeCarousel, HomeSectionHeading } from "./home-carousel"

type CarouselRow = Exclude<HomeEventRow, { type: "guildWar" }>

/** What each card's footer says it opens (the event's planner page). */
const ACTION_KEYS = {
  homeScreen: "home.phone.actions.homeScreen",
  hre: "home.phone.actions.hre",
  quest: "home.phone.actions.quest",
  incursion: "home.phone.actions.incursion",
  campaignEvent: "home.phone.actions.campaignEvent",
  survival: "home.phone.actions.survival",
  eventShop: "home.phone.actions.eventShop",
} as const satisfies Record<CarouselRow["type"], string>

/** The Events calendar further down Home, which the heading's link scrolls to. */
const CALENDAR_ID = "home-calendar"

/**
 * The phone Home's "Events": a carousel of the live events (soonest end first, with Live and how
 * long they have left), then the next of each kind. Each card opens the event's planner page, and
 * its footer names what you do there. Guild War sits in the Guild card, Legendary Events in their
 * own card.
 */
export function HomeEventsCarousel({ events }: { events: HomeEventsState }) {
  const { t } = useTranslation("common")
  const tap = useHomeItemTap()
  const rows: CarouselRow[] =
    events.status === "ready"
      ? [...events.live, ...events.upcoming].filter(
          (row): row is CarouselRow => row.type !== "guildWar"
        )
      : []

  const body = (() => {
    if (events.status === "loading") {
      return (
        <div
          className="flex gap-3 overflow-hidden"
          data-testid="home-events-loading"
          role="status"
        >
          <span className="sr-only">{t("home.events.loading")}</span>
          {[0, 1].map((index) => (
            <Skeleton
              aria-hidden="true"
              className="h-30 w-58 shrink-0 rounded-2xl"
              key={index}
            />
          ))}
        </div>
      )
    }
    if (rows.length === 0) {
      return (
        <p
          className="text-sm text-muted-foreground"
          data-testid="home-events-empty"
        >
          {t("home.events.empty")}
        </p>
      )
    }
    return (
      <HomeCarousel
        carousel="events"
        data-testid="home-events-carousel"
        label={t("home.phone.events")}
      >
        {rows.map((row, index) => (
          <li className="flex shrink-0 snap-start" key={row.key}>
            <HomeEventCard
              nowMs={events.nowMs}
              onTap={() => tap("event", row.type, index)}
              row={row}
            />
          </li>
        ))}
      </HomeCarousel>
    )
  })()

  return (
    <section
      aria-labelledby="home-events-heading"
      className="flex flex-col gap-2"
      data-testid="home-events"
    >
      <HomeSectionHeading
        action={
          <Button
            className="-mr-2 text-muted-foreground"
            data-testid="home-events-calendar"
            onClick={() =>
              document
                .getElementById(CALENDAR_ID)
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            size="sm"
            variant="ghost"
          >
            {t("home.phone.calendar")}
          </Button>
        }
        id="home-events-heading"
        title={t("home.phone.events")}
      />
      {body}
    </section>
  )
}

function HomeEventCard({
  row,
  nowMs,
  onTap,
}: {
  row: CarouselRow
  nowMs: number
  onTap: () => void
}) {
  const { t, i18n } = useTranslation("common")
  const eventName = useHomeEventName()
  const countdown = (targetMs: number) =>
    formatEventCountdown(targetMs, nowMs, i18n.language, { withHours: true })
  const when = (() => {
    if (row.live) {
      // A projected Campaign Event end is the catalog's guess, not the game's.
      return row.type === "campaignEvent" && !row.endConfirmed
        ? t("home.events.endUnconfirmed")
        : t("home.events.endsIn", { when: countdown(row.endMs) })
    }
    return row.type === "eventShop" && row.dateTba
      ? t("home.events.startDateTba")
      : t("home.events.startsIn", { when: countdown(row.startMs) })
  })()

  return (
    <Link
      className="flex w-58 flex-col rounded-2xl border bg-card interactive-surface outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      data-live={row.live}
      data-testid="home-event-card"
      data-type={row.type}
      onClick={onTap}
      to={row.destination}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3 px-3 pt-3 pb-2.5">
        <HomeEventVisual row={row} size="icon-xl" />
        <span className="flex min-w-0 flex-col gap-0.5">
          {row.live ? (
            <LiveBadge className="self-start" label={t("nav.live")} />
          ) : (
            <span className="text-xs font-semibold text-muted-foreground">
              {t("home.phone.upcoming")}
            </span>
          )}
          <TruncatedText className="font-medium">
            {eventName(row)}
          </TruncatedText>
          <span className="truncate text-xs text-muted-foreground tabular-nums">
            {when}
          </span>
        </span>
      </span>
      <span className="flex h-10 items-center justify-between border-t px-3 text-sm font-medium text-primary">
        {t(ACTION_KEYS[row.type])}
        <ChevronRight aria-hidden="true" className="size-icon-sm" />
      </span>
    </Link>
  )
}
