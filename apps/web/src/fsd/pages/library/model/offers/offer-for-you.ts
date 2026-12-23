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

/**
 * The share of its list price a reward keeps when no goal needs it: the Rogue Trader's
 * {@link SURPLUS_SHARD_BS} for a shard whose list price is 35 Blackstone, for every reward.
 */
const SURPLUS_SHARE = 0.25

const ALLIANCES = ["Imperial", "Xenos", "Chaos"] as const

/** What the plan is short of, as `usePlanItemNeeds` gives it. */
export type PlanNeeds = {
  abilityBadges: AllianceNeeds
  orbs: AllianceNeeds
  forgeBadges: Partial<Record<string, { short: number }>>
  components: Partial<Record<string, { short: number }>>
  xp: { short: number }
  upgrades: ReadonlyMap<string, { short: number }>
  shards: ReadonlyMap<string, number>
}
type AllianceNeeds = Partial<
  Record<string, Partial<Record<string, { short: number }>>>
>

/** The plan's needs as one list, each under the key {@link rewardNeed} looks rewards up by. */
export function needAmounts(needs: PlanNeeds): Map<string, number> {
  const amounts = new Map<string, number>()
  const add = (key: string, amount: number | undefined) => {
    if (amount !== undefined && amount > 0) amounts.set(key, amount)
  }
  for (const [kind, byAlliance] of [
    ["badge", needs.abilityBadges],
    ["orb", needs.orbs],
  ] as const) {
    for (const [alliance, byRarity] of Object.entries(byAlliance)) {
      for (const [rarity, need] of Object.entries(byRarity ?? {}))
        add(`${kind}/${rarity}/${alliance}`, need?.short)
    }
  }
  for (const [rarity, need] of Object.entries(needs.forgeBadges))
    add(`forge/${rarity}`, need?.short)
  for (const [alliance, need] of Object.entries(needs.components))
    add(`component/${alliance}`, need?.short)
  add("xp", needs.xp.short)
  for (const [upgrade, need] of needs.upgrades)
    add(`upgrade/${upgrade}`, need.short)
  for (const [unit, amount] of needs.shards) add(`shards/${unit}`, amount)
  return amounts
}

const ALLIANCE_RESOURCE =
  /^(abilityToken|heroAscensionOrb)([A-Z][a-z]+)_([A-Z][a-z]+)$/
/** A pick of the player's own alliance: it covers whichever alliance is short. */
const DRAFT_RESOURCE = /^draft_(abilityTokens|ascensionOrbs)([A-Z][a-z]+)$/

/**
 * The needs a reward covers, in {@link needAmounts}' keys (several for a pick of alliance), and how
 * much of the need one of it covers (an XP book's XP). Undefined for a reward no goal asks for by
 * name (gold, energy, a random roll), which keeps its list price.
 */
function rewardNeed(
  type: string,
  bookXp: ReadonlyMap<string, number>
): { keys: string[]; each: number } | undefined {
  const shards = /^shards_(.+)$/.exec(type)?.[1]
  if (shards !== undefined) return { keys: [`shards/${shards}`], each: 1 }
  const resource = ALLIANCE_RESOURCE.exec(type)
  if (resource) {
    const kind = resource[1] === "abilityToken" ? "badge" : "orb"
    return { keys: [`${kind}/${resource[2]}/${resource[3]}`], each: 1 }
  }
  const draft = DRAFT_RESOURCE.exec(type)
  if (draft) {
    const kind = draft[1] === "abilityTokens" ? "badge" : "orb"
    return {
      keys: ALLIANCES.map((alliance) => `${kind}/${draft[2]}/${alliance}`),
      each: 1,
    }
  }
  const forge = /^itemAscensionResource_(.+)$/.exec(type)?.[1]
  if (forge !== undefined) return { keys: [`forge/${forge}`], each: 1 }
  const component = /^machinesOfWarToken_(.+)$/.exec(type)?.[1]
  if (component !== undefined)
    return { keys: [`component/${component}`], each: 1 }
  if (type === "draft_machinesOfWarTokens")
    return {
      keys: ALLIANCES.map((alliance) => `component/${alliance}`),
      each: 1,
    }
  if (/^upg(?:Arm|Dmg|Hp)/.test(type))
    return { keys: [`upgrade/${type}`], each: 1 }
  const xp = bookXp.get(/^xp([A-Z][a-z]+)$/.exec(type)?.[1] ?? "")
  return xp === undefined ? undefined : { keys: ["xp"], each: xp }
}

/** What the For you prices read of the player. */
export type ForYouContext = {
  /**
   * What the player's goals still need, by {@link needAmounts}' keys. Empty for a player with no
   * goal that needs anything: with nothing to judge by, rewards keep their list prices.
   */
  needs: ReadonlyMap<string, number>
  /** The XP of one book, by rarity. */
  bookXp: ReadonlyMap<string, number>
  /** The heroes and Machines of War the player has. */
  ownedUnits: ReadonlySet<string>
  /** The player's price of one shard of a unit from their own nodes, if they can farm it. */
  farmShardBs: (unitId: string) => number | undefined
  /** Blackstone per energy (see {@link energyPriceBs}). */
  energyBs: number
  /** The player's Daily energy setting. */
  dailyEnergy: number
}

/** How a reward is priced for the player. */
type ForYouBasis =
  /** The list price (nothing tells what it is worth to the player). */
  | "list"
  /** Goals need all of it: shards at the player's cheapest price, the rest at the list price. */
  | "goal"
  /** No goal needs it: a quarter of the list price (for shards, what the Rogue Trader pays). */
  | "surplus"
  /** Goals need some of it: that part at the goal's price, the rest as surplus. */
  | "goalAndSurplus"
  /** Energy, at the player's refill price. */
  | "energy"
  /** The unlock of a hero the player has: worth nothing to them. */
  | "owned"

export type ForYouReward = {
  reward: LibraryOfferReward
  /** The reward's whole value for the player, in Blackstone; null when it has no list price either. */
  valueBs: number | null
  basis: ForYouBasis
  /** How many of it goals need (at most the reward's amount), for a reward goals can need. */
  needed?: number
  /** The price of one that a goal needs, and of one that none does. */
  neededBs?: number
  surplusBs?: number
}

/**
 * One reward valued for the player. `remaining` is what goals still need: what this reward covers is
 * taken off it, so two lines paying the same reward don't both count as needed.
 */
export function forYouReward(
  reward: LibraryOfferReward,
  context: ForYouContext,
  remaining: Map<string, number> = new Map(context.needs)
): ForYouReward {
  const amount = rewardAmount(reward)
  if (reward.type === "stamina")
    return { reward, valueBs: amount * context.energyBs, basis: "energy" }
  const hero = /^hero_(.+)$/.exec(reward.type)?.[1]
  if (hero !== undefined && context.ownedUnits.has(hero))
    return { reward, valueBs: 0, basis: "owned" }
  const need = rewardNeed(reward.type, context.bookXp)
  if (reward.bs === null || need === undefined || context.needs.size === 0)
    return {
      reward,
      valueBs: reward.bs === null ? null : reward.bs * amount,
      basis: "list",
    }

  let left = amount
  for (const key of need.keys) {
    const short = remaining.get(key) ?? 0
    // A book that a goal only partly uses up is still needed whole.
    const used = Math.min(left, Math.ceil(short / need.each))
    if (used <= 0) continue
    left -= used
    remaining.set(key, Math.max(0, short - used * need.each))
  }
  const needed = amount - left
  const shard = /^shards_(.+)$/.exec(reward.type)?.[1]
  const farm = shard === undefined ? undefined : context.farmShardBs(shard)
  const neededBs = Math.min(farm ?? reward.bs, reward.bs)
  const surplusBs =
    shard === undefined
      ? reward.bs * SURPLUS_SHARE
      : Math.min(SURPLUS_SHARD_BS, reward.bs)
  let basis: ForYouBasis = "goalAndSurplus"
  if (left === 0) basis = "goal"
  else if (needed === 0) basis = "surplus"
  return {
    reward,
    valueBs: needed * neededBs + left * surplusBs,
    basis,
    needed,
    neededBs,
    surplusBs,
  }
}

export type ForYouOffer = {
  rewards: ForYouReward[]
  valueBs: number
  /** The value in days of the player's daily energy; null when energy or the offer has no value. */
  days: number | null
}

/** An offer valued for the player, and that value in days of their daily energy. */
export function forYouOffer(
  offer: Pick<LibraryOffer, "rewards">,
  context: ForYouContext
): ForYouOffer {
  const remaining = new Map(context.needs)
  const rewards = offer.rewards.map((reward) =>
    forYouReward(reward, context, remaining)
  )
  const valueBs = rewards.reduce((sum, item) => sum + (item.valueBs ?? 0), 0)
  const daily = context.dailyEnergy * context.energyBs
  return {
    rewards,
    valueBs,
    days: daily > 0 && valueBs > 0 ? valueBs / daily : null,
  }
}

/** The player's rewards, most valuable first (unpriced last). */
export function forYouRewardsByValue(
  rewards: readonly ForYouReward[]
): ForYouReward[] {
  return rewards.toSorted((a, b) => (b.valueBs ?? -1) - (a.valueBs ?? -1))
}
