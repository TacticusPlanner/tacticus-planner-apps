import type { ProjectSummary } from "@/entities/project"

/** A row-menu move on the project list (project-order). */
export type ProjectMoveDirection = "top" | "up" | "down"

/** The moves each project's menu offers, keyed by project id. */
type ProjectMenuMoves = ReadonlyMap<string, readonly ProjectMoveDirection[]>

/** The projects the player orders: every non-archived project except the Default one, which is always
 *  listed first and never moves. */
export function reorderableProjectIds(
  projects: readonly ProjectSummary[]
): string[] {
  return projects
    .filter((project) => project.status !== "Archived" && !project.isDefault)
    .map((project) => project.projectId)
}

/**
 * Menu moves for each orderable project: Move up / Move down where it has a neighbour, and Move to top
 * only where it would differ from Move up (as on goals). Nothing is offered with fewer than two.
 */
export function projectMenuMoves(
  orderedIds: readonly string[]
): ProjectMenuMoves {
  const moves = new Map<string, ProjectMoveDirection[]>()
  if (orderedIds.length < 2) return moves
  orderedIds.forEach((projectId, index) => {
    const directions: ProjectMoveDirection[] = []
    if (index > 1) directions.push("top")
    if (index > 0) directions.push("up")
    if (index < orderedIds.length - 1) directions.push("down")
    moves.set(projectId, directions)
  })
  return moves
}

/** The order after moving `projectId` one step, or to the top; the same order when it can't move. */
export function moveProjectId(
  orderedIds: readonly string[],
  projectId: string,
  direction: ProjectMoveDirection
): string[] {
  const from = orderedIds.indexOf(projectId)
  if (from < 0) return [...orderedIds]
  const to = direction === "top" ? 0 : direction === "up" ? from - 1 : from + 1
  if (to < 0 || to >= orderedIds.length || to === from) return [...orderedIds]
  const next = [...orderedIds]
  next.splice(from, 1)
  next.splice(to, 0, projectId)
  return next
}

/**
 * The cached project list rearranged to `orderedIds` (the orderable projects), as the server lists it
 * after the reorder: the Default project first, then `orderedIds`, then everything else (archived
 * projects) in its existing order. Ids not in the list are ignored.
 */
export function applyProjectOrder<TProject extends ProjectSummary>(
  projects: readonly TProject[],
  orderedIds: readonly string[]
): TProject[] {
  const byId = new Map(projects.map((project) => [project.projectId, project]))
  const ordered = orderedIds
    .map((projectId) => byId.get(projectId))
    .filter((project): project is TProject => project !== undefined)
  const placed = new Set(ordered.map((project) => project.projectId))
  const rest = projects.filter((project) => !placed.has(project.projectId))
  return [
    ...rest.filter((project) => project.isDefault),
    ...ordered,
    ...rest.filter((project) => !project.isDefault),
  ]
}
