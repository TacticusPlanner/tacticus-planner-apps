import {
  clearChance,
  eventMissions,
  runInputValues,
  teamClearEstimate,
} from "@/entities/legendary-event"
import type {
  LegendaryEventLaneId,
  LegendaryEventRun,
} from "@/entities/legendary-event"

import { ceilingOf, draftTokenView, stepTargets } from "./plan-ceiling"
import type { StepTarget } from "./plan-ceiling"
import type { PlanEvaluation } from "./plan-evaluator"
import { planLaneConfig } from "./plan-inputs"
import type { PlanEconomy, PlanInputs } from "./plan-inputs"
import type { DraftTeam } from "./plan-teams"

/** One way to finish a target that is only a little short (spec: ways to finish a close target).
 *  `points` is how much shorter the gap gets. */
export type PlanCloser =
  /** Regular missions the Assumptions leave out, through the horizon run. */
  | { kind: "missions"; count: number; points: number }
  /** Spare tokens tried on battles past the teams' estimates, weighed by their rough chance. */
  | { kind: "tokens"; count: number; points: number }
  /** One team clearing one battle more than its estimate. */
  | {
      kind: "battle"
      laneId: LegendaryEventLaneId
      battle: number
      points: number
    }

interface ClosersInput {
  inputs: PlanInputs
  economy: PlanEconomy
  horizon: LegendaryEventRun
  /** The upgrades' teams and rosters. */
  evaluation: Pick<PlanEvaluation, "teams" | "rosters" | "ceiling">
}

/** The points at the horizon run's end when one team plays `delta` battles more (or fewer) there. */
function ceilingWith(
  { inputs, economy, horizon, evaluation }: ClosersInput,
  team: DraftTeam,
  delta: number
): number {
  const teams = evaluation.teams.map((entry) =>
    entry === team
      ? {
          ...entry,
          depthByRun: {
            ...entry.depthByRun,
            [horizon]: (entry.depthByRun[horizon] ?? 0) + delta,
          },
        }
      : entry
  )
  return ceilingOf(draftTokenView(inputs, teams, economy), horizon) ?? 0
}

/** The most points one lost battle can cost by the end of the horizon run: a margin below it is
 *  tight (spec: tight margins). */
export function lostBattleCost(input: ClosersInput): number {
  const { evaluation, horizon } = input
  const ceiling = evaluation.ceiling ?? 0
  return Math.max(
    0,
    ...evaluation.teams
      .filter((team) => (team.depthByRun[horizon] ?? 0) > 0)
      .map((team) => ceiling - ceilingWith(input, team, -1))
  )
}

/** The lanes whose next battle is suggested: the best two. */
const MAX_BATTLE_LANES = 2

/** One battle past a team's estimate on the horizon run: what it adds, and its rough chance. */
interface NextBattle {
  laneId: LegendaryEventLaneId
  battle: number
  points: number
  chance: number
}

/** The next battle of every team, best first by points; one per battle of a lane, the one that adds
 *  the most. */
function nextBattles(input: ClosersInput): NextBattle[] {
  const { inputs, evaluation, horizon } = input
  const roster = evaluation.rosters.get(horizon) ?? new Map()
  const battles = evaluation.teams.flatMap((team): NextBattle[] => {
    const planLane = inputs.lanes.find((lane) => lane.laneId === team.laneId)
    const powers = planLane?.battlePowers ?? []
    const config = planLane ? planLaneConfig(planLane, inputs) : inputs.config
    const depth = team.depthByRun[horizon] ?? 0
    const power = powers[depth]
    if (power === undefined) return []
    const points = ceilingWith(input, team, 1) - (evaluation.ceiling ?? 0)
    if (points <= 0) return []
    const estimate = teamClearEstimate(
      team.memberUnitIds,
      powers,
      roster,
      config
    )
    return [
      {
        laneId: team.laneId,
        battle: depth + 1,
        points,
        chance: estimate ? (clearChance(estimate, power, config) ?? 0) : 0,
      },
    ]
  })
  const seen = new Set<string>()
  return battles
    .toSorted((a, b) => b.points - a.points)
    .filter(({ laneId, battle }) => {
      const key = `${laneId}:${battle}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

/** Every regular mission planned in the runs still to start; the live run's missions are in the sync,
 *  and premium ones cost money, so they are never suggested. */
function allMissions(
  { inputs, economy }: ClosersInput,
  runs: readonly LegendaryEventRun[]
): { economy: PlanEconomy; count: number } {
  let count = 0
  const live =
    inputs.resolution.kind === "known" ? inputs.resolution.currentRun : null
  const planned = new Map(economy.runs.map((entry) => [entry.run, entry]))
  const regularMissions = eventMissions(inputs.event, "regular").length
  for (const run of runs) {
    const values = runInputValues(economy.runs, run)
    const missing = regularMissions - values.regularMissions
    if (missing <= 0 || run === live) continue
    count += missing
    planned.set(run, {
      updatedAt: "",
      ...values,
      run,
      regularMissions,
    })
  }
  return {
    economy: { ...economy, runs: [...planned.values()] },
    count,
  }
}

/** The ways to finish `target` from `evaluation`'s ceiling, most points first. */
export function planClosers(
  input: ClosersInput & {
    target: Extract<StepTarget, { kind: "points" }>
    /** The plan runs through the horizon. */
    horizonRuns: readonly LegendaryEventRun[]
  }
): PlanCloser[] {
  const { inputs, economy, horizon, evaluation, target, horizonRuns } = input
  const ceiling = evaluation.ceiling ?? 0
  const closers: PlanCloser[] = []

  const missions = allMissions(input, horizonRuns)
  if (missions.count > 0) {
    const easier = stepTargets(inputs, missions.economy, horizon).find(
      (entry) => entry.step === target.step
    )
    if (easier?.kind === "points") {
      const reached =
        ceilingOf(
          draftTokenView(inputs, evaluation.teams, missions.economy),
          horizon
        ) ?? 0
      const points = target.points - ceiling - (easier.points - reached)
      if (points > 0) {
        closers.push({ kind: "missions", count: missions.count, points })
      }
    }
  }

  const battles = nextBattles(input)
  const view = draftTokenView(inputs, evaluation.teams, economy)
  const spare =
    view.kind === "ready"
      ? (view.forecast?.runs.find((entry) => entry.run === horizon)
          ?.tokensLeftOver ?? 0)
      : 0
  const tried = battles
    .toSorted((a, b) => b.points * b.chance - a.points * a.chance)
    .slice(0, spare)
  const expected = Math.round(
    tried.reduce((sum, { points, chance }) => sum + points * chance, 0)
  )
  if (expected > 0) {
    closers.push({ kind: "tokens", count: tried.length, points: expected })
  }
  const lanes = new Set<LegendaryEventLaneId>()
  for (const best of battles) {
    if (lanes.size === MAX_BATTLE_LANES) break
    if (lanes.has(best.laneId)) continue
    lanes.add(best.laneId)
    closers.push({
      kind: "battle",
      laneId: best.laneId,
      battle: best.battle,
      points: best.points,
    })
  }
  return closers.toSorted((a, b) => b.points - a.points)
}
