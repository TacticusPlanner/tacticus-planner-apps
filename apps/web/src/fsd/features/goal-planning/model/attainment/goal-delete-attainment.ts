import type { GoalDeleteReport } from "@/entities/goal"

import type { GoalAttainment } from "./goal-attainment"
import type { GoalAttainmentState } from "./use-goal-attainment"

export type GoalDeleteAttainment = GoalDeleteReport["attainment"]

const REPORTED: Record<GoalAttainment["status"], GoalDeleteAttainment> = {
  reached: "Reached",
  "not-reached": "NotReached",
  unknown: "Unknown",
}

/** Each goal's attainment as a delete reports it. A goal missing from the map reads `Unknown`: every
 *  goal while the inputs load, and one whose unit's roster was never synced, since an Unlock goal's own
 *  status already says `not-reached` then. Once that roster is synced, a goal for a unit the player
 *  doesn't own is `NotReached`. */
export function goalDeleteAttainments({
  byGoalId,
  pending,
  unsyncedRosterGoalIds,
  unownedUnitGoalIds,
}: GoalAttainmentState): ReadonlyMap<string, GoalDeleteAttainment> {
  if (pending) return new Map()
  return new Map(
    [...byGoalId]
      .filter(([goalId]) => !unsyncedRosterGoalIds.has(goalId))
      .map(([goalId, { status }]) => [
        goalId,
        unownedUnitGoalIds.has(goalId) ? "NotReached" : REPORTED[status],
      ])
  )
}
