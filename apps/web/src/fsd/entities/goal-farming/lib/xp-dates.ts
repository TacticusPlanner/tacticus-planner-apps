import { formatDate, inclusiveCompletionDate } from "./estimate"
import type { EstimateOutcome } from "../model/estimate.domain"

/**
 * The plan's outcomes with each goal done only once the XP for its levels is earned too: `days` and
 * `date` become the later of the materials and the XP. A goal whose materials are never estimated
 * (Character Ability) gets its XP date; a blocked goal stays blocked. Without an XP income the dates
 * stay as they are and only say that XP is not counted.
 */
export function withXpDates(
  outcomes: ReadonlyMap<string, EstimateOutcome>,
  params: {
    /** XP to earn before each goal's level is reached (`LevelXpAllocation.incomeXp`). */
    incomeXpByGoalId: ReadonlyMap<string, number>
    /** Goals the player levels without books. */
    manualXpGoalIds: ReadonlySet<string>
    /** The XP the player earns a day; null or 0 when not known or not counted. */
    xpPerDay: number | null | undefined
    referenceDate: Date
  }
): ReadonlyMap<string, EstimateOutcome> {
  const { incomeXpByGoalId, manualXpGoalIds, xpPerDay, referenceDate } = params
  const dated = new Map(outcomes)
  for (const goalId of manualXpGoalIds) {
    const outcome = outcomes.get(goalId)
    if (outcome && outcome.status !== "Blocked")
      dated.set(goalId, { ...outcome, xp: { status: "Manual" } })
  }
  for (const [goalId, incomeXp] of incomeXpByGoalId) {
    if (incomeXp <= 0) continue
    const outcome = outcomes.get(goalId)
    if (outcome?.status === "Blocked") continue
    if (xpPerDay == null || xpPerDay <= 0) {
      if (outcome) dated.set(goalId, { ...outcome, xp: { status: "NoIncome" } })
      continue
    }
    const days = Math.ceil(incomeXp / xpPerDay)
    const xpDate = {
      days,
      date: formatDate(inclusiveCompletionDate(referenceDate, days)),
    }
    const materials = outcome
      ? { days: outcome.days, date: outcome.date }
      : null
    dated.set(goalId, {
      ...(outcome ?? { energyTotal: 0, raidsTotal: 0 }),
      ...(materials && materials.days >= days ? materials : xpDate),
      xp: { status: "Dated", ...xpDate, materials },
    })
  }
  return dated
}
