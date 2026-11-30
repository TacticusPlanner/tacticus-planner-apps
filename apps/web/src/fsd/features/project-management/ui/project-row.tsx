import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpToLine,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import type { LucideIcon } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Pressable } from "@workspace/ui/components/pressable"
import { ProjectColorDot } from "@/entities/project"
import type { ProjectSummary } from "@/entities/project"
import type { PortraitUnit } from "../model/project-unit-portraits"
import type { useProjectActions } from "../model/use-project-actions"
import { DeleteProjectDialog } from "./delete-project-dialog"
import { ProjectUnitPortraits } from "./project-unit-portraits"
import { unitGoalSummaryText } from "../model/unit-goal-summary"
import type { ProjectCardFitCount } from "./project-fit-count"
import { ProjectStatusLine } from "./project-status-line"
import { DragGrip, SORTABLE_ITEM_GROUP } from "@/shared/ui"
import type { SortableRenderProps } from "@/shared/ui"
import type { ProjectMoveDirection } from "../model/project-order"

const MOVE_LABEL_KEYS = {
  top: "goals.actions.moveToTop",
  up: "goals.actions.moveUp",
  down: "goals.actions.moveDown",
} as const satisfies Record<ProjectMoveDirection, string>

/** The same icons the goal row menu uses for the same moves. */
const MOVE_ICONS: Record<ProjectMoveDirection, LucideIcon> = {
  top: ArrowUpToLine,
  up: ArrowUp,
  down: ArrowDown,
}

type Props = {
  project: ProjectSummary
  actions: ReturnType<typeof useProjectActions>
  onEdit: (project: ProjectSummary) => void
  /** Project-specific actions (project-management: "The Projects row menu hosts every
   *  project-specific action"); offered on non-archived rows only. */
  onCreateGoal?: (project: ProjectSummary) => void
  onManageGoals?: (project: ProjectSummary) => void
  /** Move goals… (project-goal-moves): `enabled` or `disabled` (no placement would change the
   *  order); absent hides the item (no in-flight goals, an archived project, or not offered here). */
  moveGoals?: "enabled" | "disabled"
  onMoveGoals?: (project: ProjectSummary) => void
  /** Present where clicking the card should open the project on the Goals page. */
  onSelect?: () => void
  summary?: ProjectCardSummary
  /** The deadline fit count beside the target chip (project-deadline-fit); absent shows none. */
  fitCount?: ProjectCardFitCount
  /** Present where the row is in the reorderable list (project-order): its drag wiring and grip. */
  sortable?: SortableRenderProps
  /** The list moves its menu offers (Move to top / up / down); absent or empty offers none. */
  moves?: readonly ProjectMoveDirection[]
  onMove?: (direction: ProjectMoveDirection) => void
  /** While a reorder saves, the grip and the moves are disabled. */
  movePending?: boolean
  /** Keeps a grip-wide gap on a fixed row (the Default project) in a reorderable list, so its content
   *  lines up with the rows that have a grip. */
  reserveGripSpace?: boolean
}

export type ProjectCardSummary =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | {
      status: "success"
      units: number
      goals: number
      /** The card's status line (project-management: "Every live project card shows the same
       *  facts"); absent on archived cards, `loading` while the global run computes. */
      progress?: ProjectCardStatus
      /** The first in-flight units, in priority order, for the card's portraits (add-project-unit-portraits). */
      portraitUnits?: readonly PortraitUnit[]
    }

/** A live card's status line facts, from the one global plan run. */
export type ProjectCardStatus =
  | { status: "loading" }
  | {
      status: "ready"
      reached: number
      blocked: number
      /** Null when the run failed; `completionDate` null when none of the goals can be estimated. */
      completion: {
        completionDate: string | null
        unestimatedGoalCount: number
      } | null
    }

/** A project's row: color dot, name, progress summary, and lifecycle actions. */
export function ProjectRow({
  project,
  actions,
  onEdit,
  onCreateGoal,
  onManageGoals,
  moveGoals,
  onMoveGoals,
  onSelect,
  summary,
  fitCount,
  sortable,
  moves,
  onMove,
  movePending = false,
  reserveGripSpace = false,
}: Props) {
  const { t } = useTranslation()
  const archived = project.status === "Archived"
  const archiveDisabled = actions.pending || project.isDefault
  const [deleteOpen, setDeleteOpen] = useState(false)
  const projectContent = (
    <>
      <ProjectColorDot color={project.color} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium">{project.name}</span>
          {archived ? (
            <Badge variant="secondary">{t("goals.status.Archived")}</Badge>
          ) : project.isDefault ? (
            <Badge variant="secondary">{t("goals.project.defaultBadge")}</Badge>
          ) : null}
        </div>
        {project.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {project.description}
          </p>
        ) : null}
        {summary?.status === "loading" ? (
          <Skeleton className="mt-2 h-4 w-36" />
        ) : summary?.status === "success" ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {summary.portraitUnits ? (
              <ProjectUnitPortraits
                total={summary.units}
                units={summary.portraitUnits}
              />
            ) : null}
            <span>{unitGoalSummaryText(t, summary)}</span>
          </div>
        ) : null}
      </div>
    </>
  )

  return (
    <li
      data-testid={`project-row-${project.projectId}`}
      {...sortableRowProps(sortable)}
    >
      <ProjectDragGrip
        disabled={movePending}
        project={project}
        reserveSpace={reserveGripSpace}
        sortable={sortable}
      />
      <div className="min-w-0 flex-1">
        {onSelect ? (
          <Pressable
            className="flex w-full min-w-0 cursor-pointer items-start gap-3 rounded-xl text-left"
            onClick={onSelect}
          >
            {projectContent}
          </Pressable>
        ) : (
          <div className="flex min-w-0 items-start gap-3">{projectContent}</div>
        )}
        {/* Outside the select button: a link cannot sit inside a button. */}
        {!archived ? (
          <div className="ml-7">
            <ProjectStatusLine
              fitCount={fitCount}
              project={project}
              progress={
                summary?.status === "success" ? summary.progress : undefined
              }
              totalGoals={summary?.status === "success" ? summary.goals : 0}
            />
          </div>
        ) : null}
        {summary?.status === "error" ? (
          <Button
            variant="link"
            className="mt-2 ml-7 h-auto rounded-sm p-0 text-sm font-normal whitespace-normal text-destructive underline"
            onClick={summary.retry}
          >
            {t("goals.project.summaryUnavailable")}
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              aria-label={t("goals.project.moreActions")}
              data-testid={`project-row-actions-${project.projectId}`}
              size="icon-sm"
              variant="ghost"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {!archived && onCreateGoal ? (
              <DropdownMenuItem
                data-testid={`project-row-create-goal-${project.projectId}`}
                onSelect={() => onCreateGoal(project)}
              >
                <Plus />
                {t("goals.project.createGoalTrigger")}
              </DropdownMenuItem>
            ) : null}
            {!archived && onManageGoals ? (
              <DropdownMenuItem
                data-testid={`project-row-manage-goals-${project.projectId}`}
                onSelect={() => onManageGoals(project)}
              >
                <ListChecks />
                {t("goals.project.addGoalsTrigger")}
              </DropdownMenuItem>
            ) : null}
            {!archived && moveGoals && onMoveGoals ? (
              <DropdownMenuItem
                data-testid="project-move-goals"
                disabled={moveGoals === "disabled"}
                onSelect={() => onMoveGoals(project)}
              >
                <ArrowUpDown />
                {/* A disabled item names its reason on a second line: menus have no hover hint. */}
                <span className="grid">
                  {t("goals.order.projectMove.menuItem")}
                  {moveGoals === "disabled" ? (
                    <span className="text-xs text-muted-foreground">
                      {t("goals.order.projectMove.alreadyFirst")}
                    </span>
                  ) : null}
                </span>
              </DropdownMenuItem>
            ) : null}
            <ProjectMoveItems
              disabled={movePending}
              moves={moves}
              onMove={onMove}
              projectId={project.projectId}
            />
            <DropdownMenuItem
              data-testid={`project-row-edit-${project.projectId}`}
              onSelect={() => onEdit(project)}
            >
              <Pencil />
              {t("goals.project.edit")}
            </DropdownMenuItem>
            {archived ? (
              <DropdownMenuItem
                data-testid={`project-row-restore-${project.projectId}`}
                disabled={actions.pending}
                onSelect={() =>
                  void actions.save(project, { ...project, status: "Active" })
                }
              >
                <ArchiveRestore />
                {t("goals.project.restore")}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                data-testid={`project-row-archive-${project.projectId}`}
                disabled={archiveDisabled}
                onSelect={() =>
                  void actions.save(project, { ...project, status: "Archived" })
                }
                variant="destructive"
              >
                <Archive />
                {archiveDisabled
                  ? t("goals.project.archiveUnavailable")
                  : t("goals.project.archive")}
              </DropdownMenuItem>
            )}
            {/* The Default project is permanent: no delete action exists for it. */}
            {project.isDefault ? null : (
              <DropdownMenuItem
                disabled={actions.pending}
                onSelect={() => setDeleteOpen(true)}
                variant="destructive"
              >
                <Trash2 />
                {t("goals.project.delete")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {project.isDefault ? null : (
          <DeleteProjectDialog
            onConfirm={(deleteGoals) =>
              void actions.remove(project, deleteGoals).then((ok) => {
                if (ok) setDeleteOpen(false)
              })
            }
            onOpenChange={setDeleteOpen}
            open={deleteOpen}
            pending={actions.pending}
            projectName={project.name}
          />
        )}
      </div>
    </li>
  )
}

/** The row's root props: its sortable wiring when in the reorderable list, lifted while dragged over the cards
 *  it passes. */
function sortableRowProps(sortable?: SortableRenderProps) {
  return sortable
    ? {
        className: cn(ROW_CLASS, SORTABLE_ROW_CLASS),
        "data-dragging": sortable.isDragging || undefined,
        ref: sortable.setNodeRef,
        style: sortable.style,
      }
    : { className: ROW_CLASS }
}

const ROW_CLASS =
  "flex items-center justify-between gap-2 rounded-2xl border p-3"

const SORTABLE_ROW_CLASS = cn(
  SORTABLE_ITEM_GROUP,
  "data-dragging:relative data-dragging:z-10 data-dragging:border-ring data-dragging:bg-card data-dragging:shadow-lg"
)

/** The row's drag grip (project-order); nothing outside the reorderable list. */
function ProjectDragGrip({
  project,
  sortable,
  disabled,
  reserveSpace,
}: {
  project: ProjectSummary
  sortable?: SortableRenderProps
  disabled: boolean
  reserveSpace: boolean
}) {
  const { t } = useTranslation()
  if (!sortable) {
    // The grip's own footprint (DragGrip: 32px, 44px on touch), empty.
    return reserveSpace ? (
      <span aria-hidden className="size-8 shrink-0 pointer-coarse:size-11" />
    ) : null
  }
  return (
    <DragGrip
      className="self-start"
      data-testid={`project-row-drag-handle-${project.projectId}`}
      disabled={disabled}
      dragHandle={sortable.dragHandle}
      label={t("goals.project.reorderHandle", { name: project.name })}
    />
  )
}

/** Move to top / up / down in the row menu (project-order), between separators; nothing when none applies. */
function ProjectMoveItems({
  projectId,
  moves,
  onMove,
  disabled,
}: {
  projectId: string
  moves?: readonly ProjectMoveDirection[]
  onMove?: (direction: ProjectMoveDirection) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  if (!onMove || !moves || moves.length === 0) return null
  return (
    <>
      <DropdownMenuSeparator />
      {moves.map((direction) => {
        const Icon = MOVE_ICONS[direction]
        return (
          <DropdownMenuItem
            data-testid={`project-row-move-${direction}-${projectId}`}
            disabled={disabled}
            key={direction}
            onSelect={() => onMove(direction)}
          >
            <Icon />
            {t(MOVE_LABEL_KEYS[direction])}
          </DropdownMenuItem>
        )
      })}
      <DropdownMenuSeparator />
    </>
  )
}
