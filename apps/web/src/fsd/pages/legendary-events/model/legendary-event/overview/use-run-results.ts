import type {
  LegendaryEvent,
  LegendaryEventLifecycle,
  LegendaryEventSchedule,
} from "@/entities/legendary-event"
import { usePlanningSettings } from "@/entities/planning-setting"
import type { TokenPlanView } from "@/features/legendary-event-tokens"
import type { useEventProjects } from "@/features/project-management"
import { useLocalDataRefreshing } from "@/shared/local-data"
import { usePlayerDataStatus } from "@/shared/player-data-status"

import type { RunHistory } from "../../../lib/run-history"

import type {
  LegendaryEventPageViewModel,
  RunStatusViewModel,
} from "../legendary-event-page.view-model"
import { useReportRunCompleted } from "../use-report-run-completed"
import type { LiveRunSeen } from "../use-report-run-completed"
import type { LastRunViewModel } from "./last-run.view-model"
import {
  plannedRunPoints,
  recordRunDays,
  runResults,
} from "./run-results.view-model"
import type {
  RunResultsTarget,
  RunResultsViewModel,
} from "./run-results.view-model"

/** How long after a run's scheduled end its summary is still sent. */
const RUN_REPORT_DAYS = 5
const DAY_MS = 24 * 60 * 60 * 1000

/** What the page shows of the run in progress; null between runs or until a sync from during the run:
 *  an older one has no token bucket, so its forecast leaves out the tokens held. */
export function liveRunSeen({
  lifecycle,
  currentRun,
  runStatus,
  settingsKnown,
  syncedAtMs,
  targets,
  tokenPlan,
}: {
  lifecycle: LegendaryEventLifecycle
  currentRun: LegendaryEventPageViewModel["runInputs"]["runs"]["currentRun"]
  runStatus: RunStatusViewModel
  /** The account's planning settings are read: until then the plan counts with the defaults. */
  settingsKnown: boolean
  syncedAtMs: number | null | undefined
  targets: readonly RunResultsTarget[]
  tokenPlan: TokenPlanView
}): LiveRunSeen | null {
  if (
    lifecycle.state !== "active" ||
    currentRun === null ||
    runStatus.kind !== "synced" ||
    syncedAtMs == null ||
    syncedAtMs < lifecycle.runStartMs
  ) {
    return null
  }
  const forecast =
    settingsKnown && tokenPlan.kind === "ready"
      ? tokenPlan.forecast?.runs.find((entry) => entry.run === currentRun)
      : undefined
  return {
    run: currentRun,
    endMs: lifecycle.runEndMs,
    // A plan that spends no token forecasts nothing.
    forecastPoints:
      forecast && forecast.tokensUsed > 0 ? forecast.endingPoints : null,
    targetPoints: plannedRunPoints(targets, currentRun),
    tokens: runStatus.tokens?.current ?? null,
    syncedAtMs,
  }
}

/**
 * The ended run to report, or null: between runs, within `RUN_REPORT_DAYS` of the scheduled end of the
 * latest recorded run. The record stops at the last sync during the run, so the points are the synced
 * entry's once a sync from after the end is read. Until that sync arrives or fails there is nothing to
 * report: the summary is sent only once.
 */
export function endedRunReport({
  previous,
  currentRun,
  schedule,
  runStatus,
  syncedAtMs,
  syncFailed,
  nowMs,
}: {
  previous: RunHistory | null
  currentRun: LegendaryEventPageViewModel["runInputs"]["runs"]["currentRun"]
  schedule: LegendaryEventSchedule
  runStatus: RunStatusViewModel
  syncedAtMs: number | null | undefined
  syncFailed: boolean
  nowMs: number
}): { run: number; points: number } | null {
  if (!previous || currentRun !== null) return null
  const days = recordRunDays(schedule, previous)
  if (!days) return null
  const endMs = days.lastMs + 1
  if (nowMs < endMs || nowMs - endMs > RUN_REPORT_DAYS * DAY_MS) return null
  const recorded = { run: previous.run, points: previous.points }
  if (syncedAtMs == null || syncedAtMs < endMs) {
    return syncFailed ? recorded : null
  }
  if (runStatus.kind === "loading") return null
  return runStatus.kind === "synced"
    ? { run: previous.run, points: runStatus.points }
    : recorded
}

/**
 * The results the Overview leads with for a few days after a run (LE audit 4, A1), null the rest of
 * the time. Whatever tab is open, the first look after the run also reports how it went.
 */
export function useRunResults({
  event,
  eventProjects,
  lastRun,
  lifecycle,
  nowMs,
  runs,
  runStatus,
  syncedAtMs,
  tokenPlan,
}: {
  event: LegendaryEvent
  eventProjects: ReturnType<typeof useEventProjects>
  lastRun: LastRunViewModel
  runs: LegendaryEventPageViewModel["runInputs"]["runs"]
  tokenPlan: TokenPlanView
} & Pick<
  LegendaryEventPageViewModel,
  "lifecycle" | "nowMs" | "runStatus" | "syncedAtMs"
>): RunResultsViewModel | null {
  const previous = lastRun.kind === "ready" ? lastRun.previous : null
  const settings = usePlanningSettings()
  const sync = usePlayerDataStatus()
  // A finished sync refreshes the reads one by one: its time can arrive before its event progress.
  const refreshing = useLocalDataRefreshing()
  const projectsKnown = eventProjects.status === "ready"
  const targets = projectsKnown
    ? eventProjects.projects.flatMap(({ project }) =>
        project.target ? [project.target] : []
      )
    : []
  const results = runResults({
    previous,
    currentRun: runs.currentRun,
    nextRun: runs.nextRun,
    targets,
    nowMs,
  })
  // The target comes with the projects: until they are read (or when that failed) the run would go out
  // as one without a plan.
  const ended =
    projectsKnown && !refreshing
      ? endedRunReport({
          previous,
          currentRun: runs.currentRun,
          schedule: event,
          runStatus,
          syncedAtMs,
          syncFailed: sync.status === "error",
          nowMs,
        })
      : null
  useReportRunCompleted({
    eventId: event.id,
    live: refreshing
      ? null
      : liveRunSeen({
          lifecycle,
          currentRun: runs.currentRun,
          runStatus,
          settingsKnown: !settings.loading && !settings.failed,
          syncedAtMs,
          targets,
          tokenPlan,
        }),
    results: ended && {
      ...ended,
      targetPoints: plannedRunPoints(targets, ended.run),
    },
    teamCount: previous?.teamCount ?? 0,
  })
  return results
}
