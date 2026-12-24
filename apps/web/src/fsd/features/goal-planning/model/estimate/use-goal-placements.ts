import { useMemo } from "react"

import { useGlobalGoalPlan } from "@/entities/goal"

import { usePlanInsights } from "../insights/use-plan-insights"
import { goalPlacements, placedOutcomes } from "./goal-placement"
import type { PlacedOutcome, PlacedUnitGoals } from "./goal-placement"

/** Every Active goal's outcome with the plan's goals placed one way: undefined while it is worked out
 *  and null when it can't be. */
export interface GoalPlacementEstimates {
  first: ReadonlyMap<string, PlacedOutcome> | null | undefined
  after: ReadonlyMap<string, PlacedOutcome> | null | undefined
  /** The goals neither placement plans for. */
  pausedGoalIds: ReadonlySet<string>
}

/**
 * The real dates of a plan about to be created, farmed before the account's other goals and after
 * them, and what each does to the other goals: the engine and inputs of the Goals page
 * (`usePlanInsights`) run once per placement. No-op without goals.
 */
export function useGoalPlacements(
  units: readonly PlacedUnitGoals[],
  /** The existing project the plan's goals go into; null for a new one. */
  projectId: string | null
): GoalPlacementEstimates {
  const { active, inFlight } = useGlobalGoalPlan()
  const pausedGoalIds = useMemo(
    () =>
      new Set(
        inFlight
          .filter((goal) => goal.status === "Paused")
          .map((goal) => goal.goalId)
      ),
    [inFlight]
  )
  const placements = useMemo(
    () => goalPlacements(active, units, projectId),
    [active, units, projectId]
  )
  const key = useMemo(
    () => JSON.stringify([projectId, units]),
    [projectId, units]
  )
  // An empty scope makes a run a no-op.
  const scope = units.length > 0 ? null : NOTHING
  const first = usePlanInsights(scope, {
    entries: placements.first,
    key: `first:${key}`,
  })
  const after = usePlanInsights(scope, {
    entries: placements.after,
    key: `after:${key}`,
  })
  return {
    first: useOutcomes(placements.first, first),
    after: useOutcomes(placements.after, after),
    pausedGoalIds,
  }
}

const NOTHING: readonly string[] = []

/** Stable while the run's result is, so a consumer can derive from it once. */
function useOutcomes(
  entries: ReturnType<typeof goalPlacements>["first"],
  { isError, loading, result }: ReturnType<typeof usePlanInsights>
) {
  return useMemo(() => {
    if (isError) return null
    return loading ? undefined : placedOutcomes(entries, result)
  }, [entries, isError, loading, result])
}
