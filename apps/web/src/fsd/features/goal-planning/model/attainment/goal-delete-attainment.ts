import type { GoalDeleteReport } from "@/entities/goal"

import type { GoalAttainment } from "./goal-attainment"
import type { GoalAttainmentState } from "./use-goal-attainment"

export type GoalDeleteAttainment = GoalDeleteReport["attainment"]

const REPORTED: Record<GoalAttainment["status"], GoalDeleteAttainment> = {
  reached: "Reached",
  "not-reached": "NotReached",
  unknown: "Unknown",
}

/** Each goal's attainment as a delete reports it. Empty (so every goal reads `Unknown`) while the
 *  inputs load and before a first roster sync, when an Unlock goal's own status already says
 *  `not-reached`. After that sync, a goal for a unit the player doesn't own is `NotReached`. */
export function goalDeleteAttainments({
  byGoalId,
  pending,
  rosterSynced,
  unownedUnitGoalIds,
}: GoalAttainmentState): ReadonlyMap<string, GoalDeleteAttainment> {
  if (pending || !rosterSynced) return new Map()
  return new Map(
    [...byGoalId].map(([goalId, { status }]) => [
      goalId,
      unownedUnitGoalIds.has(goalId) ? "NotReached" : REPORTED[status],
    ])
  )
}
