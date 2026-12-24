import type {
  CombinedGoalSpec,
  GoalDetail,
  GoalEntityType,
} from "@/entities/goal"

import type {
  EstimateOutcome,
  RankSlotAllocation,
  ScarcestResource,
} from "@/entities/goal-farming"

import type { PlanInsightsResult } from "../insights/use-plan-insights.domain"
import { buildPreviewGoalDetails } from "./per-project-estimate"

/** One unit's part of a plan about to be created: its goals that exist and those Create adds. */
export interface PlacedUnitGoals {
  entityType: GoalEntityType
  entityId: string
  existingGoalIds: readonly string[]
  newGoals: readonly CombinedGoalSpec[]
}

/** The placeholder id of a unit's nth new goal in a placement preview. */
const previewGoalId = (entityId: string, index: number) =>
  `preview:${entityId}:${index}`

/** The plan's goals in its own order, a unit's existing goals before its new ones. */
export function placedGoalIds(units: readonly PlacedUnitGoals[]): string[] {
  return units.flatMap((unit) => [
    ...unit.existingGoalIds,
    ...unit.newGoals.map((_, index) => previewGoalId(unit.entityId, index)),
  ])
}

function newGoalDetails(units: readonly PlacedUnitGoals[]): GoalDetail[] {
  return units.flatMap((unit) =>
    buildPreviewGoalDetails(unit.entityType, unit.entityId, unit.newGoals).map(
      (detail, index) => ({
        ...detail,
        goalId: previewGoalId(unit.entityId, index),
        status: "Active" as const,
      })
    )
  )
}

const inOrder = (goals: readonly GoalDetail[]) =>
  goals.map((goal, index) => ({ goal: { ...goal, globalPriority: index + 1 } }))

/**
 * The account's Active goals (in global order) once the plan's goals are created, placed both ways:
 * `first` moves the plan's goals to the top in the plan's order, `after` leaves every goal where it is
 * and adds the new ones at the end, as the API does. The plan's goals also join `projectId`, whose raid
 * order may be its own.
 */
export function goalPlacements(
  active: readonly GoalDetail[],
  units: readonly PlacedUnitGoals[],
  projectId: string | null
): Record<"first" | "after", { goal: GoalDetail }[]> {
  const created = newGoalDetails(units)
  const planned = new Set(placedGoalIds(units))
  const all = [...active, ...created].map((goal) =>
    projectId !== null && planned.has(goal.goalId)
      ? { ...goal, projectIds: [...new Set([...goal.projectIds, projectId])] }
      : goal
  )
  const byId = new Map(all.map((goal) => [goal.goalId, goal]))
  const placed = placedGoalIds(units).flatMap((goalId) => {
    const goal = byId.get(goalId)
    return goal ? [goal] : []
  })
  const moved = new Set(placed)
  return {
    first: inOrder([...placed, ...all.filter((goal) => !moved.has(goal))]),
    after: inOrder(all),
  }
}

/** A goal's outcome in a placement: its estimate, or why it has no date though it isn't done. The
 *  engine gives a goal without raids no estimate, whether it has nothing left to farm, only lacks orbs
 *  (`NeedsOrbs`) or needs shards no source supplies (`NoSource`). */
export type PlacedOutcome =
  | (EstimateOutcome & { scarcest?: ScarcestResource })
  | { status: "NeedsOrbs" | "NoSource" }

type DatedOutcome = Extract<PlacedOutcome, { days: number }>

/** Whether the outcome says when the goal is done. */
export const isDatedOutcome = (
  outcome: PlacedOutcome
): outcome is DatedOutcome =>
  outcome.status === undefined || outcome.status === "Estimated"

/**
 * Every goal that isn't finished, with what the placement's run says about it. A goal whose needs an
 * earlier goal for the same unit already farms is done with that goal, at no energy of its own.
 */
export function placedOutcomes(
  /** The goals the run placed, in its order. */
  entries: readonly { goal: GoalDetail }[],
  {
    estimates,
    planNetByGoalId,
    rankSlotsByGoalId,
    scarcestByGoalId,
  }: Pick<
    PlanInsightsResult,
    "estimates" | "planNetByGoalId" | "rankSlotsByGoalId" | "scarcestByGoalId"
  >
): ReadonlyMap<string, PlacedOutcome> {
  const outcomes = new Map<string, PlacedOutcome>()
  for (const [index, { goal }] of entries.entries()) {
    const { goalId } = goal
    const estimate = estimates.get(goalId)
    if (estimate) {
      const scarcest = scarcestByGoalId.get(goalId)
      outcomes.set(goalId, scarcest ? { ...estimate, scarcest } : estimate)
      continue
    }
    const net = planNetByGoalId.get(goalId)
    if ((net?.shards ?? 0) > 0 || (net?.mythicShards ?? 0) > 0) {
      outcomes.set(goalId, { status: "NoSource" })
      continue
    }
    if (Object.values(net?.orbsByType ?? {}).some((count) => count > 0)) {
      outcomes.set(goalId, { status: "NeedsOrbs" })
      continue
    }
    const claimedBy = claimingTypes(goal, rankSlotsByGoalId.get(goalId))
    const covering = lastDone(
      entries
        .slice(0, index)
        .filter(
          (entry) =>
            entry.goal.entityId === goal.entityId &&
            claimedBy.includes(entry.goal.goalType)
        )
        .flatMap((entry) => outcomes.get(entry.goal.goalId) ?? [])
    )
    if (covering) outcomes.set(goalId, covering)
  }
  return outcomes
}

/** The kinds of earlier goals that may farm what this one, with no need of its own, asks for. */
function claimingTypes(
  { goalType }: GoalDetail,
  slots: RankSlotAllocation | undefined
): readonly GoalDetail["goalType"][] {
  if (goalType === "Ascension") return ["Ascension"]
  return slots && slots.allocated < slots.standalone ? ["Rank", "Upgrade"] : []
}

/** When the last of the outcomes is done, without their energy; one without a date leaves none. */
function lastDone(
  outcomes: readonly PlacedOutcome[]
): PlacedOutcome | undefined {
  let last: DatedOutcome | undefined
  for (const outcome of outcomes) {
    if (!isDatedOutcome(outcome)) return outcome
    if (!last || outcome.date > last.date) {
      const { days, date } = outcome
      last = {
        status: "Estimated",
        days,
        date,
        energyTotal: 0,
        raidsTotal: 0,
      }
    }
  }
  return last
}
