import {
  LEGENDARY_EVENT_RUN_DURATION_MS,
  legendaryEventRunDates,
} from "@/entities/legendary-event"
import type {
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  LegendaryEventSchedule,
} from "@/entities/legendary-event"
import type { Progression } from "@workspace/game-domain"

import type { RunHistory } from "../../../lib/run-history"

/** How long after a run's last synced progress the Overview leads with its results. */
const RUN_RESULTS_DAYS = 5
const DAY_MS = 24 * 60 * 60 * 1000

/** A project's event target as the results compare against it (A2 stores run and points). */
export interface RunResultsTarget {
  run: number | null
  points: number | null
}

/** The Overview's results card (LE audit 4, A1 and A3): the run just played, its points against
 *  the planned target, and the run to plan next. */
export interface RunResultsViewModel {
  run: LegendaryEventRun
  /** ISO 8601 UTC of the run's last synced progress. */
  progressAt: string
  points: number
  /** The planned points for this run (a wizard project's target), with how it went. */
  target: { points: number; reached: boolean; gap: number } | null
  /** The next run to plan, null after run 3. */
  nextRun: LegendaryEventRun | null
}

/** The points planned for a run: the first target that names it with points, null without one. */
export function plannedRunPoints(
  targets: readonly RunResultsTarget[],
  run: number
): number | null {
  return (
    targets.find((target) => target.run === run && target.points !== null)
      ?.points ?? null
  )
}

/**
 * The results card to show, or null: only between runs (no run in progress), for the latest
 * recorded run, within `RUN_RESULTS_DAYS` of its last progress. The target is the first event
 * project whose target names this run with points.
 */
export function runResults({
  previous,
  currentRun,
  nextRun,
  targets,
  nowMs,
}: {
  previous: RunHistory | null
  currentRun: LegendaryEventRun | null
  nextRun: LegendaryEventRun | null
  targets: readonly RunResultsTarget[]
  nowMs: number
}): RunResultsViewModel | null {
  if (!previous || currentRun !== null) return null
  const at = Date.parse(previous.progressAt)
  if (!Number.isFinite(at) || nowMs - at > RUN_RESULTS_DAYS * DAY_MS) {
    return null
  }
  const planned = plannedRunPoints(targets, previous.run)
  return {
    run: previous.run,
    progressAt: previous.progressAt,
    points: previous.points,
    target:
      planned === null
        ? null
        : {
            points: planned,
            reached: previous.points >= planned,
            gap: Math.abs(planned - previous.points),
          },
    nextRun: nextRun !== null && nextRun > previous.run ? nextRun : null,
  }
}

/**
 * The days a recorded run was played (LE audit 4, A3): its announced start through the day before
 * its end (a run ends at 00:00 UTC, so that day is not playable). Null when the record's progress
 * does not fall between that run's start and the next run's start in this schedule (another cycle
 * of the event) or the start is only estimated; the card then shows the sync date.
 */
export function recordRunDays(
  schedule: LegendaryEventSchedule,
  history: Pick<RunHistory, "run" | "progressAt">
): { firstMs: number; lastMs: number } | null {
  const { starts } = legendaryEventRunDates(schedule)
  const start = starts[history.run - 1]
  if (!start || start.estimated || start.startMs === null) return null
  const endMs = start.startMs + LEGENDARY_EVENT_RUN_DURATION_MS
  // Players often sync after the run ends to capture the final results, so the record may come
  // any time before the next run starts.
  const untilMs = starts[history.run]?.startMs ?? Number.POSITIVE_INFINITY
  const at = Date.parse(history.progressAt)
  if (Number.isNaN(at) || at < start.startMs || at >= untilMs) return null
  return { firstMs: start.startMs, lastMs: endMs - 1 }
}

/** The event unit's synced progression (the results card's "Now at"), undefined when not owned. */
export function rosterProgression(
  roster: readonly LegendaryEventRosterUnit[] | undefined,
  unitId: string
): Progression | undefined {
  const unit = roster?.find((entry) => entry.unitId === unitId)
  // The synced field is the progression step itself ("Legendary:RedThreeStars"), not a number.
  return unit?.progressionIndex
}
