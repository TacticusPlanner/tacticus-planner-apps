import type { SyntheticEvent } from "react"

import type { Rarity } from "@workspace/game-domain"

import type { GoalStatus } from "@/entities/goal"
import type {
  CascadeTarget,
  GoalDeleteAttainment,
  GoalMenuMoves,
  GoalOverviewMetrics,
  GoalRow,
  useGoalActions,
} from "@/features/goal-planning"
import { levelBookAvailability } from "@/entities/goal-farming"
import type { EstimateOutcome } from "@/entities/goal-farming"
import type { XpBookFigure } from "../../ui/shared/level-requirement-display"
import type { ProjectRemoval } from "../../ui/goals-board/project-removal-flow"
import type { GoalFitView } from "./season-fit-copy"

/** The data a prerequisite pause/resume cascade needs about every goal currently in view, not just
 *  the row being acted on — built once per page render from its full row set (`buildCascadeContext`),
 *  not recomputed per row (see `simplify-goal-status-management`'s design.md). */
export type CascadeContext = {
  statusById: ReadonlyMap<string, GoalStatus>
  dependentCountById: ReadonlyMap<string, number>
}

export function buildCascadeContext(rows: readonly GoalRow[]): CascadeContext {
  const statusById = new Map<string, GoalStatus>()
  const dependentCountById = new Map<string, number>()
  for (const row of rows) {
    statusById.set(row.goalId, row.status)
    for (const dependencyId of row.dependsOn ?? []) {
      dependentCountById.set(
        dependencyId,
        (dependentCountById.get(dependencyId) ?? 0) + 1
      )
    }
  }
  return { statusById, dependentCountById }
}

/** Which of a goal's `dependsOn` prerequisites a pause/resume cascade should also transition to
 *  `targetStatus`: a `Completed`/`Archived` (or unknown) prerequisite is always excluded — a cascade
 *  never reopens a finished goal; pausing further excludes a prerequisite shared by more than one
 *  dependent, resuming does not (see `goal-status-actions`'s "Pausing or resuming a goal cascades to
 *  its prerequisites"). */
export function cascadeTargets(
  dependsOn: readonly string[] | undefined,
  targetStatus: GoalStatus,
  context: CascadeContext | undefined
): string[] {
  if (!dependsOn || dependsOn.length === 0 || !context) return []
  return dependsOn.filter((id) => {
    const status = context.statusById.get(id)
    if (status !== "Active" && status !== "Paused") return false
    if (targetStatus === "Paused") {
      return (context.dependentCountById.get(id) ?? 0) <= 1
    }
    return true
  })
}

/** Pauses/resumes one goal together with its cascade prerequisites — shared by the row menu and the
 *  status chip's quick toggle. */
export function toggleGoalStatus(
  actions: ReturnType<typeof useGoalActions>,
  row: GoalRow,
  next: "Active" | "Paused",
  cascadeContext: CascadeContext | undefined
) {
  const cascade = cascadeTargets(row.dependsOn, next, cascadeContext).map(
    (id) => ({
      goalId: id,
      // cascadeTargets only returns ids whose status cascadeContext knows — the fallback is unreachable.
      previousStatus: cascadeContext?.statusById.get(id) ?? next,
    })
  )
  return actions.setStatus(row.goalId, next, row.status, cascade)
}

export type GoalsListProps = {
  rows: GoalRow[]
  /** Ends the list container's DOM id, which names it in web vitals attribution. Each list of a
   *  grouped page needs its own, so the ids stay unique. */
  idSuffix?: string
  /** The plan's progress estimates are still on their way (nothing computed yet). */
  progressPending?: boolean
  /** The Season fit being shown (goal-season-fit), or in a targeted scope the project deadline fit
   *  (project-deadline-fit); null or absent while Off. */
  seasonFit?: GoalFitView | null
  /** The goal the season cut-off divider sits before, null for none. In a targeted scope it is the
   *  Legendary Event run's start. */
  seasonCutoffGoalId?: string | null
  /** In a targeted scope, the goal the run's end divider sits before, null for none. */
  eventEndCutoffGoalId?: string | null
  actions: ReturnType<typeof useGoalActions>
  /** Ids of the selected goals (the page owns the selection). Absent renders nothing selected. */
  selection?: ReadonlySet<string>
  /** Toggles one goal in the selection. */
  onToggleSelected?: (goalId: string) => void
  /** Every visible row id across all groups — what the header select-all checkbox covers (desktop).
   *  Defaults to this list's own rows. */
  visibleIds?: readonly string[]
  /** Header select-all: selects every visible row, or clears when all are already selected. */
  onSelectAllVisible?: () => void
  /** Mobile-only: whether select mode is active (each card shows a header checkbox). */
  selectActive?: boolean
  /** Whether this list is a reorderable surface at all — true only on project detail (never Goals
   *  Overview). Desktop shows a drag handle on every row whenever this is true; mobile additionally
   *  needs `mobileReorderActive` (add-inline-goal-reprioritize: desktop has no separate reorder mode,
   *  mobile does). */
  reorderEnabled?: boolean
  /** Mobile-only: whether the collapsed, drag-only card mode is currently active. Ignored on desktop. */
  mobileReorderActive?: boolean
  /** Fires once per completed drag with this list's full new row order (goal ids). The caller is
   *  responsible for splicing that into the project's complete priority order and submitting it —
   *  this list only knows its own, possibly filtered/grouped, visible subset. */
  onReorder?: (orderedGoalIds: string[], movedGoalId: string) => void
  /** While true, the drag surface ignores drops — closes the race a second drag could otherwise
   *  cause while the previous drop's reorder mutation is still in flight. */
  reorderPending?: boolean
  /** Row-menu priority moves per goal id (`goalMenuMoves`); a row absent from it offers none. */
  menuMoves?: ReadonlyMap<string, GoalMenuMoves>
  /** A row-menu move: `goalId` takes the position `displacedGoalId` holds. */
  onMenuMove?: (goalId: string, displacedGoalId: string) => void
  /** The goal just moved from its row menu, highlighted briefly so the move can be seen. */
  highlightedGoalId?: string | null
  /** Shift-click on a checkbox: selects the visible goals from the last one toggled through this one. */
  onSelectRange?: (goalId: string) => void
  /** Opens the Edit goal dialog for a goal (the row's Edit action). */
  onEdit?: (goalId: string) => void
  /** Opens a goal's materials list. Absent offers none. */
  onShowMaterials?: (goalId: string, opener: HTMLElement | null) => void
  /** A "Covered by" note's link: shows the covering goal (scroll, flash, focus), or opens it when it
   *  isn't in the list on screen. */
  onJumpToGoal?: (goalId: string) => void
  /** Priority-shared plan estimate per goal id (plan §16 phase 4) — absent, or `null` for a goal
   *  entry, both render as the "—" placeholder (no project selected, non-Rank goal, or blocked). */
  estimates?: ReadonlyMap<string, EstimateOutcome>
  /** Progress + remaining-resource info per goal id (plan §2) — absent renders neither. */
  metrics?: ReadonlyMap<string, GoalOverviewMetrics>
  potentialProgress?: ReadonlyMap<string, number>
  /** Potential progress of each Rank/Ability goal's *level requirement* (owned XP books), keyed by that
   *  goal's id — beside `potentialProgress`, which carries the same goal's material Potential. */
  levelPotentialProgress?: ReadonlyMap<string, number>
  /** Each Rank/Ability goal's own charged level-requirement XP interval, keyed by goal id
   *  (`PlanInsightsResult.levelChargedXpByGoalId`) — paired with `levelPoolXpAvailable` below to show
   *  an available/needed book-equivalent count (show-xp-book-availability-per-goal). */
  levelChargedXp?: ReadonlyMap<string, number>
  /** The shared owned-book pool's raw XP total at each Rank/Ability goal's own turn in priority order,
   *  keyed by goal id (`PlanInsightsResult.levelPoolXpAvailableByGoalId`). */
  levelPoolXpAvailable?: ReadonlyMap<string, number>
  /** The user's selected XP-book rarity and the XP one such book gives, used to express
   *  `levelChargedXp`/`levelPoolXpAvailable` as book-equivalent counts. Absent (or still loading)
   *  renders no book count even when the maps above have entries. */
  xpBook?: SelectedXpBook
  /** Whether each row's target has been reached (attainment-computed) — drives the completed-row
   *  presentation (`goal-list-layout`) and hides pause/resume. Absent renders every row as
   *  not-reached. */
  reachedByGoalId?: ReadonlyMap<string, boolean>
  /** What deleting each row's goal reports about it (analytics only). Absent reports `Unknown`. */
  attainmentByGoalId?: ReadonlyMap<string, GoalDeleteAttainment>
  /** Built once per page render (`buildCascadeContext`) from this list's full, unfiltered row set —
   *  not `rows`, which may be a filtered/grouped subset. Absent disables the cascade entirely. */
  cascadeContext?: CascadeContext
  /** Present while the Goals page is scoped to a project; each row menu then offers removal from it. */
  projectRemoval?: ProjectRemoval
}

/** The props a memoized goal row or card compares to decide whether it must re-render. */
export type RowSliceProps = Pick<
  GoalsListProps,
  | "actions"
  | "estimates"
  | "metrics"
  | "potentialProgress"
  | "levelPotentialProgress"
  | "levelChargedXp"
  | "levelPoolXpAvailable"
  | "xpBook"
  | "onToggleSelected"
  | "onSelectRange"
  | "reachedByGoalId"
  | "attainmentByGoalId"
  | "cascadeContext"
  | "seasonFit"
> & {
  moves: GoalMenuMoves | undefined
  row: GoalRow
  selected: boolean
  dragHandle?: unknown
}

/** Memo comparator for a goal row or card: maps and `actions` are rebuilt on every page render (a
 *  pause/resume rebuilds the cascade context, estimates and `pendingIds` for the whole list), so compare
 *  only this goal's slice of each. Functions other than `onToggleSelected` are omitted on purpose:
 *  `actions`, `onEdit` and `onMenuMove` only act on ids/state read at call time (a move's target is the
 *  compared `moves`). `extra` adds a surface's own scalar props. */
/** Whether a goal's row or card draws a Potential bar, which is what the legend explains. Cards draw
 *  shard bars with no Potential for Ascension, and an Ability card's only one is on its level row. */
export function drawsPotentialBar(
  row: GoalRow,
  {
    metrics,
    potentialProgress,
    levelPotentialProgress,
    reachedByGoalId,
  }: Pick<
    GoalsListProps,
    | "metrics"
    | "potentialProgress"
    | "levelPotentialProgress"
    | "reachedByGoalId"
  >,
  view: "Cards" | "Table"
) {
  if (isReachedRow(row, reachedByGoalId)) return false
  const onProgressBar = potentialProgress?.get(row.goalId) !== undefined
  const onLevelRow =
    !!metrics?.get(row.goalId)?.levelRequirement &&
    levelPotentialProgress?.get(row.goalId) !== undefined
  if (view === "Table") return onProgressBar || onLevelRow
  if (row.goalType === "Ascension") return false
  return onLevelRow || (row.goalType !== "Ability" && onProgressBar)
}

/** Whether the cards keep the progress legend's row: when a card draws a potential bar, and while
 *  the plan is still computing and one of them might, so the grid isn't pushed down when it lands. */
export function reservesProgressLegend(
  rows: readonly GoalRow[],
  props: Pick<
    GoalsListProps,
    | "metrics"
    | "potentialProgress"
    | "levelPotentialProgress"
    | "reachedByGoalId"
    | "progressPending"
  >
): { shown: boolean; reserved: boolean } {
  const shown = rows.some((row) => drawsPotentialBar(row, props, "Cards"))
  const reserved =
    shown ||
    (props.progressPending === true &&
      rows.some((row) => mayDrawPotentialBar(row, props)))
  return { shown, reserved }
}

/** Whether a card could draw a potential bar once the plan lands: not an Ascension card, and an
 *  Ability card only on its level row (kept while its metrics are still unknown). */
function mayDrawPotentialBar(
  row: GoalRow,
  {
    metrics,
    reachedByGoalId,
  }: Pick<GoalsListProps, "metrics" | "reachedByGoalId">
) {
  if (isReachedRow(row, reachedByGoalId) || row.goalType === "Ascension")
    return false
  if (row.goalType !== "Ability") return true
  const goalMetrics = metrics?.get(row.goalId)
  return goalMetrics === undefined || !!goalMetrics.levelRequirement
}

export function sameRowSlice<P extends RowSliceProps>(
  a: P,
  b: P,
  extra: (props: P) => unknown[] = () => []
) {
  const id = a.row.goalId
  if (id !== b.row.goalId || a.row !== b.row) return false
  const scalar = (props: P) => [
    props.selected,
    props.xpBook,
    props.actions.pendingIds.has(id),
    props.onToggleSelected,
    props.onSelectRange,
    props.dragHandle,
    props.moves?.top,
    props.moves?.up,
    props.moves?.down,
    props.moves?.priorityOrder,
    ...extra(props),
  ]
  const perId = (props: P) => [
    props.estimates?.get(id),
    props.metrics?.get(id),
    props.potentialProgress?.get(id),
    props.levelPotentialProgress?.get(id),
    props.levelChargedXp?.get(id),
    props.levelPoolXpAvailable?.get(id),
    props.reachedByGoalId?.get(id),
    props.attainmentByGoalId?.get(id),
    props.seasonFit?.fits.get(id),
    props.seasonFit?.deadlineMs,
    ...(props.seasonFit && "kind" in props.seasonFit
      ? [props.seasonFit.chip, props.seasonFit.endMs]
      : [props.seasonFit?.season, props.seasonFit?.seasonNumber]),
    ...(a.row.dependsOn ?? []).flatMap((dep) => [
      props.cascadeContext?.statusById.get(dep),
      props.cascadeContext?.dependentCountById.get(dep),
    ]),
  ]
  const same = (x: unknown[], y: unknown[]) =>
    x.length === y.length && x.every((value, k) => Object.is(value, y[k]))
  return same(scalar(a), scalar(b)) && same(perId(a), perId(b))
}

/** Whether a row renders as a completed (Reached) row/card — a display state derived from computed
 *  attainment, never the goal's stored status. */
export function isReachedRow(
  row: GoalRow,
  reachedByGoalId: ReadonlyMap<string, boolean> | undefined
): boolean {
  return reachedByGoalId?.get(row.goalId) ?? false
}

/** Whether a goal can be marked done: its target is reached and it is still Active or Paused. */
export function canMarkDone(row: GoalRow, reached: boolean): boolean {
  return reached && isInFlightStatus(row.status)
}

/** Whether the player marked the goal done: listed under the Done status only. */
export function isDoneRow(row: Pick<GoalRow, "status">): boolean {
  return row.status === "Completed"
}

/** The goals of `rows` that marking done would act on, leaving out any with a request in flight. */
export function markDoneTargets(
  rows: readonly GoalRow[],
  reachedByGoalId: ReadonlyMap<string, boolean> | undefined,
  pendingIds: ReadonlySet<string>
): CascadeTarget[] {
  return rows
    .filter(
      (row) =>
        !pendingIds.has(row.goalId) &&
        canMarkDone(row, isReachedRow(row, reachedByGoalId))
    )
    .map((row) => ({ goalId: row.goalId, previousStatus: row.status }))
}

/** The user's selected XP-book rarity and the XP one book of it gives. */
export type SelectedXpBook = { rarity: Rarity; xp: number }

/** The XP-book available/needed figure for a goal's chip (`LevelRequirementLine`), in the
 *  selected rarity; `undefined` when the goal needs no level-up books or no book is known yet. */
export function goalXpBookFigure(
  chargedXp: number | undefined,
  poolXpAvailable: number | undefined,
  xpBook: SelectedXpBook | undefined
): XpBookFigure | undefined {
  if (!xpBook) return undefined
  const { available, needed } = levelBookAvailability(
    chargedXp ?? 0,
    poolXpAvailable ?? 0,
    xpBook.xp
  )
  return needed > 0 ? { available, needed, rarity: xpBook.rarity } : undefined
}

/** Shared classes for the green Reached tint (theme token, so the contrast audit covers it). */
export const REACHED_ROW_CLASS = "bg-success hover:bg-success"

/** Stops activation on an inner control from
 * also bubbling up to the row/card's own "open detail" handler. */
export function stopRowNavigation(event: SyntheticEvent<HTMLElement>): void {
  event.stopPropagation()
}

export function estimateEnergy(estimate: EstimateOutcome | undefined) {
  return estimate && estimate.status !== "Blocked"
    ? estimate.energyTotal
    : undefined
}

export function estimateOnslaughtTokens(estimate: EstimateOutcome | undefined) {
  return estimate && estimate.status !== "Blocked"
    ? estimate.onslaughtTokens
    : undefined
}

export function estimateShopSpend(estimate: EstimateOutcome | undefined) {
  return estimate && estimate.status !== "Blocked"
    ? estimate.shopSpend
    : undefined
}

/** Only an Active/Paused goal occupies an in-flight priority slot — a historical (Completed/Archived)
 *  row can be visible in the same sorted list, but has nothing to reorder (see `spliceGoalOrder`). */
export function isInFlightStatus(status: string) {
  return status === "Active" || status === "Paused"
}
