import type { PlanInsightsResult } from "../insights/use-plan-insights.domain"

/** A project card's "Done by" from the one global plan run (plan-completion-outlook). */
export type ProjectCompletion = {
  /** The latest estimated finish among the project's planned goals, extended by the plan's
   *  Onslaught token wait; null when none of them can be estimated. */
  completionDate: string | null
  /** The project's planned goals that are not behind `completionDate`. */
  unestimatedGoalCount: number
}

/**
 * A project's completion from the global run, the same figures a run scoped to `goalIds` reports:
 * the latest planned goal date, pushed out (never created) by the plan's Onslaught wait, and how
 * many planned goals have no date. Goals the run did not plan (paused, reached, archived) are
 * ignored.
 */
export function projectCompletion(
  goalIds: readonly string[],
  plan: Pick<
    PlanInsightsResult,
    "goalDates" | "plannedGoalIds" | "onslaughtWaitDate"
  >
): ProjectCompletion {
  const planned = new Set(plan.plannedGoalIds)
  let completionDate: string | null = null
  let unestimatedGoalCount = 0
  for (const goalId of new Set(goalIds)) {
    if (!planned.has(goalId)) continue
    const date = plan.goalDates.get(goalId)
    if (date === undefined) {
      unestimatedGoalCount += 1
      continue
    }
    if (completionDate === null || date > completionDate) completionDate = date
  }
  if (
    completionDate !== null &&
    plan.onslaughtWaitDate !== null &&
    plan.onslaughtWaitDate > completionDate
  ) {
    completionDate = plan.onslaughtWaitDate
  }
  return { completionDate, unestimatedGoalCount }
}

/** What a project card's summary line says is left (project-management): its goals' share of the
 *  one global run, the same figures Insights reports scoped to that project. */
export type ProjectRemaining = {
  /** Energy to farm the project's estimated goals (Insights' energy total). */
  energy: number
  /** Base upgrade materials still to farm (the sum of Insights' upgrades by rarity). */
  upgrades: number
}

/**
 * A project's energy and upgrades left from the global run: each planned goal counted once, its
 * energy only when it is estimated (a blocked goal's energy is no figure to farm toward), as a run
 * scoped to `goalIds` would report. Goals the run did not plan are ignored.
 */
export function projectRemaining(
  goalIds: readonly string[],
  plan: Pick<
    PlanInsightsResult,
    "estimates" | "plannedGoalIds" | "upgradesToFarmByGoalId"
  >
): ProjectRemaining {
  const planned = new Set(plan.plannedGoalIds)
  let energy = 0
  let upgrades = 0
  for (const goalId of new Set(goalIds)) {
    if (!planned.has(goalId)) continue
    const estimate = plan.estimates.get(goalId)
    if (estimate && estimate.status !== "Blocked")
      energy += estimate.energyTotal
    upgrades += plan.upgradesToFarmByGoalId.get(goalId) ?? 0
  }
  return { energy, upgrades }
}
