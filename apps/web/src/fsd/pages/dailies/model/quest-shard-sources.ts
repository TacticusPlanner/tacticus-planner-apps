import type { ShopShardOffer } from "@workspace/game-catalog"

import { dropRate } from "@/entities/goal-farming"
import type { FarmLocation } from "@/entities/goal-farming"

/** One campaign node that drops the featured hero's shards, with its battle once loaded. */
export type QuestShardNodeRow<TBattle> = {
  node: FarmLocation
  /** Undefined while the catalog loads, or for a battle it lacks. */
  battle: TBattle | undefined
  /** Chance one run drops a shard. */
  rate: number
  /** Energy per shard on average; null without a known energy cost or drop chance. */
  energy: number | null
}

/**
 * The Quest Bundle card's node rows (feedback round 3): each node's drop chance and the energy one
 * shard costs on average (energy per run ÷ chance, rounded up).
 */
export function questShardNodeRows<TBattle extends { energyCost: number }>(
  nodes: readonly FarmLocation[],
  battles: ReadonlyMap<string, TBattle> | undefined
): QuestShardNodeRow<TBattle>[] {
  return nodes.map((node) => {
    const battle = battles?.get(node.battleId)
    const rate = dropRate(node)
    return {
      node,
      battle,
      rate,
      energy:
        battle && battle.energyCost > 0 && rate > 0
          ? Math.ceil(battle.energyCost / rate)
          : null,
    }
  })
}

/** Shop offers of the hero's regular shards: mythic-shard offers are another resource. */
export function questShopShardOffers(
  offers: readonly ShopShardOffer[]
): ShopShardOffer[] {
  return offers.filter((offer) => !offer.isMythic)
}
