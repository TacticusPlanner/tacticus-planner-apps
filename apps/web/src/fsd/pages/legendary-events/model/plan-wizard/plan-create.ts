import { runInputValues } from "@/entities/legendary-event"
import type {
  LegendaryEventLaneId,
  LegendaryEventPlan,
  LegendaryEventRun,
  LegendaryEventRunInputValues,
} from "@/entities/legendary-event"

import { upgradeChainGoalSpecs } from "@/features/upgrade-farming"
import type { UnitGoalChain } from "./plan-draft"
import type { PlanEconomy } from "./plan-inputs"
import type { DraftTeam } from "./plan-teams"

/** Where the goals go (spec: creation files goals in a project targeting the event). */
export type PlanDestination =
  | {
      kind: "existing"
      projectId: string
      /** The goals it holds, so goals that already exist are added only when missing. */
      goalIds: readonly string[]
    }
  | { kind: "new"; name: string }

/** One lane's team writes: removals of stored teams, updates of edited ones, then new teams. */
interface LaneTeamWrites {
  laneId: LegendaryEventLaneId
  remove: string[]
  /** Stored teams the user edited, sent as updates (never a removal and a creation). */
  update: DraftTeam[]
  create: DraftTeam[]
}

export interface PlanWrites {
  goals: UnitGoalChain[]
  /** Active goals that already cover a selected upgrade, to add to the plan's project. */
  existingGoals: { unitId: string; goalIds: string[] }[]
  lanes: LaneTeamWrites[]
  runs: { run: LegendaryEventRun; values: LegendaryEventRunInputValues }[]
}

const sameValues = (
  a: LegendaryEventRunInputValues,
  b: LegendaryEventRunInputValues
) =>
  a.regularMissions === b.regularMissions &&
  a.premiumMissions === b.premiumMissions &&
  a.bundlePurchased === b.bundlePurchased &&
  a.closeShards === b.closeShards &&
  a.completedRegularMissions.join() === b.completedRegularMissions.join() &&
  a.completedPremiumMissions.join() === b.completedPremiumMissions.join()

/** The goals Create makes for one unit: an ascension and a rank of one upgrade are two goals. */
export const chainGoalSpecs = (chain: UnitGoalChain) => {
  const first = chain.steps[0]
  return upgradeChainGoalSpecs(
    chain.request,
    first?.kind === "unlock" ? first.unit.progressionIndex : undefined,
    chain.shardSources
  )
}

/** Whether Create has anything to put in a project: without goals it makes none. */
export const needsProject = (
  writes: Pick<PlanWrites, "goals" | "existingGoals">
) => writes.goals.length > 0 || writes.existingGoals.length > 0

/** Where Create files the goals. With none to file, a new project would stay empty, so there is
 *  none; an existing one is kept, since the plan's run and points are saved on it. */
export const fileInto = (
  writes: Pick<PlanWrites, "goals" | "existingGoals">,
  destination: PlanDestination | null
): PlanDestination | null =>
  needsProject(writes) || destination?.kind === "existing" ? destination : null

/** What Create writes: the goals not already planned, each lane's removed, edited and new teams,
 *  and the edited runs. Stored teams kept as they are cause no write. */
export function planWrites({
  plan,
  teams,
  chains,
  runs,
  economy,
  projectGoalIds = [],
}: {
  plan: LegendaryEventPlan
  teams: readonly DraftTeam[]
  chains: readonly UnitGoalChain[]
  runs: readonly LegendaryEventRun[]
  economy: PlanEconomy
  /** The goals the destination project already holds. */
  projectGoalIds?: readonly string[]
}): PlanWrites {
  const kept = new Set(teams.flatMap((team) => team.storedId ?? []))
  const lanes = (["alpha", "beta", "gamma"] as const)
    .map((laneId) => ({
      laneId,
      remove: plan.teams
        .filter((team) => team.laneId === laneId)
        .filter((team) => team.memberUnitIds.length >= 3)
        .filter((team) => !kept.has(team.id))
        .map((team) => team.id),
      update: teams.filter(
        (team) =>
          team.laneId === laneId && team.storedId !== null && team.edited
      ),
      create: teams.filter(
        (team) => team.laneId === laneId && team.storedId === null
      ),
    }))
    .filter(
      (lane) =>
        lane.remove.length > 0 ||
        lane.update.length > 0 ||
        lane.create.length > 0
    )
  return {
    goals: chains.filter((chain) => !chain.alreadyPlanned),
    existingGoals: chains.flatMap(({ unitId, plannedGoalIds }) => {
      const goalIds = plannedGoalIds.filter(
        (goalId) => !projectGoalIds.includes(goalId)
      )
      return goalIds.length > 0 ? [{ unitId, goalIds }] : []
    }),
    lanes,
    runs: runs.flatMap((run) => {
      const values = runInputValues(economy.runs, run)
      return sameValues(values, runInputValues(plan.runs, run))
        ? []
        : [{ run, values }]
    }),
  }
}

/** The counts the Create label and the toast carry: goals as the Goals page lists them, not units. */
export function writeCounts(writes: PlanWrites) {
  return {
    goals: writes.goals.reduce(
      (sum, chain) => sum + chainGoalSpecs(chain).length,
      0
    ),
    existingGoals: writes.existingGoals.reduce(
      (sum, entry) => sum + entry.goalIds.length,
      0
    ),
    teams: writes.lanes.reduce(
      (sum, lane) => sum + lane.create.length + lane.update.length,
      0
    ),
    runs: writes.runs.length > 0,
  }
}

/** What the Create button does: makes goals or teams, adds goals that exist to the project, moves them
 *  before the player's other goals, saves the run inputs, only removes teams, or has nothing to write
 *  (LE audit 4, N3). */
export type CreateAction =
  "create" | "addGoals" | "farmFirst" | "saveRunInputs" | "removeTeams" | "done"

export function createAction(
  writes: PlanWrites,
  /** The plan's goals go before the player's other goals. */
  farmsFirst: boolean
): CreateAction {
  const counts = writeCounts(writes)
  if (counts.goals > 0 || counts.teams > 0) return "create"
  if (counts.existingGoals > 0) return "addGoals"
  if (farmsFirst) return "farmFirst"
  if (counts.runs) return "saveRunInputs"
  return writes.lanes.length > 0 ? "removeTeams" : "done"
}
