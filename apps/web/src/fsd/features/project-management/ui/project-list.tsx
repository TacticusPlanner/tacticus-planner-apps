import type { ProjectSummary } from "@/entities/project"
import type { useProjectActions } from "../model/use-project-actions"
import { ProjectRow } from "./project-row"
import type { ProjectCardSummary } from "./project-row"
import type { ProjectCardFitCount } from "./project-fit-count"
import { SortableList } from "@/shared/ui"
import type { SortableRenderProps } from "@/shared/ui"
import {
  moveProjectId,
  projectMenuMoves,
  reorderableProjectIds,
} from "../model/project-order"

/** Reordering the list (project-order): every non-archived, non-default project can be dragged by its grip
 *  or moved from its menu; the Default project stays first. */
type ProjectListReorder = {
  /** Saves the new order of the orderable projects (`useProjectOrder().reorder`). */
  onReorder: (orderedIds: string[]) => void
  /** While a reorder saves, drags and moves are disabled. */
  pending: boolean
}

type Props = {
  projects: ProjectSummary[]
  actions: ReturnType<typeof useProjectActions>
  onEdit: (project: ProjectSummary) => void
  onCreateGoal?: (project: ProjectSummary) => void
  onManageGoals?: (project: ProjectSummary) => void
  /** Per project id, whether Move goals… is offered (`enabled`/`disabled`); absent hides it. */
  moveGoals?: ReadonlyMap<string, "enabled" | "disabled">
  onMoveGoals?: (project: ProjectSummary) => void
  onSelect: (project: ProjectSummary) => void
  summaries?: ReadonlyMap<string, ProjectCardSummary>
  /** Deadline fit counts by project id (project-deadline-fit), computed by the page. */
  fitCounts?: ReadonlyMap<string, ProjectCardFitCount>
  /** Present where the list can be reordered (the live projects); absent renders it fixed. */
  reorder?: ProjectListReorder
}

/**
 * The Projects list route's permanent, inline project list (project-management spec: "The list
 * route shows every project without its goal table") - every non-deleted project, active and
 * archived, as its own row (`ProjectRow`). Activating a row outside its action icons opens that
 * project on the Goals page via `onSelect`; the icons themselves never do. With `reorder`, the
 * orderable projects get a drag grip and Move to top / up / down in their menu.
 */
export function ProjectList({
  projects,
  actions,
  onEdit,
  onCreateGoal,
  onManageGoals,
  moveGoals,
  onMoveGoals,
  onSelect,
  summaries,
  fitCounts,
  reorder,
}: Props) {
  const orderedIds = reorder ? reorderableProjectIds(projects) : []
  const orderable = new Set(orderedIds)
  const menuMoves = projectMenuMoves(orderedIds)

  const renderRow = (
    project: ProjectSummary,
    sortable?: SortableRenderProps,
    reserveGripSpace = false
  ) => (
    <ProjectRow
      actions={actions}
      key={project.projectId}
      onCreateGoal={onCreateGoal}
      onEdit={onEdit}
      onManageGoals={onManageGoals}
      moveGoals={moveGoals?.get(project.projectId)}
      onMoveGoals={onMoveGoals}
      onSelect={() => onSelect(project)}
      project={project}
      summary={summaries?.get(project.projectId)}
      fitCount={fitCounts?.get(project.projectId)}
      sortable={sortable}
      moves={menuMoves.get(project.projectId)}
      onMove={
        reorder
          ? (direction) =>
              reorder.onReorder(
                moveProjectId(orderedIds, project.projectId, direction)
              )
          : undefined
      }
      movePending={reorder?.pending}
      reserveGripSpace={reserveGripSpace}
    />
  )

  if (!reorder || orderedIds.length < 2) {
    return (
      <ul className="grid gap-3 md:grid-cols-2" data-testid="project-list">
        {projects.map((project) => renderRow(project))}
      </ul>
    )
  }

  return (
    <ul className="grid gap-3 md:grid-cols-2" data-testid="project-list">
      {projects
        .filter((project) => !orderable.has(project.projectId))
        .map((project) => renderRow(project, undefined, true))}
      <SortableList
        disabled={reorder.pending}
        getId={(project) => project.projectId}
        getLabel={(projectId) =>
          projects.find((project) => project.projectId === projectId)?.name ??
          ""
        }
        items={projects.filter((project) => orderable.has(project.projectId))}
        onReorder={(ids) => reorder.onReorder(ids)}
        renderItem={(project, sortable) => renderRow(project, sortable)}
        strategy="grid"
      />
    </ul>
  )
}
