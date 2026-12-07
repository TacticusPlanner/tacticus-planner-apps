import { holdsGlobalPosition } from "@/entities/goal"
import type { GoalSortValue } from "@/entities/goal"
import { goalRaidDuration } from "@/entities/goal-farming"
import type { EstimateOutcome } from "@/entities/goal-farming"

import { goalProgressRatio } from "../attainment/goal-progress"
import type { GoalProgress } from "../attainment/goal-progress"
import type { GoalRow } from "./types"
import { firstDifference } from "@/shared/lib"

/**
 * The Goals page's one order (spec: `goals-navigation`): goals that hold a position in the global
 * order (Active/Paused) by that position, then every other goal (reached, completed, archived), most
 * recently updated first. The Finish date sort (`orderRowsByFinishDate`) reorders this list.
 */
export function orderRowsByGlobalPriority(rows: readonly GoalRow[]): GoalRow[] {
  return rows.toSorted((left, right) => {
    const leftHeld = holdsGlobalPosition(left)
    const rightHeld = holdsGlobalPosition(right)
    if (leftHeld !== rightHeld) return leftHeld ? -1 : 1
    if (leftHeld) {
      return (
        (left.priority ?? Number.MAX_SAFE_INTEGER) -
        (right.priority ?? Number.MAX_SAFE_INTEGER)
      )
    }
    return right.updatedAt.localeCompare(left.updatedAt)
  })
}

/**
 * The Finish date sort: rows with an estimated finish date in the priority plan, soonest first,
 * then the rest (blocked, reached or not estimated yet) in their incoming order. Ties keep the
 * incoming (priority) order, so pass rows already in priority order.
 */
export function orderRowsByFinishDate(
  rows: readonly GoalRow[],
  finishDays: ReadonlyMap<string, { days?: number }>
): GoalRow[] {
  return orderRowsByKey(rows, (row) => finishDays.get(row.goalId)?.days)
}

/**
 * The Quickest to finish sort (value `duration`): rows by their days of raids once they start getting energy (first raid day →
 * done, `goalRaidDuration`), shortest first, then the rest (no raids, blocked, reached or not
 * estimated yet) in their incoming order. Ties keep the incoming (priority) order.
 */
export function orderRowsByDuration(
  rows: readonly GoalRow[],
  durationOf: (goalId: string) => number | undefined
): GoalRow[] {
  return orderRowsByKey(rows, (row) => durationOf(row.goalId))
}

/**
 * The Closest to done sort: rows by the progress ratio their card shows (0–1), highest first, then
 * the rest (reached, or no progress to show yet) in their incoming order. `progressOf` returns
 * `null` or `undefined` for a row that belongs in that tail. Ties keep the incoming (priority) order.
 */
export function orderRowsByProgress(
  rows: readonly GoalRow[],
  progressOf: (goalId: string) => number | null | undefined
): GoalRow[] {
  return orderRowsByKey(rows, (row) => {
    const ratio = progressOf(row.goalId)
    return ratio === null || ratio === undefined ? undefined : -ratio
  })
}

/**
 * The Goals list in the picked Sort. Pass rows already in priority order (`orderRowsByGlobalPriority`):
 * every sort keeps it on ties and for the goals it puts last.
 */
export function orderRowsBySort(
  rows: readonly GoalRow[],
  sort: GoalSortValue,
  sources: {
    estimates: ReadonlyMap<string, EstimateOutcome>
    progressOf: (goalId: string) => GoalProgress | undefined
    isReached: (goalId: string) => boolean
  }
): GoalRow[] {
  switch (sort) {
    case "finishDate": {
      return orderRowsByFinishDate(rows, sources.estimates)
    }
    case "duration": {
      return orderRowsByDuration(rows, (goalId) =>
        goalRaidDuration(sources.estimates.get(goalId))
      )
    }
    case "progress": {
      return orderRowsByProgress(rows, (goalId) => {
        const progress = sources.progressOf(goalId)
        return progress && !sources.isReached(goalId)
          ? goalProgressRatio(progress)
          : null
      })
    }
    case "priority": {
      return [...rows]
    }
  }
}

/** Ascending by `keyOf`, rows without a key last; ties and keyless rows keep their incoming order. */
function orderRowsByKey(
  rows: readonly GoalRow[],
  keyOf: (row: GoalRow) => number | undefined
): GoalRow[] {
  return rows
    .map((row, index) => ({ row, index, key: keyOf(row) }))
    .toSorted((left, right) => {
      if (left.key === undefined || right.key === undefined) {
        if (left.key !== right.key) return left.key === undefined ? 1 : -1
        return left.index - right.index
      }
      return firstDifference(left.key - right.key, left.index - right.index)
    })
    .map((entry) => entry.row)
}
