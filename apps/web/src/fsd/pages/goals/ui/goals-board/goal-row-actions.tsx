import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  CircleCheck,
  FolderInput,
  FolderMinus,
  FolderPlus,
  ListOrdered,
  MoreHorizontal,
  Package,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { AddToAnotherProjectDialog } from "@/features/goal-planning"
import type {
  GoalDeleteAttainment,
  GoalMenuMoves,
  GoalRow,
  useGoalActions,
} from "@/features/goal-planning"
import { DeleteGoalDialog } from "./delete-goal-dialog"
import { MoveToPriorityDialog } from "./move-to-priority-dialog"
import { hasMaterialsList } from "../../model/goals-board/goal-materials-view"
import {
  canMarkDone,
  isDoneRow,
  toggleGoalStatus,
} from "../../model/goals-board/goal-row-utils"
import type { CascadeContext } from "../../model/goals-board/goal-row-utils"
import { canRemoveFromProject, removalMovesRow } from "./project-removal-flow"
import type { ProjectRemoval } from "./project-removal-flow"

type MoveDirection = Exclude<keyof GoalMenuMoves, "priorityOrder">

const MOVE_LABEL_KEYS = {
  top: "goals.actions.moveToTop",
  up: "goals.actions.moveUp",
  down: "goals.actions.moveDown",
} as const satisfies Record<MoveDirection, string>

/** Every item carries an icon, the same one the select bar uses for the same action. */
const MOVE_ICONS: Record<MoveDirection, LucideIcon> = {
  top: ArrowUpToLine,
  up: ArrowUp,
  down: ArrowDown,
}

type Props = {
  row: GoalRow
  actions: ReturnType<typeof useGoalActions>
  /** Opens the Edit goal dialog for this goal. */
  onEdit: (goalId: string) => void
  /** Opens this goal's materials list; offered only for a goal that has one (`hasMaterialsList`).
   *  `opener` is the menu button, for the list to hand focus back to. */
  onShowMaterials?: (goalId: string, opener: HTMLElement | null) => void
  /** Whether this goal's target has been reached — offers Mark done in place of pause/resume
   *  (`goal-status-actions`). Absent renders as not-reached. */
  reached?: boolean
  /** What Delete reports about the goal (analytics only). Absent reports `Unknown`. */
  attainment?: GoalDeleteAttainment
  /** Enables the menu's Pause/Resume prerequisite cascade. Absent pauses/resumes this goal alone. */
  cascadeContext?: CascadeContext
  /** Present while the Goals page is scoped to a project: adds "Remove from this project" (or "Move to
   *  project" when it is the goal's only one) and names the project in the delete confirmation. */
  projectRemoval?: ProjectRemoval
  /** The priority moves this row offers (`goalMenuMoves`). Absent offers none. */
  moves?: GoalMenuMoves
  /** Moves this goal onto the position `displacedGoalId` holds. */
  onMove?: (displacedGoalId: string) => void
}

/** A goal row's single "…" menu, on both platforms: Edit, Materials (its
 * materials list), Add to another project…, the priority moves (Move to top / up / down,
 * each only where it has a target, then "Move to priority…", which asks for the number in a small
 * dialog), Pause or Resume (Mark done once the target is reached, Reopen once marked done), the scoped project's
 * removal (only while the page is scoped to a project), then a destructive Delete gated behind
 * `DeleteGoalDialog` (a Reached goal's Delete acts at once, unconfirmed). Removal is an ordinary item that acts at once; Delete is account-wide and confirmed. Whether a target is
 * reached is computed (see `model/attainment/`); Mark done only closes a goal that already is. */
export function GoalRowActions({
  row,
  actions,
  onEdit,
  onShowMaterials,
  reached = false,
  attainment = "Unknown",
  cascadeContext,
  projectRemoval,
  moves,
  onMove,
}: Props) {
  const { t } = useTranslation()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [priorityOpen, setPriorityOpen] = useState(false)
  const [projectsOpen, setProjectsOpen] = useState(false)
  const goalId = row.goalId
  const pending = actions.pendingIds.has(goalId)

  const remove = () => actions.remove(goalId, { attainment, source: "RowMenu" })

  const setStatus = (next: "Active" | "Paused") =>
    void toggleGoalStatus(actions, row, next, cascadeContext)

  const moveItems = onMove
    ? (
        [
          ["top", moves?.top],
          ["up", moves?.up],
          ["down", moves?.down],
        ] as const
      ).filter((item): item is readonly [MoveDirection, string] => !!item[1])
    : []

  const trigger = useRef<HTMLButtonElement>(null)
  const priorityOrder = onMove ? moves?.priorityOrder : undefined
  const hasMoves = moveItems.length > 0 || !!priorityOrder

  const canToggle =
    !reached && (row.status === "Active" || row.status === "Paused")
  const markable = canMarkDone(row, reached)
  const done = isDoneRow(row)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t("goals.actions.openMenu")}
            data-testid={`goal-row-actions-trigger-${goalId}`}
            ref={trigger}
            size="icon-sm"
            variant="ghost"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            data-testid={`goal-row-edit-${goalId}`}
            disabled={pending}
            onSelect={() => onEdit(goalId)}
          >
            <Pencil />
            {t("goals.actions.edit")}
          </DropdownMenuItem>
          {onShowMaterials && hasMaterialsList(row, reached) ? (
            <DropdownMenuItem
              onSelect={() => onShowMaterials(goalId, trigger.current)}
            >
              <Package />
              {t("goals.actions.materials")}
            </DropdownMenuItem>
          ) : null}
          {/* Memberships are known once the goal and project lists have loaded. */}
          <DropdownMenuItem
            data-testid={`goal-row-add-to-project-${goalId}`}
            disabled={pending || row.projects === undefined}
            onSelect={() => setProjectsOpen(true)}
          >
            <FolderPlus />
            {t("goals.project.addToAnother")}
          </DropdownMenuItem>
          {hasMoves ? <DropdownMenuSeparator /> : null}
          {moveItems.map(([direction, displacedGoalId]) => {
            const Icon = MOVE_ICONS[direction]
            return (
              <DropdownMenuItem
                key={direction}
                onSelect={() => onMove?.(displacedGoalId)}
              >
                <Icon />
                {t(MOVE_LABEL_KEYS[direction])}
              </DropdownMenuItem>
            )
          })}
          {priorityOrder ? (
            <DropdownMenuItem onSelect={() => setPriorityOpen(true)}>
              <ListOrdered />
              {t("goals.actions.moveToPriority")}
            </DropdownMenuItem>
          ) : null}
          {/* Delete brings its own separator; only split the moves from items between them. */}
          {hasMoves && (canToggle || markable || done || projectRemoval) ? (
            <DropdownMenuSeparator />
          ) : null}
          {canToggle && row.status === "Active" ? (
            <DropdownMenuItem
              data-testid={`goal-row-pause-${goalId}`}
              disabled={pending}
              onSelect={() => setStatus("Paused")}
            >
              <Pause />
              {t("goals.actions.pause")}
            </DropdownMenuItem>
          ) : null}
          {canToggle && row.status === "Paused" ? (
            <DropdownMenuItem
              data-testid={`goal-row-resume-${goalId}`}
              disabled={pending}
              onSelect={() => setStatus("Active")}
            >
              <Play />
              {t("goals.actions.resume")}
            </DropdownMenuItem>
          ) : null}
          {markable ? (
            <DropdownMenuItem
              data-testid={`goal-row-mark-done-${goalId}`}
              disabled={pending}
              onSelect={() =>
                void actions.markDone([{ goalId, previousStatus: row.status }])
              }
            >
              <CircleCheck />
              {t("goals.actions.markDone")}
            </DropdownMenuItem>
          ) : null}
          {done ? (
            <DropdownMenuItem
              data-testid={`goal-row-reopen-${goalId}`}
              disabled={pending}
              onSelect={() => void actions.reopen([goalId])}
            >
              <RotateCcw />
              {t("goals.actions.reopen")}
            </DropdownMenuItem>
          ) : null}
          {projectRemoval ? (
            <DropdownMenuItem
              className="whitespace-nowrap"
              data-testid={`goal-row-remove-from-project-${goalId}`}
              disabled={pending || !canRemoveFromProject(projectRemoval, row)}
              onSelect={() => projectRemoval.request([row])}
            >
              <RemovalItemContent
                moves={removalMovesRow(projectRemoval, row)}
              />
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            data-testid={`goal-row-delete-${goalId}`}
            disabled={pending}
            variant="destructive"
            onSelect={() =>
              // A Reached goal is done, so deleting it is routine cleanup: no confirmation.
              reached ? void remove() : setConfirmOpen(true)
            }
          >
            <Trash2 />
            {t("goals.actions.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {priorityOrder ? (
        <MoveToPriorityDialog
          goalId={goalId}
          onMove={(displacedGoalId) => onMove?.(displacedGoalId)}
          onOpenChange={setPriorityOpen}
          open={priorityOpen}
          priorityOrder={priorityOrder}
        />
      ) : null}

      {projectsOpen ? (
        <AddToAnotherProjectDialog
          goal={row}
          onOpenChange={setProjectsOpen}
          projectIds={(row.projects ?? []).map(
            (membership) => membership.projectId
          )}
        />
      ) : null}

      <DeleteGoalDialog
        count={1}
        onConfirm={() =>
          void remove().then((ok) => {
            if (ok) {
              setConfirmOpen(false)
            }
          })
        }
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        pending={pending}
        projectName={projectRemoval?.project.name}
      />
    </>
  )
}

/** "Move to project" when removing re-homes the goal, otherwise "Remove from project". */
function RemovalItemContent({ moves }: { moves: boolean }) {
  const { t } = useTranslation()
  return moves ? (
    <>
      <FolderInput />
      {t("goals.project.moveToProject")}
    </>
  ) : (
    <>
      <FolderMinus />
      {t("goals.project.removeFromProject")}
    </>
  )
}
