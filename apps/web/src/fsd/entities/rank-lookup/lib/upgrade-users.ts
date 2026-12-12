import { rankIndex } from "@workspace/game-domain"
import type { Rank, UnitId, UpgradeId } from "@workspace/game-domain"

import type { Character, Upgrade } from "./rank-lookup.domain"

/** One rank-up slot that uses the material: its index in the rank's six slots and how many of the
 *  material it takes (more than 1 when it is a crafted upgrade's ingredient more than once). */
interface UpgradeUseSlot {
  index: number
  amount: number
}

/** A rank whose rank-up slots use the material (the rank the character is at while filling them). */
export interface UpgradeUseRank {
  rank: Rank
  slots: UpgradeUseSlot[]
}

/** A character whose rank-ups use the material, lowest rank first. */
export interface UpgradeUser {
  characterId: UnitId
  ranks: UpgradeUseRank[]
}

/** An owned character's progress: its rank and the slots already filled at that rank. */
export interface OwnedRankProgress {
  rank: Rank
  appliedUpgradeSlots: readonly number[]
}

/**
 * How many of `materialId` one `upgradeId` takes: 1 when it is the material, the sum through its
 * recipe (recursively, multiplying ingredient counts) when it is a crafted upgrade, 0 otherwise.
 * A crafted material counts only where it appears itself, never through what it is made of.
 */
function materialAmount(
  upgradeId: UpgradeId,
  materialId: UpgradeId,
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>,
  memo: Map<UpgradeId, number>,
  visiting: Set<UpgradeId>
): number {
  if (upgradeId === materialId) return 1
  const cached = memo.get(upgradeId)
  if (cached !== undefined) return cached
  const upgrade = upgradesById.get(upgradeId)
  // A recipe that loops back on itself is bad data: count nothing through it.
  if (!upgrade?.crafted || visiting.has(upgradeId)) return 0
  visiting.add(upgradeId)
  let amount = 0
  for (const ingredient of upgrade.recipe) {
    amount +=
      ingredient.count *
      materialAmount(
        ingredient.material,
        materialId,
        upgradesById,
        memo,
        visiting
      )
  }
  visiting.delete(upgradeId)
  memo.set(upgradeId, amount)
  return amount
}

/**
 * Every character whose rank-ups use `materialId`, directly in a slot or as an ingredient of a
 * crafted upgrade in a slot (through its recipe, at any depth), with the ranks and slots that use it
 * and how many each takes. Characters keep the catalog's order; ranks run lowest first.
 */
export function upgradeUsers(
  materialId: UpgradeId,
  characters: readonly Character[],
  upgradesById: ReadonlyMap<UpgradeId, Upgrade>
): UpgradeUser[] {
  const memo = new Map<UpgradeId, number>()
  const visiting = new Set<UpgradeId>()
  const users: UpgradeUser[] = []
  for (const character of characters) {
    const ranks: UpgradeUseRank[] = []
    for (const entry of character.rankUpUpgrades) {
      const slots: UpgradeUseSlot[] = []
      entry.upgradeIds.forEach((upgradeId, index) => {
        const amount = materialAmount(
          upgradeId,
          materialId,
          upgradesById,
          memo,
          visiting
        )
        if (amount > 0) slots.push({ index, amount })
      })
      if (slots.length > 0) ranks.push({ rank: entry.rank, slots })
    }
    if (ranks.length > 0) {
      users.push({
        characterId: character.id,
        ranks: ranks.toSorted((a, b) => rankIndex(a.rank) - rankIndex(b.rank)),
      })
    }
  }
  return users
}

/**
 * What of `user`'s use of the material an owned character still has ahead: ranks above its current
 * rank in full, its current rank's slots it has not filled yet, nothing from ranks it has passed.
 * Null when nothing is left.
 */
export function remainingUpgradeUse(
  user: UpgradeUser,
  progress: OwnedRankProgress
): UpgradeUser | null {
  const current = rankIndex(progress.rank)
  const ranks: UpgradeUseRank[] = []
  for (const use of user.ranks) {
    const index = rankIndex(use.rank)
    if (index > current) {
      ranks.push(use)
    } else if (index === current) {
      const slots = use.slots.filter(
        (slot) => !progress.appliedUpgradeSlots.includes(slot.index)
      )
      if (slots.length > 0) ranks.push({ rank: use.rank, slots })
    }
  }
  return ranks.length > 0 ? { characterId: user.characterId, ranks } : null
}

/** How many of the material a rank's slots take in total. */
export function rankUseAmount(use: UpgradeUseRank): number {
  return use.slots.reduce((sum, slot) => sum + slot.amount, 0)
}
