import type { Rarity } from "@workspace/game-domain"

import { battlesByTier } from "./quest-battles"
import type { QuestBattle } from "./quest-battles"
import { projectQuest } from "./quest-estimates"
import type { QuestBattleEstimate, QuestProjection } from "./quest-estimates"
import { clearPoints } from "./quest-prep"
import { questShards } from "./quest-rewards"
import type { QuestScoring } from "./quest-score"

export type QuestReadiness = {
  /** Battles a suggested team clears (with or without objectives). */
  cleared: number
  /** Of those, the ones that clear only narrowly ("Close"). */
  close: number
  /** Battles with no estimate (enemy data incomplete). */
  unknown: number
  total: number
  /** Cleared battles against the tier's battle count, Common first. */
  tiers: { tier: Rarity; cleared: number; count: number }[]
  /** At most: points, crates and medals if every cleared battle is won with full Lightning Victory
   *  and every objective the team does not rule out (no entries). */
  projection: QuestProjection
  /** At least: every cleared battle at 3 medals with no Lightning Victory and only the objectives
   *  the lineup is sure of. */
  least: QuestProjection
}

/**
 * What the synced roster clears with no input (spec: quest-event-readiness): every battle's estimate
 * as the battle list shows it, summed per tier, with the quest projected from the estimates alone.
 * Null when no battle has an estimate (no roster, no unit power or no enemy data).
 */
export function questReadiness(
  battles: readonly QuestBattle[],
  estimates: ReadonlyMap<number, QuestBattleEstimate>,
  crates: readonly { number: number; points: number }[],
  scoring: QuestScoring
): QuestReadiness | null {
  if ([...estimates.values()].every((estimate) => estimate.kind !== "ready"))
    return null
  const clears = (battle: QuestBattle) =>
    clearPoints(estimates.get(battle.number)) !== null
  const close = (battle: QuestBattle) => {
    const estimate = estimates.get(battle.number)
    if (estimate?.kind !== "ready") return false
    const team = estimate.first.clears ? estimate.first : estimate.second
    return !!team?.clears && team.marginal
  }
  return {
    cleared: battles.filter(clears).length,
    close: battles.filter(close).length,
    unknown: battles.filter(
      (battle) => estimates.get(battle.number)?.kind !== "ready"
    ).length,
    total: battles.length,
    tiers: battlesByTier(battles).map((group) => ({
      tier: group.tier,
      cleared: group.battles.filter(clears).length,
      count: group.battles.length,
    })),
    projection: projectQuest(battles, {}, estimates, crates, scoring),
    least: projectQuest(battles, {}, estimates, crates, scoring, true, "least"),
  }
}

/** The readiness card's state (spec: quest-event-readiness): ready with the counts, else loading
 *  while the plan loads, a sync prompt without a roster, or "unknown" without estimates. */
export function questReadinessState(
  readiness: QuestReadiness | null,
  plan: { status: "loading" | "error" | "ready"; unsynced?: boolean },
  crateCount: number | null
) {
  if (readiness) {
    return {
      status: "ready" as const,
      readiness,
      crateCount,
      shards: questShards(readiness.projection.battleMedals, false).earned,
    }
  }
  if (plan.status === "loading") return { status: "loading" as const }
  if (plan.status === "ready" && plan.unsynced === true)
    return { status: "unsynced" as const }
  return { status: "unknown" as const }
}

/** Whether every battle with an estimate already clears (the prep list then says so). */
export const clearsAllEstimated = (readiness: QuestReadiness | null) =>
  readiness !== null &&
  readiness.cleared + readiness.unknown === readiness.total
