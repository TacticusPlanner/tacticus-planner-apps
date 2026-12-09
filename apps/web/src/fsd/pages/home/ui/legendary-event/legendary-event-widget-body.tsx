import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { CircleCheck } from "lucide-react"
import {
  characterIcon,
  legendaryEventResourceIcon,
} from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Progress } from "@workspace/ui/components/progress"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import {
  ASCENSION_STEP_PROGRESSION,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import {
  dateTimeFormat,
  formatEventCountdown,
  useDateLocale,
  useNumberFormat,
} from "@/shared/lib"
import {
  CompactProgression,
  EntityIcon,
  LiveBadge,
  ObjectiveIcon,
} from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import type {
  HomeLegendaryEventLane,
  HomeLegendaryEventShards,
  HomeLegendaryEventViewModel,
} from "../../model/legendary-event/home-legendary-event.view-model"
import { useHomeLegendaryEvent } from "../../model/legendary-event/use-home-legendary-event"
import { LegendaryEventWidgetSkeleton } from "./legendary-event-widget-skeleton"

type EventState = Extract<HomeLegendaryEventViewModel, { kind: "event" }>

/** Every progress bar's colour: the Legendary Event accent, as on the event page. */
const BAR = "bg-(--event-legendary)"

/** Each lane's colour (V1's track colours), for its dot. */
const LANE_DOT: Record<LegendaryEventLaneId, string> = {
  alpha: "bg-(--lane-alpha)",
  beta: "bg-(--lane-beta)",
  gamma: "bg-(--lane-gamma)",
}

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
      <p
        className="text-sm text-destructive"
        data-testid="home-legendary-event-error"
      >
        {t("home.legendary.error")}
      </p>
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
            <ShardsProgress shards={state.synced.shards} />
          ) : null}
          <Lanes compact={!state.live} lanes={state.synced.lanes} />
        </div>
      )}
    </div>
  )
}

/** V1's header: the unit's portrait, name and run, and on the right when the run starts (or, live,
 *  ends) with its countdown. Links to the event page. */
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
    <div className="border-b pb-3">
      <Link
        className="-mx-2 -my-1 flex items-center justify-between gap-3 rounded-lg px-2 py-1 outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50"
        data-testid="home-legendary-event-tile"
        to={`/legendary-events/${state.eventId}`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <EntityIcon
            alt=""
            className="shrink-0 rounded-full ring-2 ring-(--event-family-heroes)"
            size="portrait-sm"
            src={characterIcon(state.eventId as UnitId)}
          />
          <span className="flex min-w-0 flex-col items-start gap-1">
            <span className="flex min-w-0 items-baseline gap-1.5">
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
            </span>
            {state.live ? (
              <LiveBadge
                data-testid="home-legendary-event-live"
                label={t("nav.live")}
              />
            ) : null}
          </span>
        </span>
        <span
          className="flex shrink-0 flex-col items-end text-sm text-muted-foreground"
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
          <span className="text-xs tabular-nums">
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
      </Link>
    </div>
  )
}

/** Shards toward the event unit's next ascension step, as a bar (V1's "To 4★"). */
function ShardsProgress({ shards }: { shards: HomeLegendaryEventShards }) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  const numbers = useNumberFormat()

  if (shards.kind === "fullyAscended") {
    return (
      <p
        className="flex items-center gap-1.5 text-sm text-muted-foreground"
        data-testid="home-legendary-event-ascended"
      >
        <CircleCheck
          aria-hidden="true"
          className="size-icon shrink-0 text-success-foreground"
        />
        {t("home.legendary.fullyAscended")}
      </p>
    )
  }

  const step = t(`legendaryEvents:outlook.steps.${shards.step}`)
  const percent =
    shards.stepSize > 0
      ? Math.min(100, (shards.shards / shards.stepSize) * 100)
      : 0
  const text = t("home.legendary.shards", {
    shards: numbers.format(shards.shards),
    total: numbers.format(shards.stepSize),
  })
  return (
    <div
      className="flex flex-col gap-1.5"
      data-step={shards.step}
      data-testid="home-legendary-event-shards"
    >
      {/* V1's "To Red 4★": the step as its rarity and star icons, the shards with the shard icon. */}
      <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          {t("home.legendary.to")}
          <CompactProgression
            className="text-sm text-foreground"
            data-testid="home-legendary-event-step"
            value={ASCENSION_STEP_PROGRESSION[shards.step]}
          />
        </span>
        <span className="flex shrink-0 items-center gap-1 tabular-nums">
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">
            {numbers.format(shards.shards)} / {numbers.format(shards.stepSize)}
          </span>
          <EntityIcon
            alt=""
            className="shrink-0"
            size="icon"
            src={legendaryEventResourceIcon("shards")}
          />
        </span>
      </p>
      <Progress
        aria-label={t("home.legendary.shardsLabel", { step })}
        aria-valuetext={text}
        className="h-2.5"
        indicatorClassName={BAR}
        max={100}
        value={percent}
      />
    </div>
  )
}

/** Every lane (V1's layout): a coloured dot and the lane's name, then while a run is live each
 *  objective's icon, "cleared / battles" and a bar; before a run only the
 *  lane's points as a bar with its percentage and fully cleared battles. */
function Lanes({
  lanes,
  compact,
}: {
  lanes: readonly HomeLegendaryEventLane[]
  compact: boolean
}) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  return (
    <ul
      aria-label={t("home.legendary.lanes")}
      className="flex flex-col gap-3"
      data-testid="home-legendary-event-lanes"
    >
      {lanes.map((lane) => (
        <li
          className="flex min-w-0 items-center gap-2"
          data-lane={lane.laneId}
          data-testid="home-legendary-event-lane"
          key={lane.laneId}
        >
          <span className="flex w-16 shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${LANE_DOT[lane.laneId]}`}
            />
            {t(`legendaryEvents:lanes.${lane.laneId}`)}
          </span>
          {compact ? (
            <LanePoints lane={lane} />
          ) : (
            <LaneObjectives lane={lane} />
          )}
        </li>
      ))}
    </ul>
  )
}

/** Before a run: the lane's points earned of its maximum as a bar, with the
 *  percentage and the fully cleared battles. */
function LanePoints({ lane }: { lane: HomeLegendaryEventLane }) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  const numbers = useNumberFormat()
  const percent = useNumberFormat({ style: "percent" })
  const share =
    lane.maxPoints > 0 ? Math.min(1, lane.pointsEarned / lane.maxPoints) : 0
  const label = t("home.legendary.lanePoints", {
    lane: t(`legendaryEvents:lanes.${lane.laneId}`),
    points: numbers.format(lane.pointsEarned),
    max: numbers.format(lane.maxPoints),
  })
  return (
    <span
      className="flex min-w-0 flex-1 items-center gap-3 text-xs text-muted-foreground"
      data-testid="home-legendary-event-lane-points"
    >
      <Progress
        aria-label={label}
        aria-valuetext={percent.format(share)}
        className="h-2 min-w-0 flex-1"
        indicatorClassName={BAR}
        max={100}
        value={share * 100}
      />
      <span className="w-9 shrink-0 text-right tabular-nums">
        {percent.format(share)}
      </span>
      <span className="shrink-0 tabular-nums">
        {t("legendaryEvents:laneSummary.battles", {
          cleared: numbers.format(lane.completeBattles),
          total: numbers.format(lane.battleCount),
        })}
      </span>
    </span>
  )
}

/** One cleared-count indicator per objective. Where the row is narrow (a phone) the count sits
 *  under the icon, so all five still fit beside the lane's name. */
function LaneObjectives({ lane }: { lane: HomeLegendaryEventLane }) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  const objectiveLabel = useObjectiveLabel()
  const numbers = useNumberFormat()
  const total = lane.battleCount
  return (
    <span className="@container min-w-0 flex-1">
      <span
        aria-label={t("legendaryEvents:laneSummary.objectives")}
        className="flex justify-between gap-1.5"
        role="list"
      >
        {lane.objectives.map(({ objective, cleared }) => {
          const { label, icon } = objectiveLabel(objective)
          const text = t("legendaryEvents:laneSummary.objectiveCleared", {
            objective: label,
            cleared: numbers.format(cleared),
            total: numbers.format(total),
          })
          return (
            <Tooltip key={objective.index}>
              <TooltipTrigger asChild>
                <span
                  className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground"
                  data-objective={objective.index}
                  data-testid="home-legendary-event-objective"
                  role="listitem"
                >
                  <span className="flex flex-col items-center gap-0.5 @2xs:flex-row @2xs:gap-1">
                    <ObjectiveIcon icon={icon} />
                    <span className="sr-only">{text}</span>
                    <span aria-hidden="true" className="tabular-nums">
                      {numbers.format(cleared)}/{numbers.format(total)}
                    </span>
                  </span>
                  <Progress
                    aria-hidden="true"
                    className="h-1.5 w-full"
                    indicatorClassName={BAR}
                    max={100}
                    value={
                      total > 0 ? Math.min(100, (cleared / total) * 100) : 0
                    }
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent>{text}</TooltipContent>
            </Tooltip>
          )
        })}
      </span>
    </span>
  )
}
