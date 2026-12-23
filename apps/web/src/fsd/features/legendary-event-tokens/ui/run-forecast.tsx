import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import type {
  AscensionStep,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import {
  CollapsibleSection,
  EntityIcon,
  InfoPopover,
  PageSection,
  SegmentedControl,
} from "@/shared/ui"

import type { MilestoneGap } from "../lib/milestone-push"
import {
  forecastHeadline,
  goalsDoneFigures,
  leftoverThroughRun,
  stepReachedBefore,
} from "../lib/run-forecast"
import type { GoalsDoneFigures, RunForecast } from "../lib/run-forecast"
import { usePastLastStepText } from "../model/use-past-last-step-text"
import type { TokenPlanView } from "../lib/token-plan-view"
import { MilestoneGapSection } from "./milestone-gap"
import { CurrencyIcon, LeftoverCallout, SectionRun } from "./run-forecast-tiles"
import type { OpenTeamsHandler } from "./next-token-card"
import {
  hasNode,
  storedPreference,
  useStoredFlag,
  numberFormat,
} from "@/shared/lib"
import type { StoredPreference } from "@/shared/lib"

const pointsIcon = legendaryEventResourceIcon("points")
const chestsIcon = legendaryEventResourceIcon("chests")
const shardsIcon = legendaryEventResourceIcon("shards")

const OPEN = storedPreference("legendaryEvents", "runForecastOpen")

/**
 * The Plan tab's collapsible Run forecast (spec: Run forecast section): headed by the planned run's
 * outcome (`headlineRun`, else the run in progress or the next one); expanded, one block per run
 * with an icon summary (tokens, points, chests, shards), its supply, use and ending figures and, when the page gives `runInputs`, that run's inputs (missions
 * and packs), then the leftover-tokens line. Hidden on an archived event, signed out, without
 * synced progress or the event's reward ladder.
 */
export function RunForecastSection({
  eventId,
  view,
  goalsView,
  isMobile,
  runInputs,
  onOpenTeams,
  openPreference = OPEN,
  trackExpand = true,
  headlineRun,
  target,
  leftoverThrough,
  currencyIcon,
  variant = "collapsible",
}: {
  eventId: string
  view: TokenPlanView
  /** The forecast with the plan's upgrade goals done, while any is open: each run then also shows
   *  its with-goals figures (LE audit 4, N4). */
  goalsView?: TokenPlanView
  isMobile: boolean
  /** A run's inputs (missions and packs), shown in its block; absent where they can't be edited. */
  runInputs?: (run: RunForecast) => ReactNode
  /** Opens the lane's teams from the leftover-tokens line; absent makes it plain text. */
  onOpenTeams?: OpenTeamsHandler
  /** Where the open state is remembered; another page keeps its own. */
  openPreference?: StoredPreference
  /** Report expanding it to analytics (the event page's sections do). */
  trackExpand?: boolean
  /** The run the header sums up (the wizard's chosen run); defaults to the run in progress or the
   *  next one. */
  headlineRun?: LegendaryEventRun
  /** The wizard's points target: the header then gives one verdict in points, as the plan
   *  summary does (LE audit 4, N5). */
  target?: { step: AscensionStep; points: number }
  /** Count leftover tokens only through this run (the wizard's target run, LE audit 4 N5). */
  leftoverThrough?: LegendaryEventRun
  /** The event's own currency (Oaths…); a generic coin without it. */
  currencyIcon?: string
  /** `section`: the event page's Plan tab, a headed section always open, each run's figures as
   *  tiles and, on a phone, one run at a time behind a run switch (feedback Dec 10).
   *  `collapsible`: the plan wizard's collapsible section, the finished runs in one line. */
  variant?: "collapsible" | "section"
}) {
  const { t } = useTranslation("legendaryEvents")
  const { captureEvent } = useAnalyticsActions()
  const [open, setOpen] = useStoredFlag(openPreference, false)
  if (view.kind === "loading") {
    return (
      <div data-testid="legendary-event-run-forecast-loading">
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    )
  }
  if (view.kind !== "ready" || !view.forecast) return null
  const { runs } = view.forecast
  const leftover = leftoverThroughRun(view.leftover, runs, leftoverThrough)
  const goalRuns =
    goalsView?.kind === "ready" ? goalsView.forecast?.runs : undefined
  // The header names the run being planned, not always the last run (audit W3).
  const headline = forecastHeadline(runs, headlineRun)
  if (!headline) return null

  const toggle = () => {
    if (!open && trackExpand) {
      captureEvent({ type: "legendary_event_run_forecast_expanded", eventId })
    }
    setOpen(!open)
  }

  const blocks = (
    <ForecastRuns
      currencyIcon={currencyIcon}
      gapOf={(run) =>
        view.milestoneGap?.run === run.run ? view.milestoneGap : null
      }
      goalsOf={(run) =>
        run.state === "done" ? null : goalsDoneFigures(run, goalRuns)
      }
      inputsOf={runInputs}
      isMobile={isMobile}
      runs={runs}
      variant={variant}
    />
  )

  if (variant === "section") {
    return (
      <PageSection
        description={
          <span data-testid="run-forecast-header">
            <ForecastHeader last={headline} target={target} />
          </span>
        }
        hint={
          <InfoPopover
            className="shrink-0"
            label={t("tokenPlan.forecast.info.label")}
          >
            <p>{t("tokenPlan.forecast.info.body")}</p>
          </InfoPopover>
        }
        testId="legendary-event-run-forecast"
        title={t("tokenPlan.forecast.title")}
      >
        <Card className="py-3">
          <CardContent className="flex min-w-0 flex-col gap-3 px-3">
            {blocks}
            {leftover ? (
              <LeftoverCallout
                laneId={leftover.laneId}
                onOpenTeams={onOpenTeams}
                tokens={leftover.tokens}
              />
            ) : null}
          </CardContent>
        </Card>
      </PageSection>
    )
  }

  return (
    <CollapsibleSection
      headingId="legendary-event-run-forecast-title"
      onOpenChange={toggle}
      open={open}
      summary={<ForecastHeader last={headline} target={target} />}
      summaryTestId="run-forecast-header"
      testId="legendary-event-run-forecast"
      title={t("tokenPlan.forecast.title")}
      toggleTestId="run-forecast-toggle"
    >
      <div className="flex min-w-0 flex-col gap-3">
        {blocks}
        {leftover ? (
          <LeftoverLine
            laneId={leftover.laneId}
            onOpenTeams={onOpenTeams}
            tokens={leftover.tokens}
          />
        ) : null}
      </div>
    </CollapsibleSection>
  )
}

/** The run the forecast opens on: the run in progress, else the next one, else the last. */
function focusRun(runs: readonly RunForecast[]): RunForecast | undefined {
  return (
    runs.find((run) => run.state === "now") ??
    runs.find((run) => run.state === "next") ??
    runs.at(-1)
  )
}

/** Every run's block side by side, or on a phone a run switch over the chosen run's block. */
function ForecastRuns({
  runs,
  variant,
  isMobile,
  gapOf,
  goalsOf,
  inputsOf,
  currencyIcon,
}: {
  runs: readonly RunForecast[]
  variant: "collapsible" | "section"
  isMobile: boolean
  gapOf: (run: RunForecast) => MilestoneGap | null
  goalsOf: (run: RunForecast) => GoalsDoneFigures | null
  inputsOf: ((run: RunForecast) => ReactNode) | undefined
  currencyIcon: string | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  const focus = focusRun(runs)
  const [picked, setPicked] = useState<number | null>(null)
  const block = (run: RunForecast, highlight: boolean) => (
    <RunBlock
      currencyIcon={currencyIcon}
      gap={gapOf(run)}
      goals={goalsOf(run)}
      highlight={highlight}
      inputs={inputsOf?.(run)}
      isMobile={isMobile}
      key={run.run}
      run={run}
    />
  )
  if (isMobile && runs.length > 1) {
    const shown = runs.find((run) => run.run === picked) ?? focus
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <SegmentedControl
          label={t("tokenPlan.forecast.pickRun")}
          onValueChange={(value) => setPicked(Number(value))}
          options={runs.map((run) => ({
            value: String(run.run),
            label: run.supply.unknownRun
              ? t("tokenPlan.forecast.nextRun")
              : t("tokenPlan.forecast.run", { run: run.run }),
            testId: "run-forecast-pick",
          }))}
          testId="run-forecast-switch"
          value={String(shown?.run ?? "")}
        />
        <ol className="flex min-w-0 flex-col">
          {shown ? block(shown, false) : null}
        </ol>
      </div>
    )
  }
  if (variant === "collapsible") {
    // The figures carry over from run to run, so the last finished run's say it all.
    const last = runs.findLast((run) => run.state === "done")
    const ahead = runs.filter((run) => run.state !== "done")
    return (
      <div className="flex min-w-0 flex-col gap-3">
        {last ? (
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2"
            data-testid="run-forecast-so-far"
          >
            <span className="font-semibold">
              {t("tokenPlan.forecast.soFar")}
            </span>
            <RunSummary run={last} />
          </div>
        ) : null}
        {ahead.length > 0 ? (
          <ol
            className={cn(
              "grid min-w-0 grid-cols-1 gap-3",
              ahead.length === 2 && "md:grid-cols-2",
              ahead.length > 2 && "md:grid-cols-3"
            )}
          >
            {ahead.map((run) => block(run, false))}
          </ol>
        ) : null}
      </div>
    )
  }
  return (
    <ol className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-3">
      {runs.map((run) => block(run, run.run === focus?.run))}
    </ol>
  )
}

/** "By the end of run N: …", or "By the end of the next run: …" when the run is unknown. When run N
 *  plays no token, the header says so: its points are the earlier runs' (row 15, Lysander: "By the
 *  end of run 3: 16,276 points" read as if run 3 added points). */
function ForecastHeader({
  last,
  target,
}: {
  last: RunForecast
  target: { step: AscensionStep; points: number } | undefined
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const pastText = usePastLastStepText()
  const number = numberFormat(i18n.language)
  const unknown = last.supply.unknownRun
  const points = number.format(last.endingPoints)
  const parts: string[] = []
  if (target && !unknown) {
    parts.push(
      t(
        last.endingPoints >= target.points
          ? "tokenPlan.forecast.headerTarget"
          : "tokenPlan.forecast.headerTargetShort",
        {
          run: last.run,
          step: t(`outlook.steps.${target.step}`),
          points: number.format(Math.abs(last.endingPoints - target.points)),
        }
      )
    )
  } else if (last.next.step === "fullyAscended") {
    parts.push(
      unknown
        ? t("tokenPlan.forecast.headerAllStepsUnknown", { points })
        : t("tokenPlan.forecast.headerAllSteps", { run: last.run, points })
    )
    const past = pastText(last.pastLastStep)
    if (past) parts.push(past)
  } else {
    const step = t(`outlook.steps.${last.next.step}`)
    const shards = number.format(last.shardsMissing)
    // Lead with the step the run reaches, then the one after it, so "Blue star 200 shards short"
    // doesn't read as the plan missing its 5 stars target (LE audit 3, W1).
    const reachedStep = stepReachedBefore(last.next.step)
    const reached = reachedStep ? t(`outlook.steps.${reachedStep}`) : null
    const values = { run: last.run, points, step, shards, reached }
    parts.push(
      reached === null
        ? t(
            unknown
              ? "tokenPlan.forecast.headerUnknown"
              : "tokenPlan.forecast.header",
            values
          )
        : t(
            unknown
              ? "tokenPlan.forecast.headerReachedUnknown"
              : "tokenPlan.forecast.headerReached",
            values
          )
    )
  }
  if (!unknown && last.state !== "done" && last.tokensUsed === 0) {
    parts.push(t("tokenPlan.forecast.headerNoTokens", { run: last.run }))
  }
  return parts.join(" · ")
}

/** The run's ending figures once the plan's upgrade goals are done (LE audit 4, N4). */
function GoalsDoneLine({
  goals,
  currencyIcon,
}: {
  goals: GoalsDoneFigures
  currencyIcon: string | undefined
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  // The same icon and amount as the run's summary above, with the names in the hints, not
  // repeated as words (ui-style-guide rule 6; LE audit 4, N4).
  const items: StatItem[] = [
    {
      key: "points",
      icon: (
        <EntityIcon alt="" className="shrink-0" size="icon" src={pointsIcon} />
      ),
      value: number.format(goals.points),
      label: t("tokenPlan.forecast.summary.points"),
    },
    {
      key: "currency",
      icon: <CurrencyIcon src={currencyIcon} />,
      value: number.format(goals.currency),
      label: t("tokenPlan.forecast.summary.currency"),
    },
    {
      key: "chests",
      icon: (
        <EntityIcon alt="" className="shrink-0" size="icon" src={chestsIcon} />
      ),
      value: number.format(goals.chests),
      label: t("tokenPlan.forecast.summary.chests"),
    },
    {
      key: "shards",
      icon: (
        <EntityIcon alt="" className="shrink-0" size="icon" src={shardsIcon} />
      ),
      value: number.format(goals.shards),
      label: t("tokenPlan.forecast.summary.shards"),
    },
  ]
  return (
    <p
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground"
      data-testid="run-forecast-with-goals"
    >
      <span>{t("tokenPlan.forecast.withGoalsLead")}</span>
      <StatChips items={items} />
    </p>
  )
}

interface StatItem {
  key: string
  icon: ReactNode
  value: string
  /** The figure's name: its tooltip and accessible name. */
  label: string
  /** A short visible label after the amount. */
  short?: string
}

/** Icon-and-amount figures, each named in its tooltip. */
function StatChips({ items }: { items: readonly StatItem[] }) {
  return (
    <>
      {items.map((item) => (
        <Tooltip key={item.key}>
          <TooltipTrigger asChild>
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              data-stat={item.key}
            >
              {item.icon}
              <span className="sr-only">{item.label}</span>
              {item.value}
              {item.short === undefined ? null : (
                <span className="text-xs text-muted-foreground">
                  {item.short}
                </span>
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent>{item.label}</TooltipContent>
        </Tooltip>
      ))}
    </>
  )
}

/** A finished run's figures at a glance: points, chests and shards, each by its game glyph (the
 *  wizard's So far row). */
function RunSummary({ run }: { run: RunForecast }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const items = [
    {
      key: "points",
      icon: pointsIcon,
      value: number.format(run.endingPoints),
      label: t("tokenPlan.forecast.summary.points"),
      short: t("tokenPlan.forecast.summaryShort.points"),
    },
    {
      key: "chests",
      icon: chestsIcon,
      value: number.format(run.chestsClaimed),
      label: t("tokenPlan.forecast.summary.chests"),
      short: t("tokenPlan.forecast.summaryShort.chests"),
    },
    {
      key: "shards",
      icon: shardsIcon,
      value: number.format(run.endingShards),
      label: t("tokenPlan.forecast.summary.shards"),
      short: t("tokenPlan.forecast.summaryShort.shards"),
    },
  ]
  return (
    <span
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm tabular-nums"
      data-testid="run-forecast-summary"
    >
      {items.map((item) => (
        <Tooltip key={item.key}>
          <TooltipTrigger asChild>
            <span
              className="inline-flex items-center gap-1"
              data-stat={item.key}
            >
              <EntityIcon
                size="icon"
                alt={item.label}
                className="shrink-0"
                src={item.icon}
              />
              {item.value}
              {/* Labeled, not icons alone (LE audit 4, N5). */}
              <span className="text-xs text-muted-foreground">
                {item.short}
              </span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{item.label}</TooltipContent>
        </Tooltip>
      ))}
    </span>
  )
}

function RunBlock({
  run,
  gap,
  goals,
  isMobile,
  inputs,
  highlight,
  currencyIcon,
}: {
  run: RunForecast
  /** The run's figures once the plan's goals are done, when they differ. */
  goals: GoalsDoneFigures | null
  /** The run's "Close the gap" pushes (the run in progress only). */
  gap: MilestoneGap | null
  isMobile: boolean
  inputs: ReactNode
  /** The run the Plan tab's section opens on, outlined (desktop). */
  highlight: boolean
  currencyIcon: string | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  const title = (
    <span className="flex items-baseline gap-2">
      <span className="font-semibold">
        {run.supply.unknownRun
          ? t("tokenPlan.forecast.nextRun")
          : t("tokenPlan.forecast.run", { run: run.run })}
      </span>
      {run.supply.unknownRun ? null : (
        <Badge
          className={cn(highlight && "bg-primary/15 text-primary")}
          data-testid="run-forecast-state"
          variant="secondary"
        >
          {t(`tokenPlan.forecast.states.${run.state}`)}
        </Badge>
      )}
    </span>
  )
  return (
    <SectionRun
      currencyIcon={currencyIcon}
      highlight={highlight}
      isMobile={isMobile}
      run={run}
      title={title}
    >
      {run.state === "done" ? null : (
        <>
          {goals ? (
            <GoalsDoneLine currencyIcon={currencyIcon} goals={goals} />
          ) : null}
          {gap ? <MilestoneGapSection gap={gap} /> : null}
          {hasNode(inputs) ? (
            <div
              className="flex min-w-0 flex-col gap-2 border-t pt-2"
              data-testid="run-forecast-inputs"
            >
              {inputs}
            </div>
          ) : null}
        </>
      )}
    </SectionRun>
  )
}

function LeftoverLine({
  tokens,
  laneId,
  onOpenTeams,
}: {
  tokens: number
  laneId: Parameters<OpenTeamsHandler>[0] | null
  onOpenTeams: OpenTeamsHandler | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  const text = t("tokenPlan.forecast.leftover", { count: tokens })
  if (!laneId || !onOpenTeams) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="run-forecast-leftover"
      >
        {text}
      </p>
    )
  }
  return (
    <Button
      className="h-auto self-start px-0 text-left whitespace-normal"
      data-lane={laneId}
      data-testid="run-forecast-leftover"
      onClick={() => onOpenTeams(laneId)}
      type="button"
      variant="link"
    >
      {text}
    </Button>
  )
}
