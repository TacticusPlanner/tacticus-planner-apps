import type { GoalProgress } from "@/features/goal-planning"

/** How a goal's materials are covered, for the green "Materials ready" bar (UserJot REQ-244):
 *  - `"plan"`: a Rank, Ability or Ascension goal whose plan Potential reaches 100% while its actual
 *    progress hasn't. The Potential comes from the priority-ordered inventory allocation, so this
 *    means "covered after higher-priority goals took their share".
 *  - `"unlock"`: an Unlock goal for a unit not owned yet, with enough shards to unlock it now.
 *  - `null`: anything else, including a level requirement (XP books, not materials) and a Paused
 *    goal, which has no Potential. */
export type GoalMaterialsReady = "plan" | "unlock" | null

export function goalMaterialsReady(
  progress: GoalProgress,
  potentialRatio: number | undefined
): GoalMaterialsReady {
  switch (progress.kind) {
    case "Rank":
    case "Ability":
    case "Ascension": {
      return potentialRatio !== undefined &&
        potentialRatio >= 1 &&
        progress.ratio < 1
        ? "plan"
        : null
    }
    case "Unlock": {
      return progress.ratio !== null && progress.ratio >= 1 ? "unlock" : null
    }
    default: {
      return null
    }
  }
}
