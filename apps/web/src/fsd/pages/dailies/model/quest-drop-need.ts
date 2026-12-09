import type {
  DailyRaidGoalViewModel,
  DailyRaidsViewModel,
} from "@/features/daily-raids"

/** The player's goal need for one quest drop: have / need and the goals needing it, by priority. */
export type QuestDropNeed =
  | { status: "loading" }
  | { status: "error" }
  | { status: "none" }
  | {
      status: "need"
      have: number
      need: number
      goals: DailyRaidGoalViewModel[]
    }

/**
 * A drop's need over the player's active goals, read from the goal-farming run the Raids tab plans:
 * its have / need totals for the material, and every goal needing it, by priority.
 */
export function questDropNeed(
  raids: DailyRaidsViewModel,
  upgradeId: string
): QuestDropNeed {
  if (raids.status === "loading") return { status: "loading" }
  if (raids.status === "error") return { status: "error" }
  if (raids.status !== "ready") return { status: "none" }
  const totals = raids.resourceTotals.get(upgradeId)
  if (!totals || totals.target <= totals.owned) return { status: "none" }
  const goals = [...raids.goalsById.values()]
    .filter((goal) =>
      raids.resourceUrgencyByGoalAndResource.has(`${goal.goalId}:${upgradeId}`)
    )
    .toSorted((a, b) => a.priority - b.priority)
  return { status: "need", have: totals.owned, need: totals.target, goals }
}
