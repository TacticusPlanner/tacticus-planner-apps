import type {
  ActiveSeasonFit,
  NextEventFit,
  ProjectDeadlineFit,
} from "@/features/goal-planning"

import type { GoalFitView } from "./season-fit-copy"

/**
 * What the list measures goals against: the scoped project's deadline while it is on, otherwise the
 * next Legendary Event run or the season the Season fit select names. Null when nothing is measured,
 * including while that deadline or the estimates load. The chips name each run ("LE · Uthar").
 */
export function goalFitView({
  seasonFit,
  deadlineFit,
  deadlineChip,
  nextEvent,
  nextEventChip,
}: {
  seasonFit: ActiveSeasonFit | null
  deadlineFit: ProjectDeadlineFit
  deadlineChip: string
  nextEvent: NextEventFit
  nextEventChip: string
}): GoalFitView | null {
  if (deadlineFit.status === "ready") {
    return {
      kind: "deadline",
      chip: deadlineChip,
      deadlineMs: deadlineFit.deadline.deadlineMs,
      endMs: deadlineFit.deadline.endMs,
      fits: deadlineFit.byGoalId,
    }
  }
  if (deadlineFit.status !== "off") return null
  if (nextEvent.run && nextEvent.fits) {
    return {
      kind: "deadline",
      chip: nextEventChip,
      deadlineMs: nextEvent.run.startMs,
      endMs: nextEvent.run.endMs,
      fits: nextEvent.fits,
    }
  }
  return seasonFit
}
