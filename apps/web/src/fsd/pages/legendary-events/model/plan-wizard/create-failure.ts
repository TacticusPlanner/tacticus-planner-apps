import { isGoalLimitError } from "@/entities/goal"
import { isProjectLimitError } from "@/entities/project"
import { ApiError, apiIssue } from "@/shared/api"

/** Why a part of Create failed, from a fixed list so it can be reported and explained. */
export type CreateFailureReason =
  | "goalLimit"
  | "projectLimit"
  | "teamLimit"
  | "goalExists"
  | "planChanged"
  | "noProject"
  | "signedOut"
  | "rateLimited"
  | "rejected"
  | "server"
  | "network"
  | "other"

/** The project was not created, so nothing could be filed into it. */
export class NoProjectError extends Error {}

/** The plan's write queue dropped the write because the plan changed elsewhere. */
export class PlanChangedError extends Error {}

export function createFailureReason(error: unknown): CreateFailureReason {
  if (error instanceof NoProjectError) return "noProject"
  if (error instanceof PlanChangedError) return "planChanged"
  if (isGoalLimitError(error)) return "goalLimit"
  if (isProjectLimitError(error)) return "projectLimit"
  if (apiIssue(error, "legendaryEventTeamLimitReached")) return "teamLimit"
  if (apiIssue(error, "slotOccupied")) return "goalExists"
  if (
    apiIssue(error, "legendaryEventPlanStale", "legendaryEventOrderSetMismatch")
  ) {
    return "planChanged"
  }
  if (error instanceof ApiError) {
    if (error.status === 0) return "network"
    if (error.status === 401 || error.status === 403) return "signedOut"
    if (error.status === 429) return "rateLimited"
    if (error.status >= 500) return "server"
    return "rejected"
  }
  // A response cut off while it was read rejects with a bare TypeError.
  return error instanceof TypeError ? "network" : "other"
}
