import { useTranslation } from "react-i18next"
import { CircleCheck } from "lucide-react"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { Progress } from "@workspace/ui/components/progress"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { useObjectiveLabel } from "@/entities/legendary-event"
import {
  dateTimeFormat,
  formatEventCountdown,
  useDateLocale,
  useNumberFormat,
} from "@/shared/lib"
import {
  CountdownChip,
  EntityIcon,
  IconLine,
  LiveBadge,
  ObjectiveIcon,
} from "@/shared/ui"

import type {
  HomeLegendaryEventLane,
  HomeLegendaryEventShards,
  HomeLegendaryEventSynced,
  HomeLegendaryEventViewModel,
} from "../../model/legendary-event/home-legendary-event.view-model"
import { useHomeLegendaryEvent } from "../../model/legendary-event/use-home-legendary-event"
import { HomeEventTile } from "../events/home-event-tile"
import { LegendaryEventPlanButton } from "../events/legendary-event-plan-button"
import { LegendaryEventWidgetSkeleton } from "./legendary-event-widget-skeleton"

/** The Legendary Event card's body: reads the events, the synced progress and roster, and shows
 *  the event with its synced summary. Its own chunk (lazy from the card), so the lane and reward
 *  maths don't join Home's startup bundle. */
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
      <HomeEventTile
        action={<LegendaryEventPlanButton eventId={state.eventId} />}
        data-testid="home-legendary-event-tile"
        details={<EventTiming nowMs={nowMs} state={state} />}
        row={state.row}
      />
      <SyncedSummary live={state.live} nowMs={nowMs} synced={state.synced} />
    </div>
  )
}

/** The tile's second line: Live, the run, and when it ends (live) or starts (next). */
function EventTiming({
  state,
  nowMs,
}: {
  state: Extract<HomeLegendaryEventViewModel, { kind: "event" }>
  nowMs: number
}) {
  const { t, i18n } = useTranslation("common")
  const dateLocale = useDateLocale()
  const target = state.live ? state.endMs : state.startMs
  const countdown = (narrow: boolean) =>
    formatEventCountdown(target, nowMs, i18n.language, {
      withHours: true,
      narrow,
    })
  return (
    <>
      {state.live ? (
        <LiveBadge
          data-testid="home-legendary-event-live"
          label={t("nav.live")}
        />
      ) : null}
      {state.run === null ? null : (
        <span data-testid="home-legendary-event-run">
          {t("home.events.run", { run: state.run })}
        </span>
      )}
      {state.live ? null : (
        <span
          className="whitespace-nowrap"
          data-testid="home-legendary-event-start"
        >
          {dateTimeFormat(dateLocale, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }).format(state.startMs)}
        </span>
      )}
      <CountdownChip
        srText={t(state.live ? "home.events.endsIn" : "home.events.startsIn", {
          when: countdown(false),
        })}
        text={countdown(true)}
      />
    </>
  )
}

/** What the last sync says about the event: tokens and points, shards toward the next star, and
 *  the live run's lanes. */
function SyncedSummary({
  synced,
  live,
  nowMs,
}: {
  synced: HomeLegendaryEventSynced
  live: boolean
  nowMs: number
}) {
  const { t, i18n } = useTranslation(["common", "legendaryEvents"])
  const numbers = useNumberFormat()

  if (synced.kind === "unavailable") {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="home-legendary-event-synced-unavailable"
      >
        {t("home.legendary.syncedUnavailable")}
      </p>
    )
  }
  if (synced.kind === "none") {
    // Before a run there is nothing to sync yet; the plan action is the next step.
    return live ? (
      <p
        className="text-sm text-muted-foreground"
        data-testid="home-legendary-event-no-entry"
      >
        {t("home.legendary.noEntry")}
      </p>
    ) : null
  }

  const { tokens } = synced
  const tokensText = tokens
    ? t("legendaryEvents:tokens", { current: tokens.current, max: tokens.max })
    : undefined

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="home-legendary-event-synced"
    >
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {tokens && tokensText ? (
          <IconLine
            icon={legendaryEventResourceIcon("tokens")}
            testId="home-legendary-event-tokens"
          >
            {tokens.nextMs === null
              ? tokensText
              : tokens.nextMs <= nowMs
                ? t("legendaryEvents:runStatus.tokensDue", {
                    tokens: tokensText,
                  })
                : t("legendaryEvents:runStatus.tokensNext", {
                    tokens: tokensText,
                    when: formatEventCountdown(
                      tokens.nextMs,
                      nowMs,
                      i18n.language
                    ),
                  })}
          </IconLine>
        ) : null}
        <IconLine
          icon={legendaryEventResourceIcon("points")}
          testId="home-legendary-event-points"
        >
          {t("legendaryEvents:points", {
            points: numbers.format(synced.points),
          })}
        </IconLine>
      </ul>
      {synced.shards ? <ShardsProgress shards={synced.shards} /> : null}
      {synced.lanes ? <Lanes lanes={synced.lanes} /> : null}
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
        className="flex items-center gap-1.5 text-sm"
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
      <p className="flex items-center justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-1.5">
          <EntityIcon
            alt=""
            className="shrink-0"
            size="icon"
            src={legendaryEventResourceIcon("shards")}
          />
          <span className="truncate">
            {t("home.legendary.toStep", { step })}
          </span>
        </span>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {text}
        </span>
      </p>
      <Progress
        aria-label={t("home.legendary.shardsLabel", { step })}
        aria-valuetext={text}
        indicatorClassName="bg-(--event-legendary)"
        max={100}
        value={percent}
      />
    </div>
  )
}

/** The live run's lanes: name, each objective's cleared battles, and fully cleared battles. */
function Lanes({ lanes }: { lanes: readonly HomeLegendaryEventLane[] }) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  const numbers = useNumberFormat()
  return (
    <ul
      aria-label={t("home.legendary.lanes")}
      className="@container flex flex-col divide-y"
      data-testid="home-legendary-event-lanes"
    >
      {lanes.map((lane) => (
        <li
          className="flex min-w-0 flex-col gap-1.5 py-2 first:pt-0 last:pb-0 @sm:flex-row @sm:items-center @sm:gap-3"
          data-lane={lane.laneId}
          data-testid="home-legendary-event-lane"
          key={lane.laneId}
        >
          {/* The lane and its fully cleared battles, then one column per objective (V1's layout).
              Where the card is narrow (a phone) the lane's name sits above its objectives, so its
              five objectives still fit one line. */}
          <span className="flex shrink-0 items-baseline gap-2 @sm:w-20 @sm:flex-col @sm:items-start @sm:gap-0">
            <span className="text-sm font-medium">
              {t(`legendaryEvents:lanes.${lane.laneId}`)}
            </span>
            <span
              className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
              data-testid="home-legendary-event-lane-battles"
            >
              {t("legendaryEvents:laneSummary.battles", {
                cleared: numbers.format(lane.completeBattles),
                total: numbers.format(lane.battleCount),
              })}
            </span>
          </span>
          <LaneObjectives lane={lane} />
        </li>
      ))}
    </ul>
  )
}

/** One cleared-count indicator per objective: its icon, "cleared / battles" and a bar, as in the
 *  event page's lane summary. */
function LaneObjectives({ lane }: { lane: HomeLegendaryEventLane }) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  const objectiveLabel = useObjectiveLabel()
  const numbers = useNumberFormat()
  const total = lane.battleCount
  return (
    <span
      aria-label={t("legendaryEvents:laneSummary.objectives")}
      className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-2 gap-y-1"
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
                className="flex flex-col gap-1 text-xs text-muted-foreground"
                data-objective={objective.index}
                data-testid="home-legendary-event-objective"
                role="listitem"
              >
                <span className="flex items-center gap-1">
                  <ObjectiveIcon icon={icon} />
                  <span className="sr-only">{text}</span>
                  <span aria-hidden="true" className="tabular-nums">
                    {numbers.format(cleared)}/{numbers.format(total)}
                  </span>
                </span>
                <Progress
                  aria-hidden="true"
                  className="h-1 w-full"
                  indicatorClassName="bg-(--event-legendary)"
                  max={100}
                  value={total > 0 ? Math.min(100, (cleared / total) * 100) : 0}
                />
              </span>
            </TooltipTrigger>
            <TooltipContent>{text}</TooltipContent>
          </Tooltip>
        )
      })}
    </span>
  )
}
