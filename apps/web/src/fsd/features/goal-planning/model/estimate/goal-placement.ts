import type {
  CombinedGoalSpec,
  GoalDetail,
  GoalEntityType,
} from "@/entities/goal"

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
 * and adds the new ones at the end, as the API does.
 */
export function goalPlacements(
  active: readonly GoalDetail[],
  units: readonly PlacedUnitGoals[]
): Record<"first" | "after", { goal: GoalDetail }[]> {
  const created = newGoalDetails(units)
  const all = [...active, ...created]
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
