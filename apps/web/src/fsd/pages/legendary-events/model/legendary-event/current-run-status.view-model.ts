import type {
  AscensionStep,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { currentRunOutlook } from "@/features/legendary-event-tokens"
import type {
  RunForecast,
  TokenPlanView,
  TokenShortfall,
} from "@/features/legendary-event-tokens"

import type { RunStatusViewModel } from "./legendary-event-page.view-model"

type Synced = Extract<RunStatusViewModel, { kind: "synced" }>

/** One resource on the run tab's Run status: now, and at the end of the run when forecast. */
export interface RunStatusRow {
  key: "points" | "currency" | "chests" | "shards"
  now: number
  /** Null without a forecast. */
  end: number | null
  /** What the run adds (currency counts what it earns, before chests spend it); null without a
   *  forecast or when it adds nothing. */
  gain: number | null
}

/** Tokens short of a step this run, and what the supply leaves out that covers them. */
export type RunStatusTokensShort = Pick<TokenShortfall, "tokens" | "coveredBy">

/** The ad and bonus delivery tokens a step reached this run counts on: the step's token comes
 *  after the run's free tokens. */
export interface RunStatusCountsOn {
  ad: number
  bonusDelivery: boolean
}

/** The character step line: reached this run (at a token), or still short by the run's end. */
export type RunStatusGoal =
  | {
      kind: "thisRun"
      step: AscensionStep
      token: number
      /** Null when the run's free tokens reach the step. */
      countsOn: RunStatusCountsOn | null
      /** The step after it at the run's end; null once every step is reached. */
      then: {
        step: AscensionStep
        /** The shards the step takes on its own, so the line names its cost (REQ-307). */
        stepShards: number
        shardsShort: number
        tokensShort: RunStatusTokensShort | null
      } | null
      /** What the run adds past the last step once every step is reached. */
      past: RunForecast["pastLastStep"]
    }
  | {
      kind: "later"
      step: AscensionStep
      /** The shards the step takes on its own, so the line names its cost (REQ-307). */
      stepShards: number
      shardsShort: number
      /** The extra tokens this run that reach it; null when the plan runs out first. */
      tokensShort: RunStatusTokensShort | null
      /** The planned token that reaches it in a later run; null when none does. */
      at: { token: number; run: LegendaryEventRun } | null
    }
  | { kind: "allSteps"; past: RunForecast["pastLastStep"] }

/**
 * The run tab's Run status (spec: Run status on the run tab): every fact once. The synced values
 * and the forecast for the end of the run share one table; the plan's next character step is one
 * line. Without a forecast the table has only the Now column and there is no step line.
 */
export interface CurrentRunStatusModel {
  run: number | null
  tokens: Synced["tokens"]
  /** The run's token supply (in hand plus those still to come); null without a forecast. */
  tokensLeft: number | null
  /** Of `tokensLeft`, the ad tokens and bonus delivery tokens (0 without a forecast). */
  fromAds: number
  bonusDelivery: number
  /** Run tokens the plan has nothing to play with. */
  unused: number
  adTodayPending: boolean
  /** The run the End column is for; `unknown` for the one Next block of an unknown run. */
  endRun: { run: LegendaryEventRun; unknown: boolean } | null
  rows: RunStatusRow[]
  milestone: Synced["milestone"]
  goal: RunStatusGoal | null
  ohSoClose: { shards: number; blackstone: number } | null
}

export function buildCurrentRunStatusModel(
  runStatus: Synced,
  view: TokenPlanView
): CurrentRunStatusModel {
  const outlook = currentRunOutlook(view)
  const run = outlook?.run ?? null
  const row = (
    key: RunStatusRow["key"],
    now: number,
    end: number | undefined,
    gain: number | undefined
  ): RunStatusRow => ({
    key,
    now,
    end: end ?? null,
    gain: gain === undefined || gain <= 0 ? null : gain,
  })
  return {
    run: runStatus.run,
    tokens: runStatus.tokens,
    tokensLeft: run?.supply.total ?? null,
    fromAds: run?.supply.ad ?? 0,
    bonusDelivery: run?.supply.bonusDelivery ?? 0,
    unused: run && run.tokensUsed > 0 ? run.tokensLeftOver : 0,
    adTodayPending: run?.supply.adTodayPending ?? false,
    endRun: run ? { run: run.run, unknown: run.supply.unknownRun } : null,
    rows: [
      row("points", runStatus.points, run?.endingPoints, run?.pointsEarned),
      row(
        "currency",
        runStatus.currency,
        run?.endingCurrency,
        run?.currencyEarned
      ),
      row(
        "chests",
        runStatus.chestsClaimed,
        run?.chestsClaimed,
        run?.chestsOpened
      ),
      row(
        "shards",
        runStatus.shards,
        run?.endingShards,
        run ? run.endingShards - runStatus.shards : undefined
      ),
    ],
    milestone: runStatus.milestone,
    goal: outlook
      ? goalOf(outlook, view.kind === "ready" ? view.tokenShortfall : null)
      : null,
    ohSoClose: run?.ohSoClose ?? null,
  }
}

function goalOf(
  outlook: NonNullable<ReturnType<typeof currentRunOutlook>>,
  shortfall: TokenShortfall | null
): RunStatusGoal {
  const { run, nextStep } = outlook
  const tokensShort =
    shortfall && shortfall.run === run.run && shortfall.step === run.next.step
      ? { tokens: shortfall.tokens, coveredBy: shortfall.coveredBy }
      : null
  const then =
    run.next.step === "fullyAscended"
      ? null
      : {
          step: run.next.step,
          stepShards: run.next.stepSize,
          shardsShort: run.shardsMissing,
          tokensShort,
        }
  if (nextStep && nextStep.run === run.run) {
    return {
      kind: "thisRun",
      step: nextStep.step,
      token: nextStep.token,
      countsOn: countsOn(nextStep.tokenInRun, run.supply),
      then,
      past: run.pastLastStep,
    }
  }
  if (!then) return { kind: "allSteps", past: run.pastLastStep }
  return {
    kind: "later",
    step: then.step,
    stepShards: then.stepShards,
    shardsShort: then.shardsShort,
    tokensShort,
    at:
      nextStep && nextStep.step === then.step
        ? { token: nextStep.token, run: nextStep.run }
        : null,
  }
}

/** The ad and bonus delivery tokens the run's `tokenInRun`th token counts on: the supply plays its
 *  free tokens first, then the ad tokens, then bonus delivery. Those a what-if's ticks took count
 *  too: the player still has to watch or buy them. */
function countsOn(
  tokenInRun: number,
  supply: RunForecast["supply"]
): RunStatusCountsOn | null {
  const beyondFree = tokenInRun - supply.free
  if (beyondFree <= 0) return null
  const ad = Math.min(beyondFree, supply.ad)
  const { overspend } = supply
  return {
    ad: ad + (overspend?.ad ?? 0),
    bonusDelivery:
      (beyondFree > ad && supply.bonusDelivery > 0) ||
      (overspend?.bonusDelivery ?? 0) > 0,
  }
}

/** The plan's open upgrade goals, which the forecast does not count until they are done. */
export interface PlanGoalsNote {
  count: number
  projectName: string
  href: string
}

/** The first linked project with open goals (Active or Paused: a completed goal is already in the
 *  synced roster the forecast counts), for the Run status note (LE audit 2, W1); null while the
 *  projects load or none has an open goal. */
export function planGoalsNote(
  projects: readonly {
    project: { projectId: string; name: string }
    openGoals: number | null
  }[]
): PlanGoalsNote | null {
  const entry = projects.find((item) => (item.openGoals ?? 0) > 0)
  if (entry === undefined || entry.openGoals === null) return null
  return {
    count: entry.openGoals,
    projectName: entry.project.name,
    href: `/plan/goals?project=${entry.project.projectId}`,
  }
}

/** Run status's second end-of-run figure of one row: the value once the event units' goals are
 *  done (LE audit 3 W3 for points; every goal-dependent row since LE audit 4 N4), or null when it
 *  adds nothing (no figure, or the same as the synced one). */
export function goalsDoneEnd(
  synced: CurrentRunStatusModel,
  goals: CurrentRunStatusModel,
  key: RunStatusRow["key"] = "points"
): number | null {
  const end = (model: CurrentRunStatusModel) =>
    model.rows.find((row) => row.key === key)?.end ?? null
  const withGoals = end(goals)
  return withGoals !== null && withGoals !== end(synced) ? withGoals : null
}
