import type { LegendaryEventRun } from "@/entities/legendary-event"

import type {
  RecommendUpgradesStop,
  UpgradeRecommendation,
} from "./plan-upgrades"

export interface UpgradeGroup {
  /** Null for the upgrades ready only after every plan run has started (Plan anyway). */
  run: LegendaryEventRun | null
  /** Indexes into the recommendation list, in list order. */
  indexes: number[]
}

/** The recommendations grouped by the first run they help ("Ready for run N"), in run order, then
 *  those ready after every run has started; the list order is kept within a group. */
export function upgradeGroups(
  recommendations: readonly Pick<UpgradeRecommendation, "firstRun">[]
): UpgradeGroup[] {
  const byRun = new Map<LegendaryEventRun | null, number[]>()
  recommendations.forEach((recommendation, index) => {
    byRun.set(recommendation.firstRun, [
      ...(byRun.get(recommendation.firstRun) ?? []),
      index,
    ])
  })
  return [...byRun]
    .toSorted(
      ([a], [b]) =>
        (a ?? Number.POSITIVE_INFINITY) - (b ?? Number.POSITIVE_INFINITY)
    )
    .map(([run, indexes]) => ({ run, indexes }))
}

/** One reason the recommendations stop short of the target. */
export type ShortfallReason =
  | { kind: "late"; count: number; run: LegendaryEventRun }
  | { kind: "unestimated"; count: number }
  | { kind: "noGain"; run: LegendaryEventRun }
  | { kind: "cap"; count: number }

/**
 * Why the list stops before the target (spec: the list says why it stops short): empty unless the
 * search is over and even every recommendation leaves the points target out of reach. Units whose
 * steps would be ready too late come first, then those whose farming time cannot be estimated;
 * "no other upgrade adds points" only when neither applies.
 */
export function shortfallReasons(
  stop: RecommendUpgradesStop,
  upgradedCeiling: number,
  targetPoints: number | null
): ShortfallReason[] {
  if (targetPoints === null || upgradedCeiling >= targetPoints) return []
  if (stop.kind === "cap") return [{ kind: "cap", count: stop.cap }]
  if (stop.kind !== "exhausted" || stop.lastRun === undefined) return []
  const reasons: ShortfallReason[] = []
  if (stop.lateUnits > 0) {
    reasons.push({ kind: "late", count: stop.lateUnits, run: stop.lastRun })
  }
  if (stop.unestimatedUnits > 0) {
    reasons.push({ kind: "unestimated", count: stop.unestimatedUnits })
  }
  if (reasons.length === 0) reasons.push({ kind: "noGain", run: stop.lastRun })
  return reasons
}

export type UpgradesVerdict =
  | { kind: "notNeeded" }
  | { kind: "reachable"; spare: number }
  | { kind: "short"; short: number }

/** Whether the ticked upgrades' ceiling reaches the points target; `notNeeded` when the synced
 *  roster already does, null without a points target. */
export function upgradesVerdict(
  targetPoints: number | null,
  syncedCeiling: number | null,
  ceiling: number
): UpgradesVerdict | null {
  if (targetPoints === null) return null
  if (syncedCeiling !== null && targetPoints <= syncedCeiling) {
    return { kind: "notNeeded" }
  }
  return ceiling >= targetPoints
    ? { kind: "reachable", spare: ceiling - targetPoints }
    : { kind: "short", short: targetPoints - ceiling }
}
