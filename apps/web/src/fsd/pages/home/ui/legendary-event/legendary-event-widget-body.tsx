import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { ChevronRight } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import {
  dateTimeFormat,
  formatEventCountdown,
  useDateLocale,
} from "@/shared/lib"
import { EntityIcon, LiveBadge } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"
import {
  LegendaryEventLanes,
  LegendaryEventShardsProgress,
} from "@/widgets/legendary-event-progress"

import type { HomeLegendaryEventViewModel } from "../../model/legendary-event/home-legendary-event.view-model"
import { useHomeLegendaryEvent } from "../../model/legendary-event/use-home-legendary-event"
import { HomeCardFailure } from "../home-card-failure"
import { LegendaryEventWidgetSkeleton } from "./legendary-event-widget-skeleton"

type EventState = Extract<HomeLegendaryEventViewModel, { kind: "event" }>

/** The Legendary Event card's body: reads the events, the synced progress and roster, and shows
 *  the event with its shards and lane progress. Its own chunk (lazy from the card), so the lane and
 *  reward maths don't join Home's startup bundle. */
export function LegendaryEventWidgetBody() {
  const state = useHomeLegendaryEvent()
  return <WidgetBody nowMs={state.nowMs} state={state} />
}

function WidgetBody({
  state,
  nowMs,
}: {
  state: HomeLegendaryEventViewModel
  nowMs: number
}) {
  const { t } = useTranslation("common")

  if (state.kind === "loading") return <LegendaryEventWidgetSkeleton />
  if (state.kind === "error") {
    return (
      <HomeCardFailure
        data-testid="home-legendary-event-error"
        message={t("home.legendary.error")}
      />
    )
  }
  if (state.kind === "none") {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="home-legendary-event-none"
      >
        {t("home.legendary.none")}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <EventHeader nowMs={nowMs} state={state} />
      {state.synced.kind === "unavailable" ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="home-legendary-event-synced-unavailable"
        >
          {t("home.legendary.syncedUnavailable")}
        </p>
      ) : (
        <div
          className="flex flex-col gap-4"
          data-testid="home-legendary-event-synced"
        >
          {state.synced.shards ? (
            <LegendaryEventShardsProgress shards={state.synced.shards} />
          ) : null}
          <LegendaryEventLanes
            compact={!state.live}
            lanes={state.synced.lanes}
          />
        </div>
      )}
    </div>
  )
}

/** V1's header: the unit's portrait, name and run, and under them when the run starts (or, live,
 *  ends) with its countdown. A tile with a chevron that opens the event page. */
function EventHeader({ state, nowMs }: { state: EventState; nowMs: number }) {
  const { t, i18n } = useTranslation("common")
  const dateLocale = useDateLocale()
  const unitName = useUnitName()
  const target = state.live ? state.endMs : state.startMs
  const date = dateTimeFormat(dateLocale, {
    month: "long",
    day: "numeric",
  }).format(target)
  const when = formatEventCountdown(target, nowMs, i18n.language, {
    withHours: true,
    narrow: true,
  })
  return (
    // A bordered tile with a chevron, like Upcoming events' rows, so it reads as the way into the
    // event page.
    <Link
      className="flex min-w-0 items-center gap-3 rounded-xl border interactive-surface p-3 outline-none"
      data-testid="home-legendary-event-tile"
      to={`/legendary-events/${state.eventId}`}
    >
      <EntityIcon
        alt=""
        className="shrink-0 rounded-full ring-2 ring-(--event-family-heroes)"
        size="portrait-sm"
        src={characterIcon(state.eventId as UnitId)}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">
            {unitName("Character", state.eventId)}
          </span>
          {state.run === null ? null : (
            <span
              className="shrink-0 text-sm text-muted-foreground"
              data-testid="home-legendary-event-run"
            >
              <span aria-hidden="true">
                {t("home.legendary.runShort", { run: state.run })}
              </span>
              <span className="sr-only">
                {t("home.events.run", { run: state.run })}
              </span>
            </span>
          )}
          {state.live ? (
            <LiveBadge
              className="shrink-0"
              data-testid="home-legendary-event-live"
              label={t("nav.live")}
            />
          ) : null}
        </span>
        <span
          className="flex min-w-0 flex-wrap gap-x-1.5 text-sm text-muted-foreground"
          data-testid="home-legendary-event-when"
        >
          <span>
            {t(
              state.live ? "home.legendary.endsOn" : "home.legendary.startsOn",
              {
                date,
              }
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {t(
              state.live
                ? "home.legendary.timeLeft"
                : "home.legendary.startsIn",
              { when }
            )}
          </span>
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-icon shrink-0 text-muted-foreground"
      />
    </Link>
  )
}
