import { Fragment } from "react"
import { cn } from "@workspace/ui/lib/utils"

import { useGoalCatalog } from "@/features/goal-planning"
import { SORTABLE_ITEM_GROUP, SortableList } from "@/shared/ui"
import type { SortableRenderProps } from "@/shared/ui"
import {
  ProgressExplainer,
  ProgressLegend,
} from "../shared/goal-progress-visuals"
import { GoalCard } from "./goal-card"
import {
  isReachedRow,
  REACHED_ROW_CLASS,
  reservesProgressLegend,
} from "../../model/goals-board/goal-row-utils"
import type { GoalsListProps } from "../../model/goals-board/goal-row-utils"
import {
  goalFitOffset,
  SEASON_FIT_CARD_ACCENT,
} from "../../model/goals-board/season-fit-copy"
import { SeasonCutoffItem } from "./season-fit-ui"

const EMPTY_SELECTION: ReadonlySet<string> = new Set()

/** Columns at least 380px wide (or the full width, when narrower) filling the row. */
const GRID_CLASS =
  "grid grid-cols-[repeat(auto-fill,minmax(min(23.75rem,100%),1fr))] items-stretch gap-3"

/**
 * The goal cards grid, the same component on every platform (goal-list-layout: "Goal cards share one
 * layout on every platform"). Checkboxes appear only in select mode (the toolbar's Select goals),
 * and below the mobile breakpoint the grid collapses to one column and reordering happens in the
 * separate reorder mode instead of through an inline handle.
 */
export function GoalsCards({
  isMobile,
  rows,
  idSuffix = "",
  actions,
  estimates,
  metrics,
  potentialProgress,
  onEdit,
  onShowMaterials,
  onReorder,
  reorderEnabled = false,
  reorderPending = false,
  menuMoves,
  onMenuMove,
  highlightedGoalId,
  onJumpToGoal,
  levelPotentialProgress,
  levelChargedXp,
  levelPoolXpAvailable,
  xpBook,
  reachedByGoalId,
  attainmentByGoalId,
  cascadeContext,
  projectRemoval,
  selection = EMPTY_SELECTION,
  onToggleSelected,
  onSelectRange,
  selectActive = false,
  seasonFit,
  seasonCutoffGoalId,
  eventEndCutoffGoalId,
  progressPending,
}: GoalsListProps & { isMobile: boolean }) {
  const { getEntityName } = useGoalCatalog()
  const legend = reservesProgressLegend(rows, {
    metrics,
    potentialProgress,
    levelPotentialProgress,
    reachedByGoalId,
    progressPending,
  })

  const positions = new Map(
    rows.map((row, index) => [row.goalId, index + 1] as const)
  )

  const renderCard = (
    row: (typeof rows)[number],
    sortable?: SortableRenderProps
  ) => {
    const reached = isReachedRow(row, reachedByGoalId)
    const fitOffset = goalFitOffset(seasonFit, row.goalId)
    return (
      <Fragment key={row.goalId}>
        {seasonFit && seasonCutoffGoalId === row.goalId ? (
          <SeasonCutoffItem goalId={row.goalId} seasonFit={seasonFit} />
        ) : null}
        {seasonFit && eventEndCutoffGoalId === row.goalId ? (
          <SeasonCutoffItem
            edge="end"
            goalId={row.goalId}
            seasonFit={seasonFit}
          />
        ) : null}
        <li
          className={cn(
            SORTABLE_ITEM_GROUP,
            "flex min-w-0 flex-col gap-2.5 rounded-2xl border bg-card p-3 text-sm shadow-xs transition-colors duration-700 focus-visible:outline-2 focus-visible:outline-ring data-dragging:relative data-dragging:z-10 data-dragging:border-ring data-dragging:shadow-lg data-just-moved:bg-accent",
            reached && REACHED_ROW_CLASS,
            fitOffset !== undefined && SEASON_FIT_CARD_ACCENT[fitOffset]
          )}
          data-dragging={sortable?.isDragging || undefined}
          data-goal-id={row.goalId}
          data-just-moved={highlightedGoalId === row.goalId || undefined}
          data-reached={reached || undefined}
          data-season-fit={fitOffset}
          data-testid="goal-row"
          // Web vitals attribution stops at a card's long class list before it reaches the list's
          // id, so each card needs its own; by position, as a goal's id must not reach analytics.
          id={`goal-card${idSuffix}-${positions.get(row.goalId)}`}
          tabIndex={-1}
          ref={sortable?.setNodeRef}
          style={sortable?.style}
        >
          <GoalCard
            actions={actions}
            cascadeContext={cascadeContext}
            dragHandle={sortable?.dragHandle}
            estimates={estimates}
            levelChargedXp={levelChargedXp}
            levelPoolXpAvailable={levelPoolXpAvailable}
            levelPotentialProgress={levelPotentialProgress}
            metrics={metrics}
            moves={menuMoves?.get(row.goalId)}
            onEdit={onEdit}
            onShowMaterials={onShowMaterials}
            onJumpToGoal={onJumpToGoal}
            onMenuMove={onMenuMove}
            onToggleSelected={onToggleSelected}
            onSelectRange={onSelectRange}
            potentialProgress={potentialProgress}
            projectRemoval={projectRemoval}
            attainmentByGoalId={attainmentByGoalId}
            reachedByGoalId={reachedByGoalId}
            row={row}
            seasonFit={seasonFit}
            selected={selection.has(row.goalId)}
            showCheckbox={selectActive}
            showDragHandle={!isMobile && reorderEnabled}
            xpBook={xpBook}
          />
        </li>
      </Fragment>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Held (hidden) while the plan computes, so the cards don't move down when it lands. */}
      {legend.reserved ? (
        <div
          aria-hidden={legend.shown ? undefined : true}
          className={cn(
            "flex items-center gap-1",
            !legend.shown && "invisible"
          )}
        >
          <ProgressLegend />
          {/* The list's one "i"; a phone's cards keep their own footer explanation. */}
          {isMobile ? null : <ProgressExplainer />}
        </div>
      ) : null}
      <ul
        className={GRID_CLASS}
        data-testid="goals-list-cards"
        id={`goals-list-cards${idSuffix}`}
      >
        {/* Phones reorder in their own mode, so nothing here could start a drag. */}
        {isMobile ? (
          rows.map((row) => renderCard(row))
        ) : (
          <SortableList
            disabled={reorderPending || !reorderEnabled}
            getId={(row) => row.goalId}
            getLabel={(id) => {
              const row = rows.find((item) => item.goalId === id)
              return row ? getEntityName(row.entityType, row.entityId) : ""
            }}
            items={rows}
            onReorder={(orderedIds, movedId) =>
              onReorder?.(orderedIds, movedId)
            }
            strategy="grid"
            renderItem={renderCard}
          />
        )}
      </ul>
    </div>
  )
}
