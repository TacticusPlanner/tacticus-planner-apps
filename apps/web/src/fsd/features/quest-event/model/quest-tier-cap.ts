import type { EquipmentStorageModel } from "@workspace/game-catalog"
import {
  abilityCapByRarity,
  maxReleasedRankForProgression,
  progressionOrder,
  progressionRarity,
  rarityRank,
} from "@workspace/game-domain"
import type { Progression, Rank, Rarity } from "@workspace/game-domain"

/** What a tier's rarity cap clamps a deployed unit to (confirmed by Severyn): stars and rank,
 *  ability levels, and items (to the cap rarity's maximum item level). */
export type QuestTierCap = {
  rarity: Rarity
  /** The highest progression step of the rarity, e.g. "Uncommon:FourStars". */
  progression: Progression
  rank: Rank
  abilityLevel: number
  /** The highest level of a non-relic item of that rarity; null without the equipment dataset. */
  itemLevel: number | null
}

export function questTierCap(
  rarity: Rarity,
  equipment: readonly EquipmentStorageModel[] | undefined
): QuestTierCap {
  const progression =
    progressionOrder.findLast((step) => progressionRarity(step) === rarity) ??
    progressionOrder[0]
  const levels = (equipment ?? [])
    .filter((item) => item.rarity === rarity && !item.isRelic)
    .map((item) => item.levels.length)
  return {
    rarity,
    progression,
    rank: maxReleasedRankForProgression(progression),
    abilityLevel: abilityCapByRarity[rarity],
    itemLevel: levels.length > 0 ? Math.max(...levels) : null,
  }
}

type EquippedItem = { equipmentId: string; level: number }

/** Turns a synced unit's item into the one it counts as under a tier's rarity cap. */
export type QuestItemCapper = (
  item: EquippedItem,
  cap: QuestTierCap
) => EquippedItem | null

const RARITY_CODE: Record<Rarity, string> = {
  Common: "C",
  Uncommon: "U",
  Rare: "R",
  Epic: "E",
  Legendary: "L",
  Mythic: "M",
}

/** `I_<Type>_<rarity letter><series>`: one item per rarity of the same series (e.g. I_Crit_E002 is
 *  the Epic Bolt Pistol, I_Crit_R002 the Rare one). Relics (`R_…`) have no series. */
const ITEM_SERIES = /^(I_.+_)[CURELM](\d+)$/

/**
 * Items are capped like the unit (Severyn, Dec 9 2026): an item of a rarity above the cap counts as
 * the same item at the cap rarity and that item's highest level, so a level-1 Epic item in a Rare
 * tier is the Rare item of its series at max level. An item at or below the cap keeps its level, up
 * to the cap's item level. An item above the cap with no counterpart at the cap rarity (relics,
 * series that skip the rarity) is left out; whether the game caps relics is unconfirmed. An item the
 * catalog does not know is kept, clamped to the cap's item level.
 */
export function questItemCapper(
  equipment: readonly EquipmentStorageModel[] | undefined
): QuestItemCapper {
  const byId = new Map<string, EquipmentStorageModel>(
    (equipment ?? []).map((item) => [item.id, item])
  )
  return (item, cap) => {
    const level = Math.min(
      item.level,
      cap.itemLevel ?? Number.POSITIVE_INFINITY
    )
    const record = byId.get(item.equipmentId)
    if (!record) return { equipmentId: item.equipmentId, level }
    if (rarityRank(record.rarity) <= rarityRank(cap.rarity)) {
      return { equipmentId: item.equipmentId, level }
    }
    const series = ITEM_SERIES.exec(item.equipmentId)
    const counterpart = series
      ? byId.get(`${series[1]}${RARITY_CODE[cap.rarity]}${series[2]}`)
      : undefined
    return counterpart
      ? { equipmentId: counterpart.id, level: counterpart.levels.length }
      : null
  }
}
