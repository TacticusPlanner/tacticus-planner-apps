import { useMemo, useState } from "react"

import { legendaryEventRunWindow } from "@/entities/legendary-event"
import { useProjectDeadlines, useProjects } from "@/entities/project"
import {
  deadlineFit,
  placedGoalIds,
  useGoalPlacements,
} from "@/features/goal-planning"
import type {
  DeadlineGoalFit,
  GoalPlacementEstimates,
} from "@/features/goal-planning"

import {
  defaultPlacement,
  finishOf,
  movedPlans,
  placedUnits,
  placementMatters,
} from "./plan-placement"
import type { GoalPlacement, MovedPlan, PlanFinish } from "./plan-placement"
import type { PlanDraft } from "./use-plan-draft"

/** One placement's outcome for the plan's goals: when they are done and whether that is in time. */
export interface PlacementOutcome extends PlanFinish {
  /** Null when no goal has a date, or the run has none. */
  fit: DeadlineGoalFit | null
}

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
 * the Goals page will show, and the other Legendary Event plans First would move. Worked out only
 * while `enabled` (the Review step).
 */
export function useGoalPlacement(
  draft: Pick<PlanDraft, "chains" | "horizon" | "inputs">,
  destinationProjectId: string | null,
  enabled: boolean
): GoalPlacementState & { choose: (placement: GoalPlacement) => void } {
  const { chains, horizon, inputs } = draft
  const [choice, choose] = useState<GoalPlacement | null>(null)
  const units = useMemo(
    () => (enabled ? placedUnits(chains) : []),
    [enabled, chains]
  )
  const estimates = useGoalPlacements(units)
  const { projects } = useProjects()
  const deadlines = useProjectDeadlines(projects)
  if (units.length === 0) return { status: "none", choose }
  if (!isReady(estimates)) {
    const failed = estimates.first === null || estimates.after === null
    return {
      status: failed ? "failed" : "loading",
      placement: choice ?? "after",
      choose,
    }
  }
  const start = inputs.runStarts.find((entry) => entry.run === horizon)
  const window = start ? legendaryEventRunWindow(start) : null
  const goalIds = placedGoalIds(units)
  const outcomeOf = (placed: (typeof estimates)["first"]): PlacementOutcome => {
    const finish = finishOf(goalIds, placed)
    return {
      ...finish,
      fit:
        finish.date === null || window === null
          ? null
          : deadlineFit(finish.date, {
              deadlineMs: window.startMs,
              endMs: window.endMs,
            }),
    }
  }
  const first = outcomeOf(estimates.first)
  const after = outcomeOf(estimates.after)
  const moved = movedPlans({
    projects,
    deadlines,
    estimates,
    ownProjectId: destinationProjectId,
  })
  const choosable = placementMatters(first, after, moved)
  return {
    status: "ready",
    placement: choosable
      ? (choice ?? defaultPlacement(first.fit, after.fit))
      : "after",
    first,
    after,
    moved,
    choosable,
    choose,
  }
}

function isReady(
  estimates: GoalPlacementEstimates
): estimates is GoalPlacementEstimates & {
  first: NonNullable<GoalPlacementEstimates["first"]>
  after: NonNullable<GoalPlacementEstimates["after"]>
} {
  return Boolean(estimates.first) && Boolean(estimates.after)
}
