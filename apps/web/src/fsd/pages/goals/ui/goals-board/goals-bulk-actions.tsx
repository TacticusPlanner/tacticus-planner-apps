import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  CircleCheck,
  FolderMinus,
  FolderPlus,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import type { CascadeTarget, GoalRow } from "@/features/goal-planning"
import { CountBadge } from "@/shared/ui"

import {
  isDoneRow,
  isReachedRow,
  markDoneTargets,
} from "../../model/goals-board/goal-row-utils"
import { canRemoveFromProject } from "./project-removal-flow"
import type { ProjectRemoval } from "./project-removal-flow"

type Props = {
  /** The selected rows, resolved by the page from its selection set. */
  selectedRows: readonly GoalRow[]
  reachedByGoalId?: ReadonlyMap<string, boolean>
  /** Goals with their own request in flight are skipped by every action. */
  pendingIds: ReadonlySet<string>
  onPause: (targets: CascadeTarget[]) => void
  onResume: (targets: CascadeTarget[]) => void
  onMarkDone: (targets: CascadeTarget[]) => void
  onReopen: (goalIds: string[]) => void
  /** The list shows goals marked done: Reopen takes the place of Pause, Resume and Mark done. */
  doneList?: boolean
  onAddToProject: () => void
  /** Present while the Goals page is scoped to a project: adds "Remove from project", acting on the
   *  selected goals whose memberships are known. */
  projectRemoval?: ProjectRemoval
  onRemoveFromProject?: (rows: GoalRow[]) => void
  onDelete: () => void
  /** Icon-only buttons (the mobile bottom bar); the label stays as the accessible name. */
  compact?: boolean
}

/** The bulk actions over the page's selection (`goal-bulk-actions`), shared by the desktop actions row
 *  and the mobile bottom bar so the two cannot drift. Applicability is derived here from the selection
 *  at render time: Pause acts on selected Active non-reached goals, Resume on Paused ones, Mark done
 *  on reached ones, each skipping goals already in flight; Add to project and Delete take any selection; Remove from project, offered
 *  only while the page is scoped to a project, takes the selected goals whose memberships are known. */
export function GoalsBulkActions({
  selectedRows,
  reachedByGoalId,
  pendingIds,
  onPause,
  onResume,
  onMarkDone,
  onReopen,
  doneList = false,
  onAddToProject,
  projectRemoval,
  onRemoveFromProject,
  onDelete,
  compact = false,
}: Props) {
  const { t } = useTranslation()
  const actionable = selectedRows.filter((row) => !pendingIds.has(row.goalId))
  const targetsFor = (status: "Active" | "Paused"): CascadeTarget[] =>
    actionable
      .filter(
        (row) => row.status === status && !isReachedRow(row, reachedByGoalId)
      )
      .map((row) => ({ goalId: row.goalId, previousStatus: status }))
  const pauseTargets = targetsFor("Active")
  const resumeTargets = targetsFor("Paused")
  const doneTargets = markDoneTargets(selectedRows, reachedByGoalId, pendingIds)
  const reopenIds = actionable.filter(isDoneRow).map((row) => row.goalId)
  const removeTargets = projectRemoval
    ? actionable.filter((row) => canRemoveFromProject(projectRemoval, row))
    : []

  const buttons: {
    key:
      | "pause"
      | "resume"
      | "markDone"
      | "reopen"
      | "addToProject"
      | "removeFromProject"
      | "delete"
    count: number
    icon: ReactNode
    onClick: () => void
  }[] = [
    ...(doneList
      ? [
          {
            key: "reopen" as const,
            count: reopenIds.length,
            icon: <RotateCcw />,
            onClick: () => onReopen(reopenIds),
          },
        ]
      : [
          {
            key: "pause" as const,
            count: pauseTargets.length,
            icon: <Pause />,
            onClick: () => onPause(pauseTargets),
          },
          {
            key: "resume" as const,
            count: resumeTargets.length,
            icon: <Play />,
            onClick: () => onResume(resumeTargets),
          },
          {
            key: "markDone" as const,
            count: doneTargets.length,
            icon: <CircleCheck />,
            onClick: () => onMarkDone(doneTargets),
          },
        ]),
    {
      key: "addToProject",
      count: actionable.length,
      icon: <FolderPlus />,
      onClick: onAddToProject,
    },
    ...(projectRemoval && onRemoveFromProject
      ? [
          {
            key: "removeFromProject" as const,
            count: removeTargets.length,
            icon: <FolderMinus />,
            onClick: () => onRemoveFromProject(removeTargets),
          },
        ]
      : []),
    {
      key: "delete",
      count: actionable.length,
      icon: <Trash2 />,
      onClick: onDelete,
    },
  ]

  return (
    <div
      // Six icon buttons fill a phone's bar, and wrap on a narrow one.
      className={cn(
        "flex flex-wrap items-center gap-y-2",
        compact ? "gap-x-1" : "gap-x-2"
      )}
      data-testid="goals-bulk-actions"
      role="group"
    >
      {buttons.map(({ key, count, icon, onClick }) => {
        const label = t(`goals.bulk.${key}`)
        // The count is a badge; the accessible name says it in words ("Pause, 2 selected").
        const name =
          count > 0 ? `${label}, ${t("goals.bulk.selected", { count })}` : label
        return (
          <Button
            aria-label={name}
            className={compact ? "relative" : undefined}
            data-testid={`goals-bulk-${key}`}
            disabled={count === 0}
            key={key}
            onClick={onClick}
            size={compact ? "icon" : "sm"}
            // Labelled ghost buttons in the desktop bar, outlined icons in the phone's pill.
            variant={compact ? "outline" : "ghost"}
          >
            {icon}
            {compact ? null : label}
            {/* Icon-only on a phone: the badge sits on the button's corner so the bar keeps its width. */}
            <CountBadge
              className={
                compact
                  ? "pointer-events-none absolute -top-1.5 -right-1.5"
                  : undefined
              }
              count={count}
            />
          </Button>
        )
      })}
    </div>
  )
}
