import { rarityRank } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

/** The rarity group relics get when a list groups by rarity: their own, above Mythic. */
export const RELIC_GROUP = "relic"

export type ItemRarityGroup = Rarity | typeof RELIC_GROUP

/** The group an item falls in when a list groups by rarity: "relic" for a relic, else its rarity. */
export const itemRarityGroup = (item: {
  rarity: Rarity
  isRelic: boolean
}): ItemRarityGroup => (item.isRelic ? RELIC_GROUP : item.rarity)

const groupRank = (key: string) =>
  key === RELIC_GROUP ? Number.POSITIVE_INFINITY : rarityRank(key as Rarity)

/** Relics first, then the highest rarity. */
export function compareItemRarityGroups(a: string, b: string): number {
  const rankA = groupRank(a)
  const rankB = groupRank(b)
  return rankA === rankB ? 0 : rankB > rankA ? 1 : -1
}

/** The rarity whose icon heads a rarity group: relics reuse Mythic's. */
export const rarityGroupIconRarity = (key: string): Rarity =>
  key === RELIC_GROUP ? "Mythic" : (key as Rarity)
