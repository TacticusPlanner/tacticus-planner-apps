import { useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Coins, TriangleAlert } from "lucide-react"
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
  IconLine,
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
import { GlyphLine, LeftoverCallout, SectionRun } from "./run-forecast-tiles"
import type { OpenTeamsHandler } from "./next-token-card"
import {
  hasNode,
  storedPreference,
  useStoredFlag,
  numberFormat,
} from "@/shared/lib"
import type { StoredPreference } from "@/shared/lib"

const tokensIcon = legendaryEventResourceIcon("tokens")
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
  defaultOpen = false,
  trackExpand = true,
  headlineRun,
  target,
  leftoverThrough,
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
  onOpenTeams: OpenTeamsHandler
  /** Where the open state is remembered; another page keeps its own. */
  openPreference?: StoredPreference
  defaultOpen?: boolean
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
  /** `section`: the event page's Plan tab, a headed section always open, each run's figures as
   *  tiles and, on a phone, one run at a time behind a run switch (feedback Dec 10).
   *  `collapsible`: the plan wizard's collapsible section. */
  variant?: "collapsible" | "section"
}) {
  const { t } = useTranslation("legendaryEvents")
  const { captureEvent } = useAnalyticsActions()
  const [open, setOpen] = useStoredFlag(openPreference, defaultOpen)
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

/** Every run's block side by side (stacked on a phone in the wizard), or, in the Plan tab's
 *  section on a phone, a run switch over the chosen run's block. */
function ForecastRuns({
  runs,
  variant,
  isMobile,
  gapOf,
  goalsOf,
  inputsOf,
}: {
  runs: readonly RunForecast[]
  variant: "collapsible" | "section"
  isMobile: boolean
  gapOf: (run: RunForecast) => MilestoneGap | null
  goalsOf: (run: RunForecast) => GoalsDoneFigures | null
  inputsOf: ((run: RunForecast) => ReactNode) | undefined
}) {
  const { t } = useTranslation("legendaryEvents")
  const focus = focusRun(runs)
  const [picked, setPicked] = useState<number | null>(null)
  const block = (run: RunForecast, highlight: boolean) => (
    <RunBlock
      gap={gapOf(run)}
      goals={goalsOf(run)}
      highlight={highlight}
      inputs={inputsOf?.(run)}
      isMobile={isMobile}
      key={run.run}
      run={run}
      variant={variant}
    />
  )
  if (variant === "section" && isMobile && runs.length > 1) {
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
function GoalsDoneLine({ goals }: { goals: GoalsDoneFigures }) {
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
      icon: (
        <Coins
          aria-hidden="true"
          className="size-icon shrink-0 text-muted-foreground"
        />
      ),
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

/** The run's ending figures at a glance: tokens used, points, chests and shards, each by its game
 *  glyph (the collapsed run on mobile, and the head of every run block). */
function RunSummary({ run }: { run: RunForecast }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const items = [
    ...(run.state === "done"
      ? []
      : [
          {
            key: "tokens",
            icon: tokensIcon,
            value: `${number.format(run.tokensUsed)}/${number.format(run.supply.total)}`,
            label: t("tokenPlan.forecast.summary.tokens"),
            short: t("tokenPlan.forecast.summaryShort.tokens"),
          },
        ]),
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

/** What the run's icon summary (tokens used of the supply, ending points, chests, shards) does not
 *  already say: where the tokens come from and how many go unused, what the run earns, and the
 *  steps it reaches with the next one. */
function RunDetails({ run }: { run: RunForecast }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const pastText = usePastLastStepText()
  const number = numberFormat(i18n.language)
  const { supply } = run
  const tokenParts = [
    supply.ad > 0 || supply.bonusDelivery > 0
      ? supply.bonusDelivery > 0
        ? t("tokenPlan.forecast.splitBonus", {
            free: supply.free,
            ad: supply.ad,
            bonus: supply.bonusDelivery,
          })
        : t("tokenPlan.forecast.split", { free: supply.free, ad: supply.ad })
      : null,
    run.tokensLeftOver > 0
      ? t("tokenPlan.forecast.leftOver", { count: run.tokensLeftOver })
      : null,
  ].filter((part) => part !== null)
  const steps = run.stepsReached
    .map((step) => t(`outlook.steps.${step}`))
    .join(", ")
  const past = pastText(run.pastLastStep)
  const next =
    run.next.step === "fullyAscended"
      ? past
        ? `${t("tokenPlan.forecast.allSteps")} · ${past}`
        : t("tokenPlan.forecast.allSteps")
      : t("tokenPlan.forecast.next", {
          step: t(`outlook.steps.${run.next.step}`),
          shards: number.format(run.shardsMissing),
        })
  return (
    <ul className="flex flex-col gap-0.5 text-sm">
      {tokenParts.length > 0 || supply.adTodayPending ? (
        <IconLine icon={tokensIcon} testId="run-forecast-tokens">
          {tokenParts.join(" · ")}
          {supply.adTodayPending ? (
            <span
              className="block text-xs text-muted-foreground"
              data-testid="run-forecast-ad-today"
            >
              {t("tokenPlan.forecast.adToday")}
            </span>
          ) : null}
        </IconLine>
      ) : null}
      {/* One fact a line, each by its icon, as Run status lists them (LE audit 3, W10). */}
      <IconLine icon={pointsIcon} testId="run-forecast-gain-points">
        {t("tokenPlan.forecast.gainPoints", {
          points: number.format(run.pointsEarned),
        })}
      </IconLine>
      <GlyphLine icon={Coins} testId="run-forecast-gain-currency">
        {t("tokenPlan.forecast.gainCurrency", {
          earned: number.format(run.currencyEarned),
          currency: number.format(run.endingCurrency),
        })}
      </GlyphLine>
      <IconLine icon={chestsIcon} testId="run-forecast-gain-chests">
        {t("tokenPlan.forecast.gainChests", {
          count: run.chestsOpened,
          chests: number.format(run.chestsOpened),
        })}
      </IconLine>
      <IconLine icon={shardsIcon} testId="run-forecast-step">
        {run.stepsReached.length > 0
          ? t("tokenPlan.forecast.reachedThen", { steps, next })
          : next}
      </IconLine>
      {run.ohSoClose ? (
        <GlyphLine icon={TriangleAlert} testId="run-forecast-oh-so-close">
          {t("tokenPlan.forecast.ohSoClose", {
            shards: run.ohSoClose.shards,
            blackstone: number.format(run.ohSoClose.blackstone),
          })}
        </GlyphLine>
      ) : null}
    </ul>
  )
}

function RunBlock({
  run,
  gap,
  goals,
  isMobile,
  inputs,
  variant,
  highlight,
}: {
  run: RunForecast
  /** The run's figures once the plan's goals are done, when they differ. */
  goals: GoalsDoneFigures | null
  /** The run's "Close the gap" pushes (the run in progress only). */
  gap: MilestoneGap | null
  isMobile: boolean
  inputs: ReactNode
  variant: "collapsible" | "section"
  /** The run the Plan tab's section opens on, outlined (desktop). */
  highlight: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const title = (
    <span className="flex items-baseline gap-2">
      <span className="font-semibold">
        {run.supply.unknownRun
          ? t("tokenPlan.forecast.nextRun")
          : t("tokenPlan.forecast.run", { run: run.run })}
      </span>
      {run.supply.unknownRun ? null : variant === "section" ? (
        <Badge
          className={cn(highlight && "bg-primary/15 text-primary")}
          data-testid="run-forecast-state"
          variant="secondary"
        >
          {t(`tokenPlan.forecast.states.${run.state}`)}
        </Badge>
      ) : (
        <span
          className="text-xs text-muted-foreground"
          data-testid="run-forecast-state"
        >
          {t(`tokenPlan.forecast.states.${run.state}`)}
        </span>
      )}
    </span>
  )
  const extras =
    run.state === "done" ? null : (
      <>
        {goals ? <GoalsDoneLine goals={goals} /> : null}
        {gap ? <MilestoneGapSection gap={gap} /> : null}
      </>
    )
  const inputsBlock =
    hasNode(inputs) && run.state !== "done" ? (
      <div
        className="flex min-w-0 flex-col gap-2 border-t pt-2"
        data-testid="run-forecast-inputs"
      >
        {inputs}
      </div>
    ) : null

  if (variant === "section") {
    return (
      <SectionRun
        highlight={highlight}
        isMobile={isMobile}
        run={run}
        title={title}
      >
        {extras}
        {inputsBlock}
      </SectionRun>
    )
  }

  // Finished runs are the "So far" row, so only runs ahead reach here.
  const body = (
    <div className="flex min-w-0 flex-col gap-2">
      <RunDetails run={run} />
      {extras}
    </div>
  )
  if (isMobile) {
    return (
      <li
        className="rounded-lg border p-2"
        data-run={run.run}
        data-testid="run-forecast-run"
      >
        <details open={run.state === "now" || run.state === "next"}>
          <summary className="flex cursor-pointer flex-col gap-1">
            {title}
            <RunSummary run={run} />
          </summary>
          <div className="flex flex-col gap-3 pt-2">
            {body}
            {inputsBlock}
          </div>
        </details>
      </li>
    )
  }
  return (
    <li
      className="flex flex-col gap-2 rounded-lg border p-3"
      data-run={run.run}
      data-testid="run-forecast-run"
    >
      {title}
      <RunSummary run={run} />
      {body}
      {inputsBlock}
    </li>
  )
}

function LeftoverLine({
  tokens,
  laneId,
  onOpenTeams,
}: {
  tokens: number
  laneId: Parameters<OpenTeamsHandler>[0] | null
  onOpenTeams: OpenTeamsHandler
}) {
  const { t } = useTranslation("legendaryEvents")
  const text = t("tokenPlan.forecast.leftover", { count: tokens })
  if (!laneId) {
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
