import { useMemo } from "react"

import {
  nextAnnouncedLegendaryEventRun,
  useLegendaryEvents,
} from "@/entities/legendary-event"
import type { AnnouncedLegendaryEventRun } from "@/entities/legendary-event"
import type { EstimateOutcome } from "@/entities/goal-farming"

import type { GoalRow } from "../shared/types"
import { computeDeadlineFits } from "./deadline-fit"
import type { DeadlineGoalFit } from "./deadline-fit"

/** The Season fit select's Next Legendary Event option (goal-season-fit). */
export type NextEventFit = {
  /** `ready` once the catalog is read, so a null `run` then means none is announced. */
  status: "loading" | "error" | "ready"
  run: AnnouncedLegendaryEventRun | null
  /** Each eligible goal's fit against `run`; null while the option is not chosen, no run is announced
   *  or the estimates load. */
  fits: ReadonlyMap<string, DeadlineGoalFit> | null
}

/**
 * Goals measured against the next announced Legendary Event run of any event, by the project deadline's
 * rule. `estimates` are the global-plan estimates, undefined while they load.
 */
export function useNextEventFit(
  chosen: boolean,
  rows: readonly GoalRow[],
  estimates: ReadonlyMap<string, EstimateOutcome> | undefined,
  reachedByGoalId: ReadonlyMap<string, boolean>
): NextEventFit {
  const events = useLegendaryEvents()
  const run = useMemo(
    () =>
      events.status === "ready"
        ? nextAnnouncedLegendaryEventRun(events.data, events.nowMs)
        : null,
    [events]
  )
  const startMs = run?.startMs
  const endMs = run?.endMs
  // Keyed on the run's instants, not on `run`, which is rebuilt as the minute clock moves.
  const fits = useMemo(
    () =>
      chosen && estimates && startMs !== undefined && endMs !== undefined
        ? computeDeadlineFits(rows, estimates, reachedByGoalId, {
            deadlineMs: startMs,
            endMs,
          })
        : null,
    [chosen, rows, estimates, reachedByGoalId, startMs, endMs]
  )
  return { status: events.status, run, fits }
}
