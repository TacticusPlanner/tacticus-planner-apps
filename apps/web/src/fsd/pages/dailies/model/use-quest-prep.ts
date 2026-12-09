import { useMemo } from "react"
import { rankIndex } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"

import { useCreateGoalLauncher, useGlobalGoalPlan } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"
import type {
  QuestPrepFarming,
  QuestPrepView,
  QuestRankUp,
  QuestScheduleEntry,
} from "@/features/quest-event"
import { useUpgradeFarmingDays } from "@/features/upgrade-farming"
import { useAnalyticsActions } from "@/shared/analytics"

type PlanState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; unsynced: boolean; rankUps: () => QuestRankUp[] }

/** The date a prep chain should be ready by: the run's start, or its end while it runs. */
export function prepDeadline(
  run: Pick<QuestScheduleEntry, "startUtc" | "endUtc" | "status"> | undefined
): { date: string; kind: "start" | "end" } | null {
  if (!run || run.status === "past") return null
  return run.status === "live"
    ? { date: run.endUtc.slice(0, 10), kind: "end" }
    : { date: run.startUtc.slice(0, 10), kind: "start" }
}

/** The in-flight Rank goal of the unit that already reaches the rank-up's rank, if any. */
export function existingRankGoal(
  goals: readonly GoalDetail[],
  rankUp: Pick<QuestRankUp, "unitId" | "rank">
): string | null {
  const target = rankIndex(rankUp.rank)
  return (
    goals.find(
      (goal) =>
        goal.entityId === rankUp.unitId &&
        goal.goalType === "Rank" &&
        (goal.config.rank?.end ?? -1) >= target
    )?.goalId ?? null
  )
}

/**
 * The Quest prep list's state and actions (Quest rework, item 2): the plan's rank-ups (hidden
 * without a synced roster), each chain's farming days from the shared estimator, the deadline from
 * the shown quest's run, and Add goal (the shared goal sheet, prefilled with a Rank goal) or Open
 * goal. `allClear` says every estimated battle already clears.
 */
export function useQuestPrep({
  plan,
  heroId,
  run,
  allClear,
  onOpenGoal,
}: {
  plan: PlanState
  heroId: string | null
  run: QuestScheduleEntry | undefined
  allClear: boolean
  onOpenGoal: (goalId: string) => void
}) {
  const farming = useUpgradeFarmingDays()
  const goals = useGlobalGoalPlan().inFlight
  const launchCreateGoal = useCreateGoalLauncher()
  const { captureEvent } = useAnalyticsActions()
  const rankUps = useMemo(
    () => (plan.status === "ready" && !plan.unsynced ? plan.rankUps() : null),
    [plan]
  )
  const view: QuestPrepView =
    plan.status === "loading"
      ? { status: "loading" }
      : rankUps === null
        ? { status: "hidden" }
        : {
            status: "ready",
            rankUps,
            allClear,
            deadline: prepDeadline(run),
          }
  const farmingOf = (rankUp: QuestRankUp): QuestPrepFarming => {
    if (farming.status === "loading") return "pending"
    if (farming.status !== "ready") return null
    return farming.estimate({
      unitId: rankUp.unitId,
      from: {
        unitId: rankUp.unitId as UnitId,
        rank: rankUp.from.rank,
        progressionIndex: rankUp.from.progressionIndex,
      },
      rankEnd: rankUp.rank,
    })
  }
  const track = (unitId: string, action: "open" | "create") => {
    if (heroId)
      captureEvent({
        type: "quest_goal_opened",
        heroId,
        action,
        source: "prep",
        unitId,
      })
  }
  return {
    view,
    farmingOf,
    goalOf: (rankUp: QuestRankUp) => existingRankGoal(goals, rankUp),
    onAddGoal: (rankUp: QuestRankUp) => {
      launchCreateGoal({
        entityType: "Character",
        entityId: rankUp.unitId as UnitId,
        goalType: "Rank",
        rankEnd: rankUp.rank,
      })
      track(rankUp.unitId, "create")
    },
    onOpenGoal: (goalId: string) => {
      const goal = goals.find((entry) => entry.goalId === goalId)
      onOpenGoal(goalId)
      if (goal) track(goal.entityId, "open")
    },
  }
}
