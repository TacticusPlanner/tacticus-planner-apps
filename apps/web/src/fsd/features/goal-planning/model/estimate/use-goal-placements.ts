import { useMemo } from "react"

import { useGlobalGoalPlan } from "@/entities/goal"
import type { EstimateOutcome } from "@/entities/goal-farming"

import { usePlanInsights } from "../insights/use-plan-insights"
import { goalPlacements } from "./goal-placement"
import type { PlacedUnitGoals } from "./goal-placement"

/** Every Active goal's estimate with the plan's goals placed one way; `estimates` is undefined while
 *  it is worked out and null when it can't be. */
export interface GoalPlacementEstimates {
  first: ReadonlyMap<string, EstimateOutcome> | null | undefined
  after: ReadonlyMap<string, EstimateOutcome> | null | undefined
}

/**
 * The real dates of a plan about to be created, farmed before the account's other goals and after
 * them, and what each does to the other goals: the engine and inputs of the Goals page
 * (`usePlanInsights`) run once per placement. No-op without goals.
 */
export function useGoalPlacements(
  units: readonly PlacedUnitGoals[]
): GoalPlacementEstimates {
  const { active } = useGlobalGoalPlan()
  const placements = useMemo(
    () => goalPlacements(active, units),
    [active, units]
  )
  const key = useMemo(() => JSON.stringify(units), [units])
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
  return { first: estimatesOf(first), after: estimatesOf(after) }
}

const NOTHING: readonly string[] = []

function estimatesOf(run: ReturnType<typeof usePlanInsights>) {
  if (run.isError) return null
  return run.loading ? undefined : run.result.estimates
}
