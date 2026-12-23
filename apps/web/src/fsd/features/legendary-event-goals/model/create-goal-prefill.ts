import { progressionIndex, rankIndex } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"

import type { CreateGoalPrefill } from "@/entities/goal"
import type {
  LeaderboardOwnership,
  LegendaryEventGoalRef,
  LegendaryEventGoalTarget,
  UpgradeStep,
} from "@/entities/legendary-event"

/** The goal type a launch preselects, as the `legendary_event_create_goal_opened` event logs it. */
export type PrefillGoalType = "Unlock" | "Ascension" | "Rank" | null

/** A leaderboard row's Create goal (spec `goal-creation-entry-points`): a locked unit opens with
 *  Unlock; an owned unit, or one whose ownership is unknown, opens with no goal type. */
export function leaderboardRowPrefill(
  unitId: string,
  ownership: LeaderboardOwnership
): CreateGoalPrefill {
  const entity = {
    entityType: "Character",
    entityId: unitId as UnitId,
  } as const
  return ownership === "locked" ? { ...entity, goalType: "Unlock" } : entity
}

/** An Upgrade impact row's Create goal: the step's goal type and target, with no project context. */
export function upgradeStepPrefill(
  unitId: string,
  step: UpgradeStep
): CreateGoalPrefill {
  const entity = {
    entityType: "Character",
    entityId: unitId as UnitId,
  } as const
  switch (step.kind) {
    case "unlock":
      return { ...entity, goalType: "Unlock" }
    case "ascension":
      return {
        ...entity,
        goalType: "Ascension",
        requiredProgression: step.progression,
      }
    case "rank":
      return { ...entity, goalType: "Rank", rankEnd: step.rank }
  }
}

export function prefillGoalType(prefill: CreateGoalPrefill): PrefillGoalType {
  // Legendary Event entry points never launch an Upgrade goal.
  return "goalType" in prefill && prefill.goalType !== "Upgrade"
    ? prefill.goalType
    : null
}

/** The unit's Active goal that covers the step (its target is at or beyond it), or undefined: the one
 *  that ends closest to the step when several do. */
export function stepGoal(
  step: UpgradeStep,
  target: LegendaryEventGoalTarget | undefined
): LegendaryEventGoalRef | undefined {
  const goals = target?.goals ?? []
  switch (step.kind) {
    case "unlock":
      // Any preview goal of a locked unit unlocks it first.
      return goals.find((goal) => goal.kind === "Unlock") ?? goals[0]
    case "ascension":
      return closest(goals, progressionIndex(step.progression), (goal) =>
        goal.kind === "Ascension" && goal.progressionEnd !== undefined
          ? progressionIndex(goal.progressionEnd)
          : null
      )
    case "rank":
      return closest(goals, rankIndex(step.rank), (goal) =>
        goal.kind === "Rank" && goal.rankEnd !== undefined
          ? rankIndex(goal.rankEnd)
          : null
      )
  }
}

/** The goal with the lowest end at or beyond `from`. */
function closest(
  goals: readonly LegendaryEventGoalRef[],
  from: number,
  endOf: (goal: LegendaryEventGoalRef) => number | null
): LegendaryEventGoalRef | undefined {
  return goals
    .flatMap((goal) => {
      const end = endOf(goal)
      return end !== null && end >= from ? [{ goal, end }] : []
    })
    .toSorted((a, b) => a.end - b.end)[0]?.goal
}

/** Whether the unit already has an Active goal whose target is at or beyond the step ("In goals"). */
export function stepInGoals(
  step: UpgradeStep,
  target: LegendaryEventGoalTarget | undefined
): boolean {
  return stepGoal(step, target) !== undefined
}
