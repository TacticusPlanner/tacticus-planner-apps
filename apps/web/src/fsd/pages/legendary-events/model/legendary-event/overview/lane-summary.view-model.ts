import { objectiveClearedCounts } from "@/entities/legendary-event"
import type {
  LaneProgressView,
  PotentialCellState,
} from "@/entities/legendary-event"

import type { LanePotentialViewModel } from "../lane-potential.view-model"

/** What the lane summary shows: the synced figures, or a preview of the roster's potential. */
export type LaneSummaryMode = "now" | "potential"

/** One lane summary row's figures. */
export interface LaneSummaryFigures {
  /** Points the row reads: earned now, or earned plus what the roster can still reach. */
  points: number
  maxPoints: number
  /** `points` of `maxPoints`, 0..100, rounded down so 100% means every point. */
  percent: number
  /** Earned points of the maximum, 0..100: the bar's solid part in either mode. */
  earnedPercent: number
  /** Battles with every cell cleared (synced; the potential never counts a battle as full). */
  fullyCleared: number
  /** Per objective in catalog order: battles cleared now, or cleared or within reach. */
  objectiveCounts: number[]
  /** Synced per-objective counts, for the bars' solid part in potential mode. */
  syncedObjectiveCounts: number[]
}

const REACHABLE: ReadonlySet<PotentialCellState> = new Set([
  "cleared",
  "teams",
  "roster",
])

const percentOf = (value: number, max: number) =>
  max > 0 ? Math.min(100, (value / max) * 100) : 0

/**
 * A lane summary row's figures (spec: the Overview tab summarises the event). In `potential`
 * mode the points add the roster potential's points left (as the lane overview's reach line
 * reads them) and each objective counts the battles cleared or within the roster's or a saved
 * team's reach; without a ready potential the row falls back to the synced figures.
 */
export function laneSummaryFigures(
  progress: LaneProgressView,
  objectiveCount: number,
  mode: LaneSummaryMode,
  potential: LanePotentialViewModel | undefined
): LaneSummaryFigures {
  const synced = objectiveClearedCounts(progress, objectiveCount)
  const earnedPercent = percentOf(progress.pointsEarned, progress.maxPoints)
  const base = {
    maxPoints: progress.maxPoints,
    earnedPercent,
    fullyCleared: progress.completeBattles,
    syncedObjectiveCounts: synced,
  }
  if (mode === "potential" && potential?.kind === "ready") {
    const points = Math.min(
      progress.maxPoints,
      progress.pointsEarned + potential.potential.pointsLeft
    )
    return {
      ...base,
      points,
      percent: Math.floor(percentOf(points, progress.maxPoints)),
      objectiveCounts: synced.map((count, objective) =>
        Math.max(
          count,
          potential.cells.filter((battle) =>
            REACHABLE.has(battle[objective + 1] ?? "out")
          ).length
        )
      ),
    }
  }
  return {
    ...base,
    points: progress.pointsEarned,
    percent: Math.floor(earnedPercent),
    objectiveCounts: synced,
  }
}
