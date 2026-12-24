import { useProjectDeadlines, useProjects } from "@/entities/project"

import { movedPlans, placementMatters } from "./plan-placement"
import type { GoalPlacement, MovedPlan } from "./plan-placement"
import type { PlacedGoalsState, PlacementOutcome } from "./use-placed-goals"

/** The farm-first choice on Review (spec: when the goals are farmed). */
export type GoalPlacementState =
  /** The plan has no goals: nothing to place. */
  | { status: "none" }
  | { status: "loading" | "failed"; placement: GoalPlacement }
  | {
      status: "ready"
      placement: GoalPlacement
      first: PlacementOutcome
      after: PlacementOutcome
      /** The other Legendary Event plans First moves later. */
      moved: MovedPlan[]
      /** The two differ: there is something to choose. */
      choosable: boolean
    }

/**
 * When the plan's goals are farmed: before the player's other goals or after them, each with the date
 * the Goals page will show, and the other Legendary Event plans First would move.
 */
export function useGoalPlacement(
  { status, placement, shown, outcomes, pausedGoalIds }: PlacedGoalsState,
  destinationProjectId: string | null
): GoalPlacementState {
  const { projects } = useProjects()
  const deadlines = useProjectDeadlines(projects)
  if (status === "none") return { status }
  if (status !== "ready" || !shown || !outcomes) {
    return { status: status === "failed" ? status : "loading", placement }
  }
  const { first, after } = outcomes
  const moved = movedPlans({
    projects,
    deadlines,
    estimates: { first: shown.first, after: shown.after, pausedGoalIds },
    ownProjectId: destinationProjectId,
  })
  const choosable = placementMatters(shown.goalIds, shown, moved)
  return {
    status,
    placement: choosable ? placement : "after",
    first,
    after,
    moved,
    choosable,
  }
}
