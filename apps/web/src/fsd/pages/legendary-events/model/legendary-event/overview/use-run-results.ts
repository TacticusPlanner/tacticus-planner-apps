import type { LegendaryEventLifecycle } from "@/entities/legendary-event"
import type { TokenPlanView } from "@/features/legendary-event-tokens"
import type { useEventProjects } from "@/features/project-management"

import type {
  LegendaryEventPageViewModel,
  RunStatusViewModel,
} from "../legendary-event-page.view-model"
import { useReportRunCompleted } from "../use-report-run-completed"
import type { LiveRunSeen } from "../use-report-run-completed"
import type { LastRunViewModel } from "./last-run.view-model"
import { runResults } from "./run-results.view-model"
import type { RunResultsViewModel } from "./run-results.view-model"

/** What the page shows of the run in progress; null between runs or until its status is synced. */
export function liveRunSeen({
  lifecycle,
  currentRun,
  runStatus,
  syncedAtMs,
  tokenPlan,
}: {
  lifecycle: LegendaryEventLifecycle
  currentRun: LegendaryEventPageViewModel["runInputs"]["runs"]["currentRun"]
  runStatus: RunStatusViewModel
  syncedAtMs: number | null | undefined
  tokenPlan: TokenPlanView
}): LiveRunSeen | null {
  if (
    lifecycle.state !== "active" ||
    currentRun === null ||
    runStatus.kind !== "synced"
  ) {
    return null
  }
  const forecast =
    tokenPlan.kind === "ready"
      ? tokenPlan.forecast?.runs.find((entry) => entry.run === currentRun)
      : undefined
  return {
    run: currentRun,
    endMs: lifecycle.runEndMs,
    // A plan that spends no token forecasts nothing.
    forecastPoints:
      forecast && forecast.tokensUsed > 0 ? forecast.endingPoints : null,
    tokens: runStatus.tokens?.current ?? null,
    syncedAtMs: syncedAtMs ?? null,
  }
}

/**
 * The results the Overview leads with for a few days after a run (LE audit 4, A1), null the rest of
 * the time. Whatever tab is open, the first look at them reports how the run went.
 */
export function useRunResults({
  eventId,
  eventProjects,
  lastRun,
  lifecycle,
  nowMs,
  runs,
  runStatus,
  syncedAtMs,
  tokenPlan,
}: {
  eventId: string
  eventProjects: ReturnType<typeof useEventProjects>
  lastRun: LastRunViewModel
  runs: LegendaryEventPageViewModel["runInputs"]["runs"]
  tokenPlan: TokenPlanView
} & Pick<
  LegendaryEventPageViewModel,
  "lifecycle" | "nowMs" | "runStatus" | "syncedAtMs"
>): RunResultsViewModel | null {
  const previous = lastRun.kind === "ready" ? lastRun.previous : null
  const results = runResults({
    previous,
    currentRun: runs.currentRun,
    nextRun: runs.nextRun,
    targets:
      eventProjects.status === "ready"
        ? eventProjects.projects.flatMap(({ project }) =>
            project.target ? [project.target] : []
          )
        : [],
    nowMs,
  })
  useReportRunCompleted({
    eventId,
    live: liveRunSeen({
      lifecycle,
      currentRun: runs.currentRun,
      runStatus,
      syncedAtMs,
      tokenPlan,
    }),
    // The target comes with the projects: without them it would read as a run without a plan.
    results:
      results && eventProjects.status !== "loading"
        ? {
            run: results.run,
            points: results.points,
            targetPoints: results.target?.points ?? null,
          }
        : null,
    teamCount: previous?.teamCount ?? 0,
    nowMs,
  })
  return results
}
