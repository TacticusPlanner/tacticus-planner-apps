import type { ShopShardOffer } from "@workspace/game-catalog"

import { dropRate, shopOfferPerDay } from "@/entities/goal-farming"
import type { FarmLocation } from "@/entities/goal-farming"

/** What one source takes to give as many shards as the Quest Bundle (feedback round 4). */
export type QuestShardsToMatch = {
  /** Days at the source's daily limit; null when it has none we know (no supply). */
  days: number | null
  /** Energy for a node, the shop currency for an offer. */
  cost: number
}

/** One campaign node that drops the featured hero's shards, with its battle once loaded. */
export type QuestShardNodeRow<TBattle> = {
  node: FarmLocation
  /** Undefined while the catalog loads, or for a battle it lacks. */
  battle: TBattle | undefined
  /** Chance one run drops a shard. */
  rate: number
  /** Energy per shard on average; null without a known energy cost or drop chance. */
  energy: number | null
  /** The bundle's shards from this node alone; null without a target, energy cost or chance. */
  toMatch: QuestShardsToMatch | null
}

type NodeBattle = { energyCost: number; dailyAttempts: number }

/**
 * The Quest Bundle card's node rows (feedback round 3): each node's drop chance and the energy one
 * shard costs on average (energy per run ÷ chance, rounded up). With a `target` (the bundle's
 * shards), also the raids it takes on average, at the node's daily attempt cap, as days and energy.
 */
export function questShardNodeRows<TBattle extends NodeBattle>(
  nodes: readonly FarmLocation[],
  battles: ReadonlyMap<string, TBattle> | undefined,
  target = 0
): QuestShardNodeRow<TBattle>[] {
  return nodes.map((node) => {
    const battle = battles?.get(node.battleId)
    const rate = dropRate(node)
    const known = battle !== undefined && battle.energyCost > 0 && rate > 0
    const raids = known && target > 0 ? Math.ceil(target / rate) : null
    return {
      node,
      battle,
      rate,
      energy: known ? Math.ceil(battle.energyCost / rate) : null,
      toMatch:
        raids === null || battle === undefined
          ? null
          : {
              days:
                battle.dailyAttempts > 0
                  ? Math.ceil(raids / battle.dailyAttempts)
                  : null,
              cost: raids * battle.energyCost,
            },
    }
  })
}

/** Shop offers of the hero's regular shards: mythic-shard offers are another resource. */
export function questShopShardOffers(
  offers: readonly ShopShardOffer[]
): ShopShardOffer[] {
  return offers.filter((offer) => !offer.isMythic)
}

/**
 * What a shop offer takes to give `target` shards: the purchases' total price, and the days it takes
 * on average when every appearance is bought out (the offer's weekday odds folded in), so a rarely
 * stocked offer reads as slow. Null without a target.
 */
export function questShopShardsToMatch(
  offer: ShopShardOffer,
  target: number
): QuestShardsToMatch | null {
  if (target <= 0 || offer.rewardQty <= 0) return null
  const perDay = shopOfferPerDay(offer)
  return {
    days: perDay > 0 ? Math.ceil(target / perDay) : null,
    cost: Math.ceil(target / offer.rewardQty) * offer.cost.amount,
  }
}
