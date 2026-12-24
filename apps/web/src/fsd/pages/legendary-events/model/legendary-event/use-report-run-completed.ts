import { useEffect } from "react"

import { useAnalyticsActions } from "@/shared/analytics"

import { rememberLiveRun, rememberRunReported, runMemory } from "./run-memory"

const HOUR_MS = 60 * 60 * 1000

/** Points are reported to the nearest hundred: enough to compare a plan with its result. */
const roundPoints = (points: number | null) =>
  points === null ? null : Math.round(points / 100) * 100

/** What the page shows of the run in progress. */
export interface LiveRunSeen {
  run: number
  endMs: number
  forecastPoints: number | null
  targetPoints: number | null
  tokens: number | null
  syncedAtMs: number | null
}

/**
 * Sends `legendary_event_run_completed` once per run and browser, the first time the event page
 * opens after the run ended with its results known (spec: product-analytics). While the run is live
 * it remembers the forecast, the project target, the token bucket and the sync time, which are gone or
 * changed once the run ends. A browser that can't store that it sent the summary sends none: nothing
 * else would stop the next look from sending it again.
 */
export function useReportRunCompleted({
  eventId,
  live,
  results,
  teamCount,
}: {
  eventId: string
  /** Null between runs, or until the run's synced figures are known. */
  live: LiveRunSeen | null
  /** The ended run's results; null while a run is live, their figures still load, or a few days on. */
  results: { run: number; points: number; targetPoints: number | null } | null
  /** The plan's teams as the ended run's record kept them. */
  teamCount: number
}): void {
  const { captureEvent, isReady } = useAnalyticsActions()
  const { run, endMs, forecastPoints, tokens, syncedAtMs } = live ?? {}
  const liveTarget = live?.targetPoints ?? null
  const { run: endedRun, points, targetPoints } = results ?? {}

  useEffect(() => {
    if (run === undefined || endMs === undefined) return
    rememberLiveRun(
      eventId,
      {
        run,
        endMs,
        forecastPoints: forecastPoints ?? null,
        targetPoints: liveTarget,
        tokens: tokens ?? null,
        syncedAtMs: syncedAtMs ?? null,
      },
      Date.now()
    )
  }, [eventId, run, endMs, forecastPoints, liveTarget, tokens, syncedAtMs])

  useEffect(() => {
    if (endedRun === undefined || points === undefined || !isReady) return
    const nowMs = Date.now()
    const seen = runMemory(eventId, endedRun, nowMs)
    if (seen?.reported) return
    if (!rememberRunReported(eventId, endedRun, nowMs)) return
    captureEvent({
      type: "legendary_event_run_completed",
      eventId,
      run: endedRun,
      points: roundPoints(points) ?? 0,
      targetPoints: roundPoints(targetPoints ?? seen?.targetPoints ?? null),
      forecastPoints: roundPoints(seen?.forecastPoints ?? null),
      tokensLeft: seen?.tokens ?? null,
      hoursLeftAtSync:
        seen?.endMs != null && seen.syncedAtMs !== null
          ? Math.max(0, Math.round((seen.endMs - seen.syncedAtMs) / HOUR_MS))
          : null,
      teamCount,
    })
  }, [
    captureEvent,
    endedRun,
    eventId,
    isReady,
    points,
    targetPoints,
    teamCount,
  ])
}
