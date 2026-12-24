import {
  derivedTeamCoverage,
  isCompleteTeam,
  suggestLaneTeams,
  teamClearEstimate,
  teamDepthForRun,
} from "@/entities/legendary-event"
import type {
  LegendaryEventLaneId,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  LegendaryEventTeam,
  TeamSuggestion,
} from "@/entities/legendary-event"

import { planLaneConfig } from "./plan-inputs"
import type { PlanInputs, PlanLane } from "./plan-inputs"
import { compareCodeUnits } from "@/shared/lib"

/** Teams per lane the plan generates up to (design D5). */
export const MAX_PLAN_TEAMS_PER_LANE = 6

type RunRosters = ReadonlyMap<
  LegendaryEventRun,
  ReadonlyMap<string, LegendaryEventRosterUnit>
>

/** One team of the wizard's draft: a stored team kept (or edited) or a generated one. */
export interface DraftTeam {
  /** Stable within the draft: the stored id, else the lane and the sorted members. */
  key: string
  laneId: LegendaryEventLaneId
  /** The stored team this draft keeps or edits; null for a new team. */
  storedId: string | null
  /** The stored name; empty for a new team (named by its objectives on creation). */
  name: string
  memberUnitIds: string[]
  reserveUnitId: string | null
  objectiveIndexes: number[]
  /** The depth each plan run reaches (the estimate on that run's roster, or a deeper stored one). */
  depthByRun: Partial<Record<LegendaryEventRun, number>>
  /** The battles each plan run clears for sure (Safe first order): the estimate's, or a kept team's
   *  stored depth when deeper; null where the depth itself was set by hand or stored, which counts
   *  as safe throughout. */
  sureDepthByRun?: Partial<Record<LegendaryEventRun, number | null>>
  /** The depth the user set in the wizard's team editor: every plan run uses it instead of the
   *  estimate, and Create saves it as the manual depth of each plan run. */
  depthOverride?: number | null
  /** The members, reserve or name differ from the stored team. */
  edited: boolean
  /** The stored team as it was when this draft was made from it (`storedTeamBase`). */
  base?: string
}

/** The member set of a team, order-free (equal teams share it). */
export const memberKey = (memberUnitIds: readonly string[]) =>
  memberUnitIds.toSorted(compareCodeUnits).join("|")

const generatedTeamKey = (
  laneId: LegendaryEventLaneId,
  memberUnitIds: readonly string[]
) => `${laneId}:${memberKey(memberUnitIds)}`

/** What the player set on a stored team. An edit kept from an earlier visit applies only while it is
 *  unchanged: the team may have been changed on the event page since. */
const storedTeamBase = (team: LegendaryEventTeam) =>
  JSON.stringify([
    team.name,
    memberKey(team.memberUnitIds),
    team.reserveUnitId,
    team.objectiveIndexes.toSorted((a, b) => a - b),
    team.runDepths
      .filter((entry) => entry.expectedBattleClearsSource === "manual")
      .map((entry) => [entry.run, entry.expectedBattleClears])
      .toSorted(([a], [b]) => Number(a) - Number(b)),
  ])

/** The stored complete teams of a lane as drafts, coverage narrowed to what members derive. */
export function storedDrafts(
  inputs: Pick<PlanInputs, "units">,
  planLane: Pick<PlanLane, "laneId" | "lane">,
  teams: readonly LegendaryEventTeam[]
): DraftTeam[] {
  return teams
    .filter((team) => team.laneId === planLane.laneId)
    .filter(isCompleteTeam)
    .toSorted((a, b) => a.sortOrder - b.sortOrder)
    .map((team) => {
      const derived = new Set(
        derivedTeamCoverage(team.memberUnitIds, planLane.lane, inputs.units)
      )
      return {
        key: team.id,
        laneId: team.laneId,
        storedId: team.id,
        name: team.name,
        memberUnitIds: [...team.memberUnitIds],
        reserveUnitId: team.reserveUnitId,
        objectiveIndexes: team.objectiveIndexes.filter((index) =>
          derived.has(index)
        ),
        depthByRun: Object.fromEntries(
          team.runDepths.map((entry) => [entry.run, entry.expectedBattleClears])
        ),
        edited: false,
        base: storedTeamBase(team),
      }
    })
}

interface RunDepth {
  depth: number
  /** The battles that clear for sure; null when the depth isn't the estimate's. */
  sureDepth: number | null
}

/** A team's depth on one run: the depth the user set in the wizard, else its estimate on that run's
 *  roster, or the stored depth of an unedited stored team when that is deeper (the planned upgrades
 *  can only help a kept team). */
function depthOn(
  team: DraftTeam,
  run: LegendaryEventRun,
  stored: ReadonlyMap<string, LegendaryEventTeam>,
  planLane: PlanLane,
  roster: ReadonlyMap<string, LegendaryEventRosterUnit>,
  inputs: Pick<PlanInputs, "config">
): RunDepth {
  if (team.depthOverride != null)
    return { depth: team.depthOverride, sureDepth: null }
  const storedTeam =
    team.storedId && !team.edited ? stored.get(team.storedId) : undefined
  const storedDepth = storedTeam
    ? (teamDepthForRun(storedTeam, run)?.expectedBattleClears ?? 0)
    : 0
  const estimate =
    planLane.battlePowers.length === 0
      ? null
      : teamClearEstimate(
          team.memberUnitIds,
          planLane.battlePowers,
          roster,
          planLaneConfig(planLane, inputs)
        )
  return estimate && estimate.depth > storedDepth
    ? {
        depth: estimate.depth,
        // The battles the player recorded stay safe when an upgrade deepens the team.
        sureDepth: Math.max(estimate.sureDepth, storedDepth),
      }
    : { depth: storedDepth, sureDepth: null }
}

/**
 * The depth a draft team reaches on the synced roster when the ticked upgrades deepen it (row 15),
 * else null. The wizard's per-run depth counts the upgrades ready before each run, while the event
 * board and the Teams tab read the synced roster, so the Teams step names the synced depth
 * (Lysander: "Gamma · No Bolter" 14 of 18 with Snotflogga's Diamond III, 13 now, which the board shows
 * as battle 14 out of reach). Read on the first plan run the upgrades deepen it; null as well when
 * the user set the team's depth.
 */
export function syncedDepthBelowPlan(
  team: DraftTeam,
  runs: readonly LegendaryEventRun[],
  planLane: PlanLane,
  inputs: Pick<PlanInputs, "config" | "plan" | "roster">
): number | null {
  if (team.depthOverride != null) return null
  const stored = new Map(inputs.plan.teams.map((entry) => [entry.id, entry]))
  const roster = new Map(
    inputs.roster.map((unit) => [unit.unitId as string, unit])
  )
  for (const run of runs) {
    const synced = depthOn(team, run, stored, planLane, roster, inputs).depth
    if (synced < (team.depthByRun[run] ?? 0)) return synced
  }
  return null
}

/**
 * The team re-estimated on the synced roster for every plan run, as the event page reads it once
 * the plan is stored (LE audit 4, N1): the depth the user set, else the estimate on today's roster
 * (or a kept team's deeper stored depth).
 */
export function onSyncedRoster(
  team: DraftTeam,
  runs: readonly LegendaryEventRun[],
  planLane: PlanLane,
  inputs: Pick<PlanInputs, "config" | "plan" | "roster">
): DraftTeam {
  const stored = new Map(inputs.plan.teams.map((entry) => [entry.id, entry]))
  const roster = new Map(
    inputs.roster.map((unit) => [unit.unitId as string, unit])
  )
  return {
    ...team,
    depthByRun: Object.fromEntries(
      runs.map((run) => [
        run,
        depthOn(team, run, stored, planLane, roster, inputs).depth,
      ])
    ),
  }
}

export interface LaneGenerationInput {
  inputs: Pick<PlanInputs, "units" | "config" | "nameOf" | "plan">
  planLane: PlanLane
  /** The lane's teams to keep, in order (the user's teams unless replaced). */
  start: readonly DraftTeam[]
  rosters: RunRosters
  /** The plan runs, in order. */
  runs: readonly LegendaryEventRun[]
  /** Draft keys the user removed: never proposed again. */
  excluded?: ReadonlySet<string>
  cap?: number
}

function bestSuggestion(
  input: LaneGenerationInput,
  teams: readonly DraftTeam[],
  run: LegendaryEventRun,
  roster: ReadonlyMap<string, LegendaryEventRosterUnit>
): TeamSuggestion | undefined {
  const { planLane, inputs } = input
  const suggestions = suggestLaneTeams({
    lane: planLane.lane,
    units: inputs.units,
    model: planLane.model,
    progress: planLane.progress,
    existingTeams: teams.map((team) => ({
      memberUnitIds: team.memberUnitIds,
      coveredObjectiveIndexes: team.objectiveIndexes,
      depth: team.depthByRun[run] ?? 0,
    })),
    battlePowers: planLane.battlePowers,
    roster,
    config: planLaneConfig(planLane, inputs),
    onlyUnlocked: true,
    preferGoals: false,
    goalUnitIds: new Set(),
    nameOf: (unit) => inputs.nameOf(unit.id),
  })
  const present = new Set(teams.map((team) => memberKey(team.memberUnitIds)))
  // Only points count here: token-only and wide-coverage proposals would grow the lane to `cap`.
  return suggestions.find(
    (suggestion) =>
      suggestion.gainPoints > 0 &&
      !present.has(memberKey(suggestion.memberUnitIds)) &&
      !input.excluded?.has(
        generatedTeamKey(planLane.laneId, suggestion.memberUnitIds)
      )
  )
}

/**
 * A lane's team set across the plan runs (spec: teams are generated per lane for each run's
 * roster): for each run in order, the kept and earlier generated teams are re-estimated on that
 * run's roster, then the suggestion adding the most reachable points is added until none gains or
 * the lane holds `cap` teams. Every team's depth per run is its estimate on that run's roster (or a
 * kept, unedited team's stored depth when deeper), unless the user set the team's depth in the
 * wizard, which every run then uses.
 */
export function generateLaneTeams(input: LaneGenerationInput): DraftTeam[] {
  const { planLane, rosters, runs } = input
  const cap = input.cap ?? MAX_PLAN_TEAMS_PER_LANE
  const stored = new Map(input.inputs.plan.teams.map((team) => [team.id, team]))
  const teams: DraftTeam[] = input.start.map((team) => ({
    ...team,
    depthByRun: {},
    sureDepthByRun: {},
  }))
  const estimateAll = (
    run: LegendaryEventRun,
    roster: ReadonlyMap<string, LegendaryEventRosterUnit>
  ) => {
    for (const team of teams) {
      const { depth, sureDepth } = depthOn(
        team,
        run,
        stored,
        planLane,
        roster,
        input.inputs
      )
      team.depthByRun[run] = depth
      team.sureDepthByRun = { ...team.sureDepthByRun, [run]: sureDepth }
    }
  }
  for (const run of runs) {
    const roster = rosters.get(run)
    if (!roster) continue
    estimateAll(run, roster)
    if (planLane.battlePowers.length === 0) continue
    while (teams.length < cap) {
      const suggestion = bestSuggestion(input, teams, run, roster)
      if (!suggestion) break
      teams.push({
        key: generatedTeamKey(planLane.laneId, suggestion.memberUnitIds),
        laneId: planLane.laneId,
        storedId: null,
        name: "",
        memberUnitIds: suggestion.memberUnitIds,
        reserveUnitId: suggestion.reserveUnitId,
        objectiveIndexes: suggestion.coveredObjectiveIndexes,
        depthByRun: { [run]: suggestion.depth },
        edited: false,
      })
    }
  }
  // Teams added on a later run get their earlier runs' depths too.
  for (const run of runs) {
    const roster = rosters.get(run)
    if (roster) estimateAll(run, roster)
  }
  return teams
}
