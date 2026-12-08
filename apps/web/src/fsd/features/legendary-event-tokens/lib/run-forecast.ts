import {
  ASCENSION_STEPS,
  BUNDLE_CURRENCY,
  EMPTY_RUN_INPUT_VALUES,
  MAX_CLOSE_SHARDS,
  MISSION_CURRENCY,
  PREMIUM_BONUS_CURRENCY,
  lastAscensionThreshold,
  nextAscensionStep,
  runInputValues,
  syncedChestsClaimed,
} from "@/entities/legendary-event"
import type {
  AscensionGoal,
  AscensionStep,
  LegendaryEvent,
  LegendaryEventProgress,
  LegendaryEventRewards,
  LegendaryEventRun,
  LegendaryEventRunInputs,
} from "@/entities/legendary-event"

import type { PlannedToken } from "./token-plan"
import { splitPlanByRun } from "./token-runs"
import type { RunSupply, RunSupplyState } from "./token-supply"
import { required } from "@/shared/lib"

// Ported from V1 `LeRoundOutcomeForecastService.computeLeRoundForecasts` and the per-token
// milestone markers of `TokenEstimationService.getTokenDisplays` (design D6), reading the event's
// own ladder and Stage 3's input semantics (design D3 f, g).

/** The event's served "Oh So Close" pricing: base plus a per-shard price, for Unlock and later steps. */
const UNKNOWN_RUN_INPUT_VALUES = {
  ...EMPTY_RUN_INPUT_VALUES,
  regularMissions: 0,
}

export type OhSoCloseOffer = LegendaryEvent["ohSoCloseOffer"]

export interface ForecastInput {
  rewards: LegendaryEventRewards
  ohSoCloseOffer: OhSoCloseOffer
  /** The account's synced entry; `undefined` starts from zero. */
  progress:
    | Pick<
        LegendaryEventProgress,
        | "currentPoints"
        | "currentCurrency"
        | "currentClaimedChestIndex"
        | "currentShards"
        | "extraCurrencyPerPayout"
      >
    | undefined
  supply: readonly RunSupply[]
  /** The event unit's next step (`unitNextAscensionStep`), shared with the reward projection so
   *  both count the shards from the same step. */
  fromStep: AscensionStep | "fullyAscended"
  tokens: readonly Pick<PlannedToken, "points" | "slot">[]
  runs: readonly LegendaryEventRunInputs[] | undefined
  showPaidOptions: boolean
}

export interface OhSoCloseHint {
  shards: number
  blackstone: number
}

export interface RunForecast {
  run: LegendaryEventRun
  state: RunSupplyState
  supply: RunSupply
  tokensUsed: number
  tokensLeftOver: number
  pointsEarned: number
  endingPoints: number
  /** Points payouts (with the run's bonus) plus, for later runs, missions and the bundle. */
  currencyEarned: number
  missionCurrency: number
  bundleCurrency: number
  endingCurrency: number
  chestsOpened: number
  chestsClaimed: number
  endingShards: number
  stepsReached: AscensionStep[]
  next: AscensionGoal
  /** Shards still missing for `next` (0 when every step is reached). */
  shardsMissing: number
  /** Once every step is reached by the run's end: the chests the forecast opens after the last
   *  step was reached (from the first run) and the shards held above the last step's threshold.
   *  `null` while a step is still missing. */
  pastLastStep: { chests: number; shards: number } | null
  ohSoClose: OhSoCloseHint | null
}

/** What a planned token crosses: points milestones paid and ascension steps reached. */
export interface TokenMarker {
  milestones: { milestone: number; payout: number }[]
  steps: AscensionStep[]
}

export interface Forecast {
  runs: RunForecast[]
  /** One per planned token, in plan order; tokens beyond the supply carry none. */
  markers: TokenMarker[]
}

/** The blackstone price of closing a gap of `shards` with Oh So Close, or null when not offered. */
export function ohSoCloseHint(
  goal: AscensionGoal,
  shards: number,
  offer: OhSoCloseOffer
): OhSoCloseHint | null {
  if (goal.step === "fullyAscended") return null
  const missing = goal.threshold - shards
  if (missing <= 0 || missing > MAX_CLOSE_SHARDS) return null
  const price = goal.step === "unlock" ? offer.unlock : offer.ascension
  return {
    shards: missing,
    blackstone: price.base + price.multiplier * missing,
  }
}

const stepIndex = (goal: AscensionGoal, steps: readonly AscensionStep[]) =>
  goal.step === "fullyAscended" ? steps.length : steps.indexOf(goal.step)

/**
 * Spends the plan's tokens run by run and carries points, currency, chests and shards (spec:
 * run-by-run forecast from the token plan). Done runs carry the synced base unchanged.
 */
export function forecastRuns({
  rewards,
  ohSoCloseOffer,
  progress,
  supply,
  fromStep,
  tokens,
  runs,
  showPaidOptions,
}: ForecastInput): Forecast {
  const chests = rewards.chestsMilestones.toSorted(
    (a, b) => a.chestLevel - b.chestLevel
  )
  const milestones = rewards.pointsMilestones.toSorted(
    (a, b) => a.cumulativePoints - b.cumulativePoints
  )
  const stepOrder = ASCENSION_STEPS

  let points = progress?.currentPoints ?? 0
  let currency = progress?.currentCurrency ?? 0
  let claimed = syncedChestsClaimed(progress, rewards.shardsPerChest, fromStep)
  let shards = progress?.currentShards ?? 0
  const lastThreshold = lastAscensionThreshold(rewards.progression, fromStep)
  let chestsPastLastStep = 0
  let tokenIndex = 0
  const markers: TokenMarker[] = tokens.map(() => ({
    milestones: [],
    steps: [],
  }))

  /** Opens every chest the currency covers; returns the steps newly reached. */
  const openChests = (): { opened: number; steps: AscensionStep[] } => {
    const before = nextAscensionStep(shards, rewards.progression, fromStep)
    let opened = 0
    for (;;) {
      const chest = chests[claimed]
      if (!chest || chest.engramCost > currency) break
      currency -= chest.engramCost
      if (shards >= lastThreshold) chestsPastLastStep += 1
      claimed += 1
      shards += rewards.shardsPerChest
      opened += 1
    }
    return { opened, steps: stepsBetween(before) }
  }

  const stepsBetween = (before: AscensionGoal): AscensionStep[] => {
    const after = nextAscensionStep(shards, rewards.progression, fromStep)
    return stepOrder.slice(
      stepIndex(before, stepOrder),
      stepIndex(after, stepOrder)
    )
  }

  const tokensByRun = new Map(
    splitPlanByRun(
      tokens.length,
      supply,
      tokens.some((token) => token.slot !== undefined)
        ? tokens.map((token) => token.slot)
        : undefined
    ).sections.map((section) => [section.run, section.count])
  )

  const results = supply.map((runSupply): RunForecast => {
    const startPoints = points
    const startCurrency = currency
    const startClaimed = claimed
    const startShards = shards
    const startGoal = nextAscensionStep(shards, rewards.progression, fromStep)
    let missionCurrency = 0
    let bundleCurrency = 0
    let used = 0

    if (runSupply.state !== "done") {
      // An unknown run's one Next block reads no stored inputs and assumes no missions (spec: the
      // unknown state).
      const values = runSupply.unknownRun
        ? UNKNOWN_RUN_INPUT_VALUES
        : runInputValues(runs, runSupply.run)
      const premium = showPaidOptions ? values.premiumMissions : 0
      const isNow = runSupply.state === "now"
      const syncedBonus = progress?.extraCurrencyPerPayout ?? 0
      const bonus =
        isNow && syncedBonus > 0
          ? syncedBonus
          : premium > 0
            ? PREMIUM_BONUS_CURRENCY
            : 0

      // Later runs' missions, bundle and Oh So Close shards; the current run's are in sync.
      if (!isNow) {
        const premiumBonus = premium > 0 ? PREMIUM_BONUS_CURRENCY : 0
        missionCurrency =
          (values.regularMissions + premium) * (MISSION_CURRENCY + premiumBonus)
        bundleCurrency =
          showPaidOptions && values.bundlePurchased
            ? BUNDLE_CURRENCY + premiumBonus
            : 0
        currency += missionCurrency + bundleCurrency
        shards += showPaidOptions ? values.closeShards : 0
      }
      // Synced currency can already cover a chest the game has not opened yet.
      openChests()

      used = tokensByRun.get(runSupply.run) ?? 0
      for (let index = tokenIndex; index < tokenIndex + used; index++) {
        const before = points
        const marker = required(markers[index], `token ${index}'s marker`)
        points += required(tokens[index], `token ${index}`).points
        const crossed = milestones.filter(
          (entry) =>
            entry.cumulativePoints > before && entry.cumulativePoints <= points
        )
        if (crossed.length === 0) continue
        for (const entry of crossed) {
          currency += entry.engramPayout + bonus
          marker.milestones.push({
            milestone: entry.milestone,
            payout: entry.engramPayout + bonus,
          })
        }
        marker.steps.push(...openChests().steps)
      }
      tokenIndex += used
    }

    const next = nextAscensionStep(shards, rewards.progression, fromStep)
    return {
      run: runSupply.run,
      state: runSupply.state,
      supply: runSupply,
      tokensUsed: used,
      tokensLeftOver: runSupply.state === "done" ? 0 : runSupply.total - used,
      pointsEarned: points - startPoints,
      endingPoints: points,
      currencyEarned:
        currency -
        startCurrency +
        chestCostBetween(chests, startClaimed, claimed),
      missionCurrency,
      bundleCurrency,
      endingCurrency: currency,
      chestsOpened: claimed - startClaimed,
      chestsClaimed: claimed,
      endingShards: shards,
      stepsReached:
        shards === startShards
          ? []
          : stepOrder.slice(
              stepIndex(startGoal, stepOrder),
              stepIndex(next, stepOrder)
            ),
      next,
      shardsMissing:
        next.step === "fullyAscended" ? 0 : next.threshold - shards,
      pastLastStep:
        next.step === "fullyAscended"
          ? { chests: chestsPastLastStep, shards: shards - lastThreshold }
          : null,
      ohSoClose:
        runSupply.state === "done"
          ? null
          : ohSoCloseHint(next, shards, ohSoCloseOffer),
    }
  })

  return { runs: results, markers }
}

function chestCostBetween(
  chests: readonly { engramCost: number }[],
  fromClaimed: number,
  toClaimed: number
): number {
  return chests
    .slice(fromClaimed, toClaimed)
    .reduce((sum, chest) => sum + chest.engramCost, 0)
}

/** The run the Run forecast header names (audit W3): the chosen run (the wizard's horizon), else
 *  the run in progress or the next one, else the last. */
export function forecastHeadline(
  runs: readonly RunForecast[],
  chosenRun: number | null | undefined
): RunForecast | undefined {
  return (
    runs.find((run) => run.run === chosenRun) ??
    runs.find((run) => run.state === "now" || run.state === "next") ??
    runs.at(-1)
  )
}

/** The last ascension step reached before `next` (the forecast headline's "5 stars reached");
 *  undefined when nothing is reached yet or every step is. */
export function stepReachedBefore(
  next: AscensionStep | "fullyAscended"
): AscensionStep | undefined {
  if (next === "fullyAscended") return undefined
  return ASCENSION_STEPS[ASCENSION_STEPS.indexOf(next) - 1]
}

/** A run's ending figures once the plan's upgrade goals are done (LE audit 4, N4). */
export interface GoalsDoneFigures {
  points: number
  currency: number
  chests: number
  shards: number
}

/**
 * The same run in the with-goals forecast, when any of its ending figures differs from the synced
 * one (LE audit 4, N4): the Plan tab then shows both, as Run status does for points, so its
 * currency, chests and shards no longer differ from the wizard's with no note. Null otherwise.
 */
export function goalsDoneFigures(
  run: Pick<
    RunForecast,
    "run" | "endingPoints" | "endingCurrency" | "chestsClaimed" | "endingShards"
  >,
  goals: readonly RunForecast[] | undefined
): GoalsDoneFigures | null {
  const match = goals?.find((entry) => entry.run === run.run)
  if (!match) return null
  const figures = {
    points: match.endingPoints,
    currency: match.endingCurrency,
    chests: match.chestsClaimed,
    shards: match.endingShards,
  }
  return figures.points === run.endingPoints &&
    figures.currency === run.endingCurrency &&
    figures.chests === run.chestsClaimed &&
    figures.shards === run.endingShards
    ? null
    : figures
}

/**
 * The leftover-tokens line through `through` only (the wizard's target run, LE audit 4 N5): run 3's
 * unplayed tokens don't count against a run-2 plan. Without `through` the view's own leftover.
 */
export function leftoverThroughRun<L extends { tokens: number }>(
  leftover: L | null,
  runs: readonly Pick<RunForecast, "run" | "tokensLeftOver">[],
  through: LegendaryEventRun | undefined
): L | null {
  if (!leftover || through === undefined) return leftover
  const tokens = runs
    .filter((run) => run.run <= through)
    .reduce((sum, run) => sum + run.tokensLeftOver, 0)
  return tokens > 0 ? { ...leftover, tokens } : null
}
