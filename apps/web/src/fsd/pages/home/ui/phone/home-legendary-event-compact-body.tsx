import { Link } from "react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import {
  dateTimeFormat,
  formatEventCountdown,
  useDateLocale,
} from "@/shared/lib"
import { EntityIcon, LiveBadge } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"
import { LegendaryEventLaneColumns } from "@/widgets/legendary-event-progress"

import type {
  HomeLegendaryEventNext,
  HomeLegendaryEventViewModel,
} from "../../model/legendary-event/home-legendary-event.view-model"
import { useHomeLegendaryEvent } from "../../model/legendary-event/use-home-legendary-event"
import { useHomeItemTap } from "../../model/use-home-analytics"
import { HomeCardFailure } from "../home-card-failure"

type EventState = Extract<HomeLegendaryEventViewModel, { kind: "event" }>

const ROW_LINK_CLASS =
  "flex min-w-0 items-center gap-3 rounded-xl outline-hidden focus-visible:ring-2 focus-visible:ring-ring"

/** The compact card's body: one header row, the lanes side by side, and the next event's row. */
export function HomeLegendaryEventCompactBody() {
  const { t } = useTranslation("common")
  const state = useHomeLegendaryEvent()

  if (state.kind === "loading") {
    return <Skeleton className="h-36 w-full rounded-2xl" />
  }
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
  return <CompactCard nowMs={state.nowMs} state={state} />
}

function CompactCard({ state, nowMs }: { state: EventState; nowMs: number }) {
  const { t, i18n } = useTranslation("common")
  const dateLocale = useDateLocale()
  const unitName = useUnitName()
  const tap = useHomeItemTap()
  const target = state.live ? state.endMs : state.startMs
  const date = dateTimeFormat(dateLocale, {
    month: "short",
    day: "numeric",
  }).format(target)
  const when = formatEventCountdown(target, nowMs, i18n.language, {
    withHours: true,
    narrow: true,
  })

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3">
      <Link
        className={ROW_LINK_CLASS}
        data-testid="home-legendary-event-tile"
        onClick={() => tap("legendaryEvent", state.eventId)}
        to={`/legendary-events/${state.eventId}`}
      >
        <EntityIcon
          alt=""
          className="shrink-0 rounded-full ring-2 ring-(--event-family-heroes)"
          size="icon-xl"
          src={characterIcon(state.eventId as UnitId)}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium">
              {unitName("Character", state.eventId)}
            </span>
            {state.run === null ? null : (
              <span
                className="shrink-0 text-muted-foreground"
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
            className="truncate text-xs text-muted-foreground tabular-nums"
            data-testid="home-legendary-event-when"
          >
            {t(
              state.live ? "home.legendary.endsOn" : "home.legendary.startsOn",
              {
                date,
              }
            )}
            {" · "}
            {t(
              state.live
                ? "home.legendary.timeLeft"
                : "home.legendary.startsIn",
              {
                when,
              }
            )}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-icon-sm shrink-0 text-muted-foreground"
        />
      </Link>
      {state.synced.kind === "ready" ? (
        <LegendaryEventLaneColumns lanes={state.synced.lanes} />
      ) : (
        <p
          className="text-sm text-muted-foreground"
          data-testid="home-legendary-event-synced-unavailable"
        >
          {t("home.legendary.syncedUnavailable")}
        </p>
      )}
      {state.next ? <NextEventRow next={state.next} nowMs={nowMs} /> : null}
    </div>
  )
}

/** The event after the card's one: its portrait, name, run, and when it starts. */
function NextEventRow({
  next,
  nowMs,
}: {
  next: HomeLegendaryEventNext
  nowMs: number
}) {
  const { t, i18n } = useTranslation("common")
  const dateLocale = useDateLocale()
  const unitName = useUnitName()
  const tap = useHomeItemTap()
  const date = dateTimeFormat(dateLocale, {
    month: "short",
    day: "numeric",
  }).format(next.startMs)
  const when = formatEventCountdown(next.startMs, nowMs, i18n.language, {
    narrow: true,
  })

  return (
    <Link
      className={`${ROW_LINK_CLASS} border-t pt-3`}
      data-testid="home-legendary-event-next"
      onClick={() => tap("nextLegendaryEvent", next.eventId)}
      to={`/legendary-events/${next.eventId}`}
    >
      <EntityIcon
        alt=""
        className="shrink-0 rounded-full"
        size="portrait-xs"
        src={characterIcon(next.eventId as UnitId)}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">
          <span className="text-muted-foreground">
            {t("home.phone.nextLegendary")}
          </span>{" "}
          {unitName("Character", next.eventId)}
          {next.run === null ? null : (
            <span className="text-muted-foreground">
              {" "}
              {t("home.legendary.runShort", { run: next.run })}
            </span>
          )}
        </span>
        <span className="truncate text-xs text-muted-foreground tabular-nums">
          {t("home.legendary.startsOn", { date })}
          {" · "}
          {t("home.legendary.startsIn", { when })}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-icon-sm shrink-0 text-muted-foreground"
      />
    </Link>
  )
}
