import { useMemo, useState } from "react"

import { legendaryEventRunWindow } from "@/entities/legendary-event"
import type { LegendaryEventRun } from "@/entities/legendary-event"
import {
  deadlineFit,
  placedGoalIds,
  useGoalPlacements,
} from "@/features/goal-planning"
import type {
  DeadlineGoalFit,
  GoalPlacementEstimates,
} from "@/features/goal-planning"

import type { UnitGoalChain } from "./plan-draft"
import type { PlanInputs } from "./plan-inputs"
import {
  countInTime,
  defaultPlacement,
  finishOf,
  placedUnits,
} from "./plan-placement"
import type { GoalPlacement, PlanFinish } from "./plan-placement"

type Estimates = NonNullable<GoalPlacementEstimates["first"]>

/** One placement's outcome for the plan's goals: when they are done and whether that is in time. */
export interface PlacementOutcome extends PlanFinish {
  /** Null when no goal has a date, or the run has none. */
  fit: DeadlineGoalFit | null
  /** How many of the goals are done before the run starts, out of how many. */
  inTime: number
  of: number
}

/** Both placements worked out for one list of goals. */
interface PlacedBoth {
  first: Estimates
  after: Estimates
  goalIds: ReadonlySet<string>
}

export interface PlacedGoalsState {
  /** `none`: the plan has no goals. */
  status: "none" | "loading" | "failed" | "ready"
  /** The one in effect: the player's choice on Review, else the default. */
  placement: GoalPlacement
  choose: (placement: GoalPlacement) => void
  /** The latest estimates, kept while a changed list is worked out; null before the first. */
  shown: PlacedBoth | null
  outcomes: Record<GoalPlacement, PlacementOutcome> | null
  pausedGoalIds: ReadonlySet<string>
}

/**
 * The plan's goals farmed before the player's other goals and after them, with the dates the Goals page
 * gives them each way (spec: ready dates follow the Goals page). Worked out while `enabled`; `frozen`
 * keeps the last ones.
 */
export function usePlacedGoals({
  chains,
  projectId,
  horizon,
  inputs,
  enabled,
  frozen,
}: {
  chains: readonly UnitGoalChain[]
  /** The existing project the goals go into; null for a new one. */
  projectId: string | null
  horizon: LegendaryEventRun
  inputs: Pick<PlanInputs, "runStarts">
  enabled: boolean
  frozen: boolean
}): PlacedGoalsState {
  const [choice, choose] = useState<GoalPlacement | null>(null)
  const [shown, setShown] = useState<PlacedBoth | null>(null)
  const units = useMemo(
    () => (enabled && !frozen ? placedUnits(chains) : []),
    [enabled, frozen, chains]
  )
  const { first, after, pausedGoalIds } = useGoalPlacements(units, projectId)
  const ready = units.length > 0 && Boolean(first) && Boolean(after)
  if (
    ready &&
    first &&
    after &&
    (shown?.first !== first || shown.after !== after)
  ) {
    setShown({ first, after, goalIds: new Set(placedGoalIds(units)) })
  }
  const outcomes = useMemo(() => {
    if (!shown) return null
    const start = inputs.runStarts.find((entry) => entry.run === horizon)
    const runWindow = start ? legendaryEventRunWindow(start) : null
    const deadline = runWindow && {
      deadlineMs: runWindow.startMs,
      endMs: runWindow.endMs,
    }
    const goalIds = [...shown.goalIds]
    const outcomeOf = (estimates: Estimates): PlacementOutcome => {
      const finish = finishOf(goalIds, estimates)
      return {
        ...finish,
        fit:
          finish.date === null || deadline === null
            ? null
            : deadlineFit(finish.date, deadline),
        inTime: deadline ? countInTime(goalIds, estimates, deadline) : 0,
        of: goalIds.length,
      }
    }
    return { first: outcomeOf(shown.first), after: outcomeOf(shown.after) }
  }, [shown, inputs.runStarts, horizon])
  const addsGoals = chains.some((chain) => !chain.alreadyPlanned)
  const status = () => {
    if (chains.length === 0) return "none"
    if (units.length > 0 && (first === null || after === null)) return "failed"
    return ready ? "ready" : "loading"
  }
  return {
    status: status(),
    placement:
      choice ??
      (outcomes
        ? defaultPlacement(outcomes.first, outcomes.after, addsGoals)
        : "after"),
    choose,
    shown,
    outcomes,
    pausedGoalIds,
  }
}
