import {
  maxReleasedRankForProgression,
  minProgressionForRank,
  progressionIndex,
  progressionOrder,
  rankIndex,
  rankOrder,
} from "@workspace/game-domain"
import type { Progression, Rank, Rarity } from "@workspace/game-domain"

import type { LegendaryEventRosterUnit } from "../model/types"
import { unlockedBaseUnit } from "./goal-preview-roster"

export type UpgradeStep =
  | { kind: "unlock"; unit: LegendaryEventRosterUnit }
  | { kind: "rank"; rank: Rank; unit: LegendaryEventRosterUnit }
  | {
      kind: "ascension"
      progression: Progression
      unit: LegendaryEventRosterUnit
    }

/**
 * A unit's next steps (spec: next upgrade steps of a team member): Unlock when the roster lacks it;
 * otherwise the next rank with no applied upgrades while the rarity allows it, and the next
 * progression step. Ability levels never change.
 */
export function nextUpgradeSteps(
  rosterUnit: LegendaryEventRosterUnit | undefined,
  unitId: string,
  initialRarity: Rarity | undefined
): UpgradeStep[] {
  if (!rosterUnit) {
    return [{ kind: "unlock", unit: unlockedBaseUnit(unitId, initialRarity) }]
  }
  const steps: UpgradeStep[] = []
  const nextRank = rankOrder[rankIndex(rosterUnit.rank) + 1]
  if (
    nextRank &&
    rankIndex(nextRank) <=
      rankIndex(maxReleasedRankForProgression(rosterUnit.progressionIndex))
  ) {
    steps.push({
      kind: "rank",
      rank: nextRank,
      unit: { ...rosterUnit, rank: nextRank, appliedUpgradeSlots: [] },
    })
  }
  const nextProgression =
    progressionOrder[progressionIndex(rosterUnit.progressionIndex) + 1]
  if (nextProgression) {
    steps.push({
      kind: "ascension",
      progression: nextProgression,
      unit: { ...rosterUnit, progressionIndex: nextProgression },
    })
  }
  return steps
}

/**
 * The steps that rank a unit up to `rank` (spec: recommendations rank units up): Unlock first when
 * the roster lacks it, then, when `rank` is above what its rarity allows, one Ascension to the
 * lowest progression that allows it, then each rank in turn with no applied upgrades. Null when
 * `rank` is not above the unit's rank or no progression allows it. Ability levels never change.
 */
export function rankUpSteps(
  rosterUnit: LegendaryEventRosterUnit | undefined,
  unitId: string,
  initialRarity: Rarity | undefined,
  rank: Rank
): UpgradeStep[] | null {
  const steps: UpgradeStep[] = []
  let state = rosterUnit
  if (!state) {
    state = unlockedBaseUnit(unitId, initialRarity)
    steps.push({ kind: "unlock", unit: state })
  }
  const target = rankIndex(rank)
  if (target <= rankIndex(state.rank)) return null
  const needed = minProgressionForRank(rank)
  if (rankIndex(maxReleasedRankForProgression(needed)) < target) return null
  if (progressionIndex(needed) > progressionIndex(state.progressionIndex)) {
    state = { ...state, progressionIndex: needed }
    steps.push({ kind: "ascension", progression: needed, unit: state })
  }
  for (const next of rankOrder.slice(rankIndex(state.rank) + 1, target + 1)) {
    state = { ...state, rank: next, appliedUpgradeSlots: [] }
    steps.push({ kind: "rank", rank: next, unit: state })
  }
  return steps
}
