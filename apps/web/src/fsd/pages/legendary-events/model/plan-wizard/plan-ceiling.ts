import {
  ASCENSION_STEPS,
  projectRewards,
  unitNextAscensionStep,
} from "@/entities/legendary-event"
import type {
  AscensionStep,
  LegendaryEventPlan,
  LegendaryEventRun,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { buildTokenPlanView } from "@/features/legendary-event-tokens"
import type {
  TokenPlanMissionsSource,
  TokenPlanView,
} from "@/features/legendary-event-tokens"

import type { PlanEconomy, PlanInputs } from "./plan-inputs"
import type { DraftTeam } from "./plan-teams"

/** The draft as a plan the token plan and forecast read: every team with a depth per plan run. */
function draftPlan(
  inputs: Pick<PlanInputs, "plan">,
  teams: readonly DraftTeam[],
  economy: PlanEconomy
): LegendaryEventPlan {
  const order = new Map<string, number>()
  return {
    ...inputs.plan,
    showPaidOptions: economy.showPaidOptions,
    runs: [...economy.runs],
    teams: teams.map((team): LegendaryEventTeam => {
      const sortOrder = order.get(team.laneId) ?? 0
      order.set(team.laneId, sortOrder + 1)
      return {
        id: team.key,
        laneId: team.laneId,
        name: team.name,
        sortOrder,
        memberUnitIds: team.memberUnitIds,
        reserveUnitId: team.reserveUnitId,
        objectiveIndexes: team.objectiveIndexes,
        runDepths: Object.entries(team.depthByRun).map(([run, depth]) => ({
          run: Number(run) as LegendaryEventRun,
          expectedBattleClears: depth,
          expectedBattleClearsSource: "estimate",
          recordedAt: "",
        })),
      }
    }),
  }
}

/** What the token plan on Review reads over the ceiling's: the names its teams show and the
 *  missions source, for its Safe first and Missions orders. */
export interface ShownTokenView {
  teamName: (team: LegendaryEventTeam) => string
  missions: TokenPlanMissionsSource | undefined
}

/** The token plan, supply and forecast of the draft, each token at its run's depth; with `shown`,
 *  also its other orders (left out of the upgrade search, which builds this view for every
 *  candidate). */
export function draftTokenView(
  inputs: PlanInputs,
  teams: readonly DraftTeam[],
  economy: PlanEconomy,
  shown?: ShownTokenView
): TokenPlanView {
  return buildTokenPlanView({
    event: inputs.event,
    lifecycle: inputs.lifecycle,
    nowMs: inputs.nowMs,
    progress: inputs.progress,
    progressObservedAtMs: inputs.progressObservedAtMs,
    plan: {
      enabled: true,
      status: "success",
      data: draftPlan(inputs, teams, economy),
    },
    resolution: inputs.resolution,
    eventUnit: inputs.eventUnit,
    // Every draft team carries a depth per run, so no live estimate is read.
    estimates: { kind: "hidden" },
    teamName: shown?.teamName,
    missions: shown?.missions,
    perRunDepths: true,
    sureDepthsByRun: shown
      ? new Map(teams.map((team) => [team.key, team.sureDepthByRun ?? {}]))
      : undefined,
  })
}

/** The ceiling (spec: ceiling and verdict per step): the forecast ending points of the horizon
 *  run, or of the last run without one. */
export function ceilingOf(
  view: TokenPlanView,
  horizon?: LegendaryEventRun
): number | null {
  if (view.kind !== "ready" || !view.forecast) return null
  const { runs } = view.forecast
  const atHorizon =
    horizon === undefined
      ? undefined
      : (runs.findLast((entry) => entry.run <= horizon) ?? runs[0])
  return (atHorizon ?? runs.at(-1))?.endingPoints ?? null
}

/** A step's points target: the points to end the horizon run on, or not reachable by then. */
export type StepTarget =
  | { step: AscensionStep; kind: "points"; points: number }
  | { step: AscensionStep; kind: "unreachable" }

/**
 * The points target of every step after the unit's synced progression (spec: points target for a
 * chosen ascension step) by the end of the horizon run, through the projection with that step in
 * place of the next one and only the runs through the horizon. A step the held shards already
 * cover is not offered; enough currency now targets the current points.
 */
export function stepTargets(
  inputs: Pick<PlanInputs, "event" | "progress" | "resolution" | "eventUnit">,
  economy: PlanEconomy,
  horizon?: LegendaryEventRun
): StepTarget[] {
  const rewards = inputs.event.rewards as
    PlanInputs["event"]["rewards"] | undefined
  if (!rewards) return []
  const from = unitNextAscensionStep(inputs.eventUnit)
  if (from === "fullyAscended") return []
  return ASCENSION_STEPS.slice(ASCENSION_STEPS.indexOf(from)).flatMap(
    (step): StepTarget[] => {
      const projection = projectRewards({
        rewards,
        progress: inputs.progress,
        resolution: inputs.resolution,
        unit: inputs.eventUnit,
        runs: economy.runs,
        showPaidOptions: economy.showPaidOptions,
        targetStep: step,
        ...(horizon === undefined ? {} : { throughRun: horizon }),
      })
      if (projection.goal.step === "fullyAscended") return []
      const points = projection.points
      if (!points || points.state === "beyondPointsLadder") {
        return [{ step, kind: "unreachable" }]
      }
      return [
        {
          step,
          kind: "points",
          points:
            points.state === "affordableNow" ||
            points.state === "coveredByLaterRuns"
              ? projection.base.points
              : points.cumulativePoints,
        },
      ]
    }
  )
}

/** The next step up with a points target of its own, for a target the roster already reaches: its
 *  upgrades go toward that one (spec: use the time left). Null while the target needs upgrades
 *  itself, and at the top step. */
export function stepBeyond(
  targets: readonly StepTarget[],
  chosen: StepTarget | undefined,
  syncedCeiling: number
): Extract<StepTarget, { kind: "points" }> | null {
  if (chosen?.kind !== "points" || chosen.points > syncedCeiling) return null
  return (
    targets
      .filter((target) => target.kind === "points")
      .find((target) => target.points > syncedCeiling) ?? null
  )
}

/** The most points any reachable step needs; null when no step has a points target. */
export function highestTargetPoints(
  targets: readonly StepTarget[]
): number | null {
  const points = targets.flatMap((target) =>
    target.kind === "points" ? [target.points] : []
  )
  return points.length === 0 ? null : Math.max(...points)
}

export type StepVerdict =
  | { kind: "reachableNow"; spare: number }
  | { kind: "needsUpgrades"; short: number }
  /** Out of reach by little enough to finish by hand. */
  | { kind: "close"; short: number }
  | { kind: "tooAmbitious"; short: number | null }

/** A target is close when every recommended upgrade leaves it at most this share of its points short
 *  (365 of 18,250: a battle or three). */
const CLOSE_SHARE = 0.02

/** A step's verdict from the synced and the fully upgraded ceilings. */
export function stepVerdict(
  target: StepTarget,
  syncedCeiling: number,
  upgradedCeiling: number
): StepVerdict {
  if (target.kind === "unreachable") {
    return { kind: "tooAmbitious", short: null }
  }
  if (target.points <= syncedCeiling) {
    return { kind: "reachableNow", spare: syncedCeiling - target.points }
  }
  const short = target.points - syncedCeiling
  if (target.points <= upgradedCeiling) return { kind: "needsUpgrades", short }
  return target.points - upgradedCeiling <= target.points * CLOSE_SHARE
    ? { kind: "close", short }
    : { kind: "tooAmbitious", short }
}

/** The highest step the plan reaches with its upgrades (a Close one still needs more), or null. */
export function bestStepWithinReach(
  verdicts: readonly { step: AscensionStep; verdict: StepVerdict }[]
): AscensionStep | null {
  return (
    verdicts.findLast(
      ({ verdict }) =>
        verdict.kind === "reachableNow" || verdict.kind === "needsUpgrades"
    )?.step ?? null
  )
}

/**
 * The highest step `points` reaches among the step targets (in step order), or null below the
 * first: what the plan reaches with today's roster beside what it reaches once the upgrades are
 * done (LE audit 4, N2).
 */
export function stepAt(
  targets: readonly StepTarget[],
  points: number
): AscensionStep | null {
  return (
    targets.findLast(
      (target) => target.kind === "points" && target.points <= points
    )?.step ?? null
  )
}
