import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRight } from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Progress } from "@workspace/ui/components/progress"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import {
  LEGENDARY_EVENT_LANE_IDS,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import { InfoPopover, ObjectiveIcon, SegmentedControl } from "@/shared/ui"
import type {
  LaneProgressView,
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventObjective,
} from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"

import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"
import { laneSummaryFigures } from "../../../model/legendary-event/overview/lane-summary.view-model"
import type {
  LaneSummaryFigures,
  LaneSummaryMode,
} from "../../../model/legendary-event/overview/lane-summary.view-model"
import type { ProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"

/**
 * The Overview lane summary (spec: the Overview tab summarises the event): one activatable row
 * per lane led by the lane's name, its earned points of its maximum and the percentage, the count
 * of fully cleared battles once there is one, a bar and one cleared-count indicator per lane
 * objective. Now / Roster potential previews what the synced roster can still reach (a
 * differently coloured part of each bar and the gain in brackets). Activating a row jumps to
 * that lane's Synced progress grid.
 */
export function LaneSummary({
  event,
  progressGrid,
  potentials,
  onJumpToLane,
}: {
  event: LegendaryEvent
  progressGrid: ProgressGridViewModel
  /** Each lane's roster potential; Roster potential is unavailable while absent or not ready. */
  potentials?: LanePotentialsViewModel
  onJumpToLane: (lane: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const [mode, setMode] = useState<LaneSummaryMode>("now")
  const potentialReady =
    potentials !== undefined &&
    LEGENDARY_EVENT_LANE_IDS.some(
      (laneId) => potentials[laneId].kind === "ready"
    )
  // Falls back to the synced figures while the potential is not ready.
  const shownMode = potentialReady ? mode : "now"
  return (
    <section
      aria-labelledby="legendary-event-lane-summary-title"
      className="flex min-w-0 flex-col gap-3"
      data-testid="legendary-event-lane-summary"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1">
          <h2
            className="text-lg font-semibold"
            id="legendary-event-lane-summary-title"
          >
            {t("laneSummary.title")}
          </h2>
          {/* What the objective badges and the preview mean (LE audit 3, O3). */}
          <InfoPopover className="shrink-0" label={t("laneSummary.info.label")}>
            <p>{t("laneSummary.info.objectives")}</p>
            <p>{t("laneSummary.info.badges")}</p>
            <p>{t("laneSummary.info.potential")}</p>
          </InfoPopover>
        </span>
        <SegmentedControl<LaneSummaryMode>
          label={t("laneSummary.mode.label")}
          onValueChange={setMode}
          options={[
            {
              value: "now",
              label: t("laneSummary.mode.now"),
              testId: "lane-summary-mode-now",
            },
            {
              value: "potential",
              label: t("laneSummary.mode.potential"),
              disabledReason: potentialReady
                ? undefined
                : t("laneSummary.mode.potentialUnavailable"),
              testId: "lane-summary-mode-potential",
            },
          ]}
          testId="lane-summary-mode"
          value={shownMode}
        />
      </div>
      {progressGrid.kind === "loading" ? (
        <div data-testid="lane-summary-loading">
          <span className="sr-only">{t("hub.loading")}</span>
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : (
        <Card className="min-w-0 py-2">
          <CardContent className="flex min-w-0 flex-col divide-y px-2">
            {LEGENDARY_EVENT_LANE_IDS.map((laneId) => (
              <LaneSummaryRow
                key={laneId}
                laneId={laneId}
                mode={shownMode}
                objectives={event[laneId].unitsRestrictions}
                onJumpToLane={onJumpToLane}
                potential={potentials?.[laneId]}
                progress={
                  progressGrid.kind === "ready"
                    ? progressGrid.lanes[laneId]
                    : undefined
                }
              />
            ))}
          </CardContent>
        </Card>
      )}
    </section>
  )
}

function LaneSummaryRow({
  laneId,
  mode,
  objectives,
  progress,
  potential,
  onJumpToLane,
}: {
  laneId: LegendaryEventLaneId
  mode: LaneSummaryMode
  objectives: readonly LegendaryEventObjective[]
  potential: LanePotentialsViewModel[LegendaryEventLaneId] | undefined
  /** `undefined` when the progress read failed. */
  progress: LaneProgressView | undefined
  onJumpToLane: (lane: LegendaryEventLaneId) => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const figuresId = useId()
  const lane = t(`lanes.${laneId}`)
  const figures = progress
    ? laneSummaryFigures(progress, objectives.length, mode, potential)
    : undefined
  return (
    <Pressable
      // The label names the action; the figures beside it (points, battles, objectives) are the
      // button's accessible description, so assistive technology reads them too.
      aria-describedby={figuresId}
      aria-label={t("laneSummary.open", { lane })}
      className="flex min-w-0 items-center gap-3 rounded-md px-2 py-2.5 text-left"
      data-lane={laneId}
      data-mode={mode}
      data-testid="lane-summary-row"
      onClick={() => onJumpToLane(laneId)}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1.5" id={figuresId}>
        {/* The lane's name leads its figures' line rather than holding a column of its own, so
            the bars and objectives get the row's full width on a phone (feedback Dec 9). */}
        <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="font-semibold">{lane}</span>
            {figures && progress ? (
              <>
                <span
                  className="text-sm font-medium tabular-nums"
                  data-testid="lane-summary-points"
                >
                  {t("progress.laneTotal", {
                    earned: number.format(figures.points),
                    max: number.format(figures.maxPoints),
                  })}
                </span>
                {mode === "potential" &&
                figures.points > progress.pointsEarned ? (
                  // What the roster adds, in the potential colour (feedback Dec 9).
                  <span
                    className="text-sm text-(--chart-2) tabular-nums"
                    data-testid="lane-summary-gain"
                  >
                    {t("laneSummary.gain", {
                      gain: number.format(
                        figures.points - progress.pointsEarned
                      ),
                    })}
                  </span>
                ) : null}
                <span
                  className="text-sm text-muted-foreground tabular-nums"
                  data-testid="lane-summary-percent"
                >
                  {t("laneSummary.percent", {
                    percent: number.format(figures.percent),
                  })}
                </span>
              </>
            ) : null}
          </span>
          {progress?.status === "noLane" ? (
            <span
              className="text-sm text-muted-foreground"
              data-testid="lane-summary-battles"
            >
              {t("laneSummary.noLane")}
            </span>
          ) : figures && figures.fullyCleared > 0 ? (
            // Only once a battle is fully cleared: "0 fully cleared" said nothing (feedback Dec 9).
            <span
              className="text-sm whitespace-nowrap text-muted-foreground tabular-nums"
              data-testid="lane-summary-battles"
            >
              {t("laneSummary.fullyCleared", { count: figures.fullyCleared })}
            </span>
          ) : null}
        </span>
        {figures && progress ? (
          <>
            <LaneSummaryBar
              className="w-full"
              earnedPercent={figures.earnedPercent}
              mode={mode}
              shownPercent={
                figures.maxPoints > 0
                  ? Math.min(100, (figures.points / figures.maxPoints) * 100)
                  : 0
              }
              testId="lane-summary-bar"
            />
            <LaneObjectivesLine
              figures={figures}
              mode={mode}
              objectives={objectives}
              total={progress.battles.length}
            />
          </>
        ) : (
          <span
            className="text-sm text-muted-foreground"
            data-testid="lane-summary-unavailable"
          >
            {t("laneSummary.unavailable")}
          </span>
        )}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-icon-sm shrink-0 text-muted-foreground"
      />
    </Pressable>
  )
}

/** A summary bar: the earned part in the lane colour; in Roster potential mode, the part the
 *  roster can still reach in the potential colour behind it. */
function LaneSummaryBar({
  earnedPercent,
  shownPercent,
  mode,
  className,
  heightClassName,
  testId,
}: {
  earnedPercent: number
  shownPercent: number
  mode: LaneSummaryMode
  /** The bar's width. */
  className?: string
  /** The bar's height, when not the default. */
  heightClassName?: string
  testId: string
}) {
  if (mode === "now") {
    return (
      <Progress
        aria-hidden="true"
        className={cn(className, heightClassName)}
        data-testid={testId}
        indicatorClassName="bg-(--event-legendary)"
        max={100}
        value={earnedPercent}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn("relative block", className)}
      data-testid={testId}
    >
      <Progress
        className={heightClassName}
        data-testid={`${testId}-potential`}
        indicatorClassName="bg-(--chart-2)"
        max={100}
        value={shownPercent}
      />
      <Progress
        className={cn("absolute inset-0 bg-transparent", heightClassName)}
        data-testid={`${testId}-earned`}
        indicatorClassName="bg-(--event-legendary)"
        max={100}
        value={earnedPercent}
      />
    </span>
  )
}

/** One cleared-count indicator per lane objective (spec: the Overview lane summary objectives
 *  line): the objective's icon, "cleared / battles" and a bar in the lane accent colour; in Roster
 *  potential mode the count includes the battles within reach. */
function LaneObjectivesLine({
  objectives,
  figures,
  mode,
  total,
}: {
  objectives: readonly LegendaryEventObjective[]
  figures: LaneSummaryFigures
  mode: LaneSummaryMode
  total: number
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  const ordered = objectives.toSorted((a, b) => a.index - b.index)
  const percentOf = (count: number) =>
    total > 0 ? Math.min(100, (count / total) * 100) : 0
  return (
    // One column per objective, its count above its bar, so a lane's five objectives fit one row
    // on a phone (feedback Dec 9, as V1's event card).
    <span
      aria-label={t("laneSummary.objectives")}
      className="grid max-w-2xl grid-cols-5 gap-x-2 gap-y-1"
      data-testid="lane-summary-objectives"
      role="list"
    >
      {ordered.map((objective, index) => {
        const { label, icon } = objectiveLabel(objective)
        const cleared = figures.objectiveCounts[index] ?? 0
        const synced = figures.syncedObjectiveCounts[index] ?? 0
        const text = t(
          mode === "potential"
            ? "laneSummary.objectiveReachable"
            : "laneSummary.objectiveCleared",
          {
            objective: label,
            cleared: number.format(cleared),
            total: number.format(total),
          }
        )
        return (
          <Tooltip key={objective.index}>
            <TooltipTrigger asChild>
              <span
                className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground"
                data-objective={objective.index}
                data-testid="lane-summary-objective"
                role="listitem"
              >
                <span className="flex min-w-0 items-center gap-1">
                  <ObjectiveIcon icon={icon} />
                  <span className="sr-only">{text}</span>
                  <span aria-hidden="true" className="tabular-nums">
                    {number.format(cleared)}/{number.format(total)}
                  </span>
                </span>
                <span className="flex min-w-0 items-center gap-1">
                  <LaneSummaryBar
                    className="min-w-0 flex-1"
                    earnedPercent={percentOf(synced)}
                    heightClassName="h-1"
                    mode={mode}
                    shownPercent={percentOf(cleared)}
                    testId="lane-summary-objective-bar"
                  />
                  {mode === "potential" && cleared > synced ? (
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-(--chart-2) tabular-nums"
                      data-testid="lane-summary-objective-gain"
                    >
                      {t("laneSummary.gain", {
                        gain: number.format(cleared - synced),
                      })}
                    </span>
                  ) : null}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{text}</TooltipContent>
          </Tooltip>
        )
      })}
    </span>
  )
}
