import type { Progression, Rank } from "@workspace/game-domain"

import type {
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  LegendaryEventRunStart,
  UpgradeStep,
} from "@/entities/legendary-event"
import { localDaysBetween } from "@/shared/lib"

import type {
  RecommendUpgradesStop,
  UpgradeFarming,
  UpgradeRecommendation,
} from "./plan-upgrades"

export interface UpgradeGroup {
  /** `later`: ready only after every run they are planned for has started; `undated`: their goals
   *  have no date. */
  run: LegendaryEventRun | "later" | "undated"
  /** Indexes into the recommendation list, in list order. */
  indexes: number[]
}

const GROUP_ORDER: readonly UpgradeGroup["run"][] = [
  1,
  2,
  3,
  "later",
  "undated",
]

/** The recommendations grouped by the first run they help ("Ready for run N") as of the ready date
 *  their card shows, in run order, then those ready after every run has started and those without a
 *  date; the list order is kept within a group. A date still worked out keeps its card in place. */
export function upgradeGroups(
  farming: readonly Pick<UpgradeFarming, "firstRun" | "undated">[]
): UpgradeGroup[] {
  const groupOf = ({ firstRun, undated }: (typeof farming)[number]) =>
    undated === undefined || undated === "pending"
      ? (firstRun ?? "later")
      : "undated"
  return GROUP_ORDER.flatMap((run) => {
    const indexes = farming.flatMap((entry, index) =>
      groupOf(entry) === run ? [index] : []
    )
    return indexes.length > 0 ? [{ run, indexes }] : []
  })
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

/** Calendar days until the plan's run starts, for "Use the N days left", counted as the page header
 *  counts them; null on the day it starts, after it, or while its start is only a guess. */
export function daysLeft(
  runStarts: readonly LegendaryEventRunStart[],
  run: LegendaryEventRun,
  nowMs: number
): number | null {
  const start = runStarts.find((entry) => entry.run === run)
  if (!start || start.estimated || start.startMs === null) return null
  const days = localDaysBetween(nowMs, start.startMs)
  return days > 0 ? days : null
}

export type UpgradesVerdict =
  | { kind: "notNeeded" }
  /** The roster already reaches the target; the ticked upgrades only add spare points. */
  | { kind: "cushion"; extra: number }
  /** The roster already reaches the target; the ticked upgrades go toward the next step and leave it
   *  `short` (0: they reach it). */
  | { kind: "beyond"; short: number }
  | { kind: "reachable"; spare: number }
  | { kind: "short"; short: number }

/** Whether the ticked upgrades' ceiling reaches the points target; `notNeeded` when today's roster
 *  already does on the same teams (`cushion` once upgrades add to it), null without a points target. */
export function upgradesVerdict(
  targetPoints: number | null,
  withoutUpgrades: number | null,
  ceiling: number,
  /** The next step's points, for a target already reached. */
  beyondPoints: number | null = null
): UpgradesVerdict | null {
  if (targetPoints === null) return null
  if (withoutUpgrades !== null && targetPoints <= withoutUpgrades) {
    if (ceiling <= withoutUpgrades) return { kind: "notNeeded" }
    return beyondPoints === null
      ? { kind: "cushion", extra: ceiling - withoutUpgrades }
      : { kind: "beyond", short: Math.max(0, beyondPoints - ceiling) }
  }
  return ceiling >= targetPoints
    ? { kind: "reachable", spare: ceiling - targetPoints }
    : { kind: "short", short: targetPoints - ceiling }
}

/** The rank a recommendation starts from: the one the unit's earlier recommendation reaches, else its
 *  synced rank; null for a unit not owned yet. */
export function rankBefore(
  recommendations: readonly Pick<UpgradeRecommendation, "unitId" | "steps">[],
  index: number,
  roster: readonly Pick<LegendaryEventRosterUnit, "unitId" | "rank">[]
): Rank | null {
  const unitId = recommendations[index]?.unitId
  const earlier = recommendations
    .slice(0, index)
    .findLast((entry) => entry.unitId === unitId)
  return (
    earlier?.steps.at(-1)?.unit.rank ??
    roster.find((unit) => unit.unitId === unitId)?.rank ??
    null
  )
}

/** How a recommendation reads (spec: recommendations rank units up): the step it ends on ("Rank to
 *  Gold III", or Unlock alone), and what comes first: Unlock and the ascension the rank needs. */
export interface RecommendationParts {
  /** The last step: the rank reached, or Unlock for Unlock alone. */
  main: UpgradeStep
  unlocksFirst: boolean
  /** The progression the rank needs, reached first; null when the rarity already allows it. */
  ascendsTo: Progression | null
}

export function recommendationParts(
  steps: readonly UpgradeStep[]
): RecommendationParts | null {
  const main = steps.at(-1)
  if (!main) return null
  const ascension = steps.findLast((step) => step.kind === "ascension")
  return {
    main,
    unlocksFirst: main.kind !== "unlock" && steps[0]?.kind === "unlock",
    ascendsTo: ascension?.kind === "ascension" ? ascension.progression : null,
  }
}
