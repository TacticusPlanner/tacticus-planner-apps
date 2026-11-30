import { apiClient, unwrap } from "@/shared/api"

import type {
  CreateProjectRequest,
  MoveProjectGoalRequest,
  UpdateProjectGoalsRequest,
  UpdateProjectOrderRequest,
  UpdateProjectRequest,
} from "../model/types"

export function listProjects(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/projects", { signal }))
}

export function createProject(request: CreateProjectRequest) {
  return unwrap(apiClient().POST("/api/v1/projects", { body: request }))
}

export function updateProject(
  projectId: string,
  request: UpdateProjectRequest
) {
  return unwrap(
    apiClient().PUT("/api/v1/projects/{projectId}", {
      params: { path: { projectId } },
      body: request,
    })
  )
}

/** Sets the project list order: `projectIds` is every non-archived, non-default project in the new order (the
 *  Default project always stays first). Display order only; goal priority is untouched. A stale set is a 409
 *  `projectOrderSetMismatch` with the current order under `current`. */
export function updateProjectOrder(request: UpdateProjectOrderRequest) {
  return unwrap(apiClient().PUT("/api/v1/projects/order", { body: request }))
}

/** Permanently deletes a custom project. A goal whose only project this was moves to the Default project, or
 *  with `deleteGoals` is permanently deleted; goals in another project are always kept. The Default project
 *  itself is a 409 `defaultProjectCannotBeDeleted`. */
export function deleteProject(projectId: string, deleteGoals = false) {
  return unwrap(
    apiClient().DELETE("/api/v1/projects/{projectId}", {
      params: {
        path: { projectId },
        query: deleteGoals ? { deleteGoals } : undefined,
      },
    })
  )
}

/** Atomically replaces a project's membership. `request.expectedGoalIds` is the membership the user
 * reviewed: a mismatch is a 409 `projectMembershipStale` (see `projectMembershipStaleDetails`); a removal
 * that would leave a goal in no project is a 400 `lastProjectMembership`. Never reorders anything. */
export function updateProjectGoals(
  projectId: string,
  request: UpdateProjectGoalsRequest
) {
  return unwrap(
    apiClient().PUT("/api/v1/projects/{projectId}/goals", {
      params: { path: { projectId } },
      body: request,
    })
  )
}

/** Reorders within a project's projection: writes through to the account-wide order (a 409 with the
 * `goalOrder*` issue codes when the revision or goals are stale). Returns the new order. */
export function moveProjectGoal(
  projectId: string,
  request: MoveProjectGoalRequest
) {
  return unwrap(
    apiClient().PUT("/api/v1/projects/{projectId}/goal-order", {
      params: { path: { projectId } },
      body: request,
    })
  )
}
