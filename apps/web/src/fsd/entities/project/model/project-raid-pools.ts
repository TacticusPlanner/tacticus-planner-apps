import type { ProjectSummary } from "./types"

/**
 * The goals whose project has its own raid order, by goal id: the project's id when the project is
 * combined (its goals are farmed as one block), null when it is by priority (each on its own). A goal
 * without an entry follows the account. The first project in the list's order with an order of its own
 * decides for a goal in several; archived projects don't count, and neither does a project
 * cached before it had an order.
 */
export function projectRaidPools(
  goals: readonly { goalId: string; projectIds: readonly string[] }[],
  projects: readonly (Pick<ProjectSummary, "projectId" | "status"> &
    Partial<Pick<ProjectSummary, "raidOrder">>)[]
): ReadonlyMap<string, string | null> {
  const ownOrder = projects.filter(
    (project) =>
      project.status !== "Archived" &&
      project.raidOrder !== undefined &&
      project.raidOrder !== "Account"
  )
  const pools = new Map<string, string | null>()
  if (ownOrder.length === 0) return pools
  for (const goal of goals) {
    const project = ownOrder.find(({ projectId }) =>
      goal.projectIds.includes(projectId)
    )
    if (project)
      pools.set(
        goal.goalId,
        project.raidOrder === "Combined" ? project.projectId : null
      )
  }
  return pools
}
