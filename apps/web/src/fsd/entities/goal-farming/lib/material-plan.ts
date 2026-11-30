import type {
  EstimateBlockedReason,
  EstimateOutcome,
  EstimateResourceId,
  RaidDaySchedule,
} from "../model/estimate.domain"
import { formatDate, inclusiveCompletionDate } from "./estimate"

/** When the plan farms one material: the first and last plan day that raids it (Day 1 is the
 *  reference date), the date of that last day and the raids and energy it takes over the plan. */
type MaterialPlanFarmed = {
  status: "Planned"
  firstDay: number
  lastDay: number
  /** ISO `yyyy-mm-dd` of `lastDay`. */
  doneDate: string
  raids: number
  energy: number
}

/** A goal the material is for can't finish it: a blocker names the material, or the goal is
 *  blocked as a whole (`SimulationLimit`) while it raids the material. */
type MaterialPlanBlocked = {
  status: "Blocked"
  reason: EstimateBlockedReason
}

export type MaterialPlanEstimate = MaterialPlanFarmed | MaterialPlanBlocked

type Range = Omit<MaterialPlanFarmed, "status" | "doneDate">

/**
 * Per material, what the day-by-day plan does for it (V1's per-material Estimate): from
 * `RaidPlanSchedule.days`, the first and last day an entry farms it (`itemsFarmed > 0`), with the
 * raids and energy summed, so a material behind higher-priority goals reads the date the schedule
 * really gets to it. Only `inScope` goals count (Insights' project scope; every goal by default). A
 * material an in-scope goal is blocked on reads Blocked instead, since its last raid day is not when
 * it is done. A material the plan never raids has no entry.
 */
export function materialPlanEstimates({
  days,
  outcomes,
  referenceDate,
  inScope = () => true,
}: {
  days: readonly RaidDaySchedule[]
  outcomes: ReadonlyMap<string, EstimateOutcome>
  referenceDate: Date
  inScope?: (goalId: string) => boolean
}): Map<EstimateResourceId, MaterialPlanEstimate> {
  const { ranges, raidedByGoal } = raidRanges(days, inScope)
  const result = new Map<EstimateResourceId, MaterialPlanEstimate>()
  for (const [id, range] of ranges) {
    result.set(id, {
      status: "Planned",
      ...range,
      doneDate: formatDate(
        inclusiveCompletionDate(referenceDate, range.lastDay)
      ),
    })
  }
  for (const [id, reason] of blockedMaterials(
    outcomes,
    raidedByGoal,
    inScope
  )) {
    result.set(id, { status: "Blocked", reason })
  }
  return result
}

/** Each material's raid days, raids and energy over the in-scope goals, and what each goal raids. */
function raidRanges(
  days: readonly RaidDaySchedule[],
  inScope: (goalId: string) => boolean
) {
  const ranges = new Map<EstimateResourceId, Range>()
  const raidedByGoal = new Map<string, Set<EstimateResourceId>>()
  const entries = days.flatMap(({ day, entries }) =>
    entries
      .filter((entry) => entry.itemsFarmed > 0 && inScope(entry.goalId))
      .map((entry) => ({ day, entry }))
  )
  for (const { day, entry } of entries) {
    const range = ranges.get(entry.resourceId) ?? {
      firstDay: day,
      lastDay: day,
      raids: 0,
      energy: 0,
    }
    range.firstDay = Math.min(range.firstDay, day)
    range.lastDay = Math.max(range.lastDay, day)
    range.raids += entry.raidsPerformed
    range.energy += entry.energySpent
    ranges.set(entry.resourceId, range)
    const raided = raidedByGoal.get(entry.goalId) ?? new Set()
    raided.add(entry.resourceId)
    raidedByGoal.set(entry.goalId, raided)
  }
  return { ranges, raidedByGoal }
}

/** Materials an in-scope blocked goal can't finish, with the first reason found: the ones its
 *  blockers name, or, for a goal blocked as a whole, every material it raids. */
function blockedMaterials(
  outcomes: ReadonlyMap<string, EstimateOutcome>,
  raidedByGoal: ReadonlyMap<string, ReadonlySet<EstimateResourceId>>,
  inScope: (goalId: string) => boolean
) {
  const blocked = new Map<EstimateResourceId, EstimateBlockedReason>()
  for (const [goalId, outcome] of outcomes) {
    if (outcome.status !== "Blocked" || !inScope(goalId)) continue
    const pairs = outcome.blockers
      ? outcome.blockers.map(
          (blocker) => [blocker.resourceId, blocker.reason] as const
        )
      : [...(raidedByGoal.get(goalId) ?? [])].map(
          (id) => [id, outcome.reason] as const
        )
    for (const [id, reason] of pairs) {
      if (!blocked.has(id)) blocked.set(id, reason)
    }
  }
  return blocked
}
