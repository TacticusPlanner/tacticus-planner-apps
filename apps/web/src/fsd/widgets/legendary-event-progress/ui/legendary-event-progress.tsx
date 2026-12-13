import { useTranslation } from "react-i18next"
import { CircleCheck } from "lucide-react"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { Progress } from "@workspace/ui/components/progress"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import {
  ASCENSION_STEP_PROGRESSION,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { useNumberFormat } from "@/shared/lib"
import { CompactProgression, EntityIcon, ObjectiveIcon } from "@/shared/ui"

import type {
  LegendaryEventLaneSummary,
  LegendaryEventShardsSummary,
} from "../model/legendary-event-progress-summary"

/** Every progress bar's colour: the Legendary Event accent, as on the event page. */
const BAR = "bg-(--event-legendary)"

/** Each lane's colour (V1's track colours), for its dot. */
const LANE_DOT: Record<LegendaryEventLaneId, string> = {
  alpha: "bg-(--lane-alpha)",
  beta: "bg-(--lane-beta)",
  gamma: "bg-(--lane-gamma)",
}

/** Shards toward the event unit's next ascension step, as a bar (V1's "To 4★"): the step as its
 *  rarity and star icons, the shards with the Legendary Event shard icon. */
export function LegendaryEventShardsProgress({
  shards,
}: {
  shards: LegendaryEventShardsSummary
}) {
  const { t } = useTranslation("legendaryEvents")
  const numbers = useNumberFormat()

  if (shards.kind === "fullyAscended") {
    return (
      <p
        className="flex items-center gap-1.5 text-sm text-muted-foreground"
        data-testid="legendary-event-ascended"
      >
        <CircleCheck
          aria-hidden="true"
          className="size-icon shrink-0 text-success-foreground"
        />
        {t("progressSummary.fullyAscended")}
      </p>
    )
  }

  const step = t(`outlook.steps.${shards.step}`)
  const percent =
    shards.stepSize > 0
      ? Math.min(100, (shards.shards / shards.stepSize) * 100)
      : 0
  const text = t("progressSummary.shards", {
    shards: numbers.format(shards.shards),
    total: numbers.format(shards.stepSize),
  })
  return (
    <div
      className="flex flex-col gap-1.5"
      data-step={shards.step}
      data-testid="legendary-event-shards"
    >
      <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          {t("progressSummary.to")}
          <CompactProgression
            className="text-sm text-foreground"
            data-testid="legendary-event-step"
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
        aria-label={t("progressSummary.shardsLabel", { step })}
        aria-valuetext={text}
        className="h-2.5"
        indicatorClassName={BAR}
        max={100}
        value={percent}
      />
    </div>
  )
}

/** Every lane (V1's layout): a coloured dot and the lane's name, then either the lane's points as
 *  a bar with its percentage and fully cleared battles (`compact`), or each objective's icon,
 *  "cleared / battles" and a bar. */
export function LegendaryEventLanes({
  lanes,
  compact,
  className,
}: {
  lanes: readonly LegendaryEventLaneSummary[]
  compact: boolean
  className?: string
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <ul
      aria-label={t("progressSummary.lanes")}
      className={cn("flex flex-col gap-3", className)}
      data-testid="legendary-event-lanes"
    >
      {lanes.map((lane) => (
        <li
          className="flex min-w-0 items-center gap-2"
          data-lane={lane.laneId}
          data-testid="legendary-event-lane"
          key={lane.laneId}
        >
          <span className="flex w-16 shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${LANE_DOT[lane.laneId]}`}
            />
            {t(`lanes.${lane.laneId}`)}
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

/** Each lane's lane colour, for its compact bar. */
const LANE_BAR: Record<LegendaryEventLaneId, string> = {
  alpha: "bg-(--lane-alpha)",
  beta: "bg-(--lane-beta)",
  gamma: "bg-(--lane-gamma)",
}

/** The three lanes side by side (the phone Home's compact card): each lane's name, the share of
 *  its points earned, and a thin bar in the lane's colour. */
export function LegendaryEventLaneColumns({
  lanes,
  className,
}: {
  lanes: readonly LegendaryEventLaneSummary[]
  className?: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const numbers = useNumberFormat()
  const percent = useNumberFormat({ style: "percent" })
  return (
    <ul
      aria-label={t("progressSummary.lanes")}
      className={cn("grid grid-cols-3 gap-3", className)}
      data-testid="legendary-event-lane-columns"
    >
      {lanes.map((lane) => {
        const share =
          lane.maxPoints > 0
            ? Math.min(1, lane.pointsEarned / lane.maxPoints)
            : 0
        return (
          <li
            className="flex min-w-0 flex-col gap-1"
            data-lane={lane.laneId}
            key={lane.laneId}
          >
            <span className="flex items-center justify-between gap-1 text-xs">
              <span className="truncate text-muted-foreground">
                {t(`lanes.${lane.laneId}`)}
              </span>
              <span className="font-medium tabular-nums">
                {percent.format(share)}
              </span>
            </span>
            <Progress
              aria-label={t("progressSummary.lanePoints", {
                lane: t(`lanes.${lane.laneId}`),
                points: numbers.format(lane.pointsEarned),
                max: numbers.format(lane.maxPoints),
              })}
              aria-valuetext={percent.format(share)}
              className="h-1.5"
              indicatorClassName={LANE_BAR[lane.laneId]}
              max={100}
              value={share * 100}
            />
          </li>
        )
      })}
    </ul>
  )
}

/** The lane's points earned of its maximum as a bar, with the percentage and the fully cleared
 *  battles. */
function LanePoints({ lane }: { lane: LegendaryEventLaneSummary }) {
  const { t } = useTranslation("legendaryEvents")
  const numbers = useNumberFormat()
  const percent = useNumberFormat({ style: "percent" })
  const share =
    lane.maxPoints > 0 ? Math.min(1, lane.pointsEarned / lane.maxPoints) : 0
  const label = t("progressSummary.lanePoints", {
    lane: t(`lanes.${lane.laneId}`),
    points: numbers.format(lane.pointsEarned),
    max: numbers.format(lane.maxPoints),
  })
  return (
    <span
      className="flex min-w-0 flex-1 items-center gap-3 text-xs text-muted-foreground"
      data-testid="legendary-event-lane-points"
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
        {t("laneSummary.battles", {
          cleared: numbers.format(lane.completeBattles),
          total: numbers.format(lane.battleCount),
        })}
      </span>
    </span>
  )
}

/** One cleared-count indicator per objective. Where the row is narrow (a phone) the count sits
 *  under the icon, so all five still fit beside the lane's name. */
function LaneObjectives({ lane }: { lane: LegendaryEventLaneSummary }) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const numbers = useNumberFormat()
  const total = lane.battleCount
  return (
    <span className="@container min-w-0 flex-1">
      <span
        aria-label={t("laneSummary.objectives")}
        className="flex justify-between gap-1.5"
        role="list"
      >
        {lane.objectives.map(({ objective, cleared }) => {
          const { label, icon } = objectiveLabel(objective)
          const text = t("laneSummary.objectiveCleared", {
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
                  data-testid="legendary-event-objective"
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
