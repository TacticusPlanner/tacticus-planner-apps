import { rewardAmount } from "./library-offers"
import type { LibraryOffer, LibraryOfferReward } from "./library-offers"

/**
 * What the Rogue Trader pays for a shard no goal needs, in Blackstone: 1 Rogue Trader currency per
 * shard, and that currency buys shards at 35 Blackstone for 4 (8.75 each).
 */
export const SURPLUS_SHARD_BS = 8.75

/** A daily energy level and where its last step comes from (the Planning Settings slider). */
export type EnergyTier = {
  energy: number
  source: "free" | "ad" | { gems: number }
}

/**
 * What one energy costs the player in Blackstone: the price of the last refill their Daily energy
 * setting buys (gems ÷ the refill's energy). A player who buys no refill pays nothing in Blackstone,
 * so energy is priced at the first refill, what one more energy would cost. Null without a refill.
 */
export function energyPriceBs(
  tiers: readonly EnergyTier[],
  dailyEnergy: number
): number | null {
  const refills = tiers.flatMap((tier, index) => {
    const before = tiers[index - 1]
    if (typeof tier.source !== "object" || !before) return []
    const energy = tier.energy - before.energy
    return energy > 0
      ? [{ energy: tier.energy, price: tier.source.gems / energy }]
      : []
  })
  const bought = refills.filter((refill) => refill.energy <= dailyEnergy)
  return (bought.at(-1) ?? refills[0])?.price ?? null
}

/** A campaign node the player can raid that drops the hero's shards. */
export type ShardNode = {
  /** Energy per raid. */
  energyCost: number
  /** Chance one raid drops a shard. */
  rate: number
}

/** The player's Blackstone price of a shard from their cheapest node (energy per shard × energy price). */
export function nodeShardPriceBs(
  nodes: readonly ShardNode[],
  energyBs: number
): number | undefined {
  const perShard = nodes
    .filter((node) => node.energyCost > 0 && node.rate > 0)
    .map((node) => (node.energyCost / node.rate) * energyBs)
  return perShard.length > 0 ? Math.min(...perShard) : undefined
}

/** What the For you prices read of the player. */
export type ForYouContext = {
  /** Regular shards the player's goals still need, by unit id. */
  shardNeeds: ReadonlyMap<string, number>
  /** The player's price of one shard of a unit from their own nodes, if they can farm it. */
  farmShardBs: (unitId: string) => number | undefined
  /** Blackstone per energy (see {@link energyPriceBs}). */
  energyBs: number
  /** The player's Daily energy setting. */
  dailyEnergy: number
}

/** How a reward is priced for the player. */
type ForYouBasis =
  /** The list price (the reward is not a shard or energy, or the player has no better price). */
  | "list"
  /** Shards a goal needs, at the player's cheapest price for them. */
  | "goal"
  /** Shards no goal needs, at what the Rogue Trader pays. */
  | "surplus"
  /** Shards partly needed: the needed ones at the player's price, the rest at the Rogue Trader's. */
  | "goalAndSurplus"
  /** Energy, at the player's refill price. */
  | "energy"

export type ForYouReward = {
  reward: LibraryOfferReward
  /** The reward's whole value for the player, in Blackstone; null when it has no list price either. */
  valueBs: number | null
  basis: ForYouBasis
  /** For shards: how many of them goals need (at most the reward's amount). */
  needed?: number
  /** For shards: the player's price of one needed shard. */
  shardBs?: number
}

const SHARDS = /^shards_(.+)$/

/** One reward valued for the player. */
export function forYouReward(
  reward: LibraryOfferReward,
  context: ForYouContext
): ForYouReward {
  const amount = rewardAmount(reward)
  if (reward.type === "stamina") {
    return { reward, valueBs: amount * context.energyBs, basis: "energy" }
  }
  const unitId = SHARDS.exec(reward.type)?.[1]
  if (unitId === undefined || reward.bs === null) {
    return {
      reward,
      valueBs: reward.bs === null ? null : reward.bs * amount,
      basis: "list",
    }
  }
  const farm = context.farmShardBs(unitId)
  const shardBs = farm === undefined ? reward.bs : Math.min(farm, reward.bs)
  const needed = Math.min(amount, context.shardNeeds.get(unitId) ?? 0)
  const surplus = amount - needed
  let basis: ForYouBasis = "goalAndSurplus"
  if (surplus === 0) basis = "goal"
  else if (needed === 0) basis = "surplus"
  return {
    reward,
    valueBs: needed * shardBs + surplus * SURPLUS_SHARD_BS,
    basis,
    needed,
    shardBs,
  }
}

export type ForYouOffer = {
  rewards: ForYouReward[]
  valueBs: number
  /** The value in days of the player's daily energy; null when energy has no price. */
  days: number | null
}

/** An offer valued for the player, and that value in days of their daily energy. */
export function forYouOffer(
  offer: Pick<LibraryOffer, "rewards">,
  context: ForYouContext
): ForYouOffer {
  // Two lines can pay the same hero's shards (a battle pass's premium and extra premium tracks):
  // a goal's need is used up once, line by line, and the rest of the shards are surplus.
  const remaining = new Map(context.shardNeeds)
  const rewards = offer.rewards.map((reward) => {
    const item = forYouReward(reward, { ...context, shardNeeds: remaining })
    const unitId = SHARDS.exec(reward.type)?.[1]
    if (unitId !== undefined && item.needed !== undefined && item.needed > 0) {
      remaining.set(unitId, (remaining.get(unitId) ?? 0) - item.needed)
    }
    return item
  })
  const valueBs = rewards.reduce((sum, item) => sum + (item.valueBs ?? 0), 0)
  const daily = context.dailyEnergy * context.energyBs
  return { rewards, valueBs, days: daily > 0 ? valueBs / daily : null }
}

/** The player's rewards, most valuable first (unpriced last). */
export function forYouRewardsByValue(
  rewards: readonly ForYouReward[]
): ForYouReward[] {
  return rewards.toSorted((a, b) => (b.valueBs ?? -1) - (a.valueBs ?? -1))
}
