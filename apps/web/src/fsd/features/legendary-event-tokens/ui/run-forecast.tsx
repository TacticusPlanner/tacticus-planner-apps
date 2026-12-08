import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Coins, TriangleAlert } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import type { LegendaryEventRun } from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import { CollapsibleSection, EntityIcon, IconLine } from "@/shared/ui"

import type { MilestoneGap } from "../lib/milestone-push"
import { forecastHeadline, stepReachedBefore } from "../lib/run-forecast"
import type { RunForecast } from "../lib/run-forecast"
import { usePastLastStepText } from "../model/use-past-last-step-text"
import type { TokenPlanView } from "../lib/token-plan-view"
import { MilestoneGapSection } from "./milestone-gap"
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
  isMobile,
  runInputs,
  onOpenTeams,
  openPreference = OPEN,
  defaultOpen = false,
  trackExpand = true,
  headlineRun,
}: {
  eventId: string
  view: TokenPlanView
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
  // The header names the run being planned, not always the last run (audit W3).
  const headline = forecastHeadline(runs, headlineRun)
  if (!headline) return null

  const toggle = () => {
    if (!open && trackExpand) {
      captureEvent({ type: "legendary_event_run_forecast_expanded", eventId })
    }
    setOpen(!open)
  }

  return (
    <CollapsibleSection
      headingId="legendary-event-run-forecast-title"
      onOpenChange={toggle}
      open={open}
      summary={<ForecastHeader last={headline} />}
      summaryTestId="run-forecast-header"
      testId="legendary-event-run-forecast"
      title={t("tokenPlan.forecast.title")}
      toggleTestId="run-forecast-toggle"
    >
      <div className="flex min-w-0 flex-col gap-3">
        <ol className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-3">
          {runs.map((run) => (
            <RunBlock
              gap={
                view.milestoneGap?.run === run.run ? view.milestoneGap : null
              }
              inputs={runInputs?.(run)}
              isMobile={isMobile}
              key={run.run}
              run={run}
            />
          ))}
        </ol>
        {view.leftover ? (
          <LeftoverLine
            laneId={view.leftover.laneId}
            onOpenTeams={onOpenTeams}
            tokens={view.leftover.tokens}
          />
        ) : null}
      </div>
    </CollapsibleSection>
  )
}

/** "By the end of run N: …", or "By the end of the next run: …" when the run is unknown. When run N
 *  plays no token, the header says so: its points are the earlier runs' (row 15, Lysander: "By the
 *  end of run 3: 16,276 points" read as if run 3 added points). */
function ForecastHeader({ last }: { last: RunForecast }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const pastText = usePastLastStepText()
  const number = numberFormat(i18n.language)
  const unknown = last.supply.unknownRun
  const points = number.format(last.endingPoints)
  const parts: string[] = []
  if (last.next.step === "fullyAscended") {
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

/** A line with a lucide glyph where the game has none (currency, steps, the next step). */
function GlyphLine({
  icon: Icon,
  children,
  testId,
}: {
  icon: LucideIcon
  children: ReactNode
  testId?: string
}) {
  return (
    <li className="flex items-center gap-1.5" data-testid={testId}>
      <Icon
        aria-hidden="true"
        className="size-icon shrink-0 text-muted-foreground"
      />
      <span className="min-w-0">{children}</span>
    </li>
  )
}

/** The run's ending figures at a glance: tokens used, points, chests and shards, each by its game
 *  glyph (the collapsed run on mobile, and the head of every run block). */
function RunSummary({ run }: { run: RunForecast }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const items = [
    {
      key: "tokens",
      icon: tokensIcon,
      value: `${number.format(run.tokensUsed)}/${number.format(run.supply.total)}`,
      label: t("tokenPlan.forecast.summary.tokens"),
    },
    {
      key: "points",
      icon: pointsIcon,
      value: number.format(run.endingPoints),
      label: t("tokenPlan.forecast.summary.points"),
    },
    {
      key: "chests",
      icon: chestsIcon,
      value: number.format(run.chestsClaimed),
      label: t("tokenPlan.forecast.summary.chests"),
    },
    {
      key: "shards",
      icon: shardsIcon,
      value: number.format(run.endingShards),
      label: t("tokenPlan.forecast.summary.shards"),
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
  isMobile,
  inputs,
}: {
  run: RunForecast
  /** The run's "Close the gap" pushes (the run in progress only). */
  gap: MilestoneGap | null
  isMobile: boolean
  inputs: ReactNode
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
        <span
          className="text-xs text-muted-foreground"
          data-testid="run-forecast-state"
        >
          {t(`tokenPlan.forecast.states.${run.state}`)}
        </span>
      )}
    </span>
  )
  // A finished run shows its title and the "Done" state word only.
  const body =
    run.state === "done" ? null : (
      <div className="flex min-w-0 flex-col gap-2">
        <RunDetails run={run} />
        {gap ? <MilestoneGapSection gap={gap} /> : null}
      </div>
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

  if (isMobile && run.state === "done") {
    return (
      <li
        className="rounded-lg border p-2"
        data-run={run.run}
        data-testid="run-forecast-run"
      >
        {title}
      </li>
    )
  }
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
            {run.state === "done" ? null : <RunSummary run={run} />}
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
      {run.state === "done" ? null : <RunSummary run={run} />}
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
