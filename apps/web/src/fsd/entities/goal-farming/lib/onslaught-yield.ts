import { progressionOrder } from "@workspace/game-domain"
import type { Progression, Rarity } from "@workspace/game-domain"

/** The regular-shard Onslaught reward rows (Mythic shards have their own row). */
export type RegularOnslaughtRewardKey =
  "Common" | "Uncommon" | "Rare" | "Epic" | "Legendary"

const REGULAR_REWARD_KEYS: readonly string[] = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Legendary",
] satisfies RegularOnslaughtRewardKey[]

/** The regular-shard reward row for a unit of `rarity`; a Mythic unit still farming regular shards
 *  reads the Legendary row. */
export function regularOnslaughtRewardKey(
  rarity: string
): RegularOnslaughtRewardKey {
  return (
    REGULAR_REWARD_KEYS.includes(rarity) ? rarity : "Legendary"
  ) as RegularOnslaughtRewardKey
}

/** The later of a goal's saved start and the unit's current progression: where the goal's remaining
 *  steps begin (a chained goal can start above the roster, a stale goal below it). */
export function effectiveStartProgression<T extends string>(
  start: T,
  current: T | undefined
): T {
  if (!current) return start
  return progressionOrder.indexOf(current as Progression) >
    progressionOrder.indexOf(start as Progression)
    ? current
    : start
}

/** The rarity part of a progression id (`"Epic:ThreeStars"` → `"Epic"`). */
export function progressionRarityOf(progression: string): string {
  return progression.split(":", 1)[0] ?? ""
}

type RewardRange = { min: number; max: number }

const average = (reward: RewardRange) => (reward.min + reward.max) / 2

/**
 * Onslaught's regular-shard yield for a goal whose remaining shards are farmed across several
 * rarities (incorrect-onslaught-goal-calculation, apps#946). Each run pays the reward row of the
 * rarity the unit has *at the time of the run*, so shards farmed after a promotion use the higher
 * row. `shardsByRarity` is the remaining regular-shard need split by that farming rarity (see
 * `ascensionResourceNeed`); without it the whole `shards` need is farmed at `fallbackRarity`.
 *
 * Returns the tokens the goal needs (Σ per rarity of ⌈shards ÷ per-run yield⌉) and the effective
 * per-run average (total shards ÷ total runs) a single day-loop supplier uses. `undefined` when a
 * rarity the goal farms in has no reward row (the source supplies nothing).
 */
export function regularOnslaughtYield(params: {
  shards: number
  shardsByRarity?: Partial<Record<Rarity, number>>
  fallbackRarity: string
  rewardFor: (key: RegularOnslaughtRewardKey) => RewardRange | undefined
}): { avgShardsPerRun: number; tokens: number } | undefined {
  const bands = Object.entries(params.shardsByRarity ?? {}).filter(
    ([, shards]) => shards > 0
  )
  if (bands.length === 0) bands.push([params.fallbackRarity, params.shards])

  let totalShards = 0
  let totalRuns = 0
  let tokens = 0
  let firstAverage: number | undefined
  for (const [rarity, shards] of bands) {
    const reward = params.rewardFor(regularOnslaughtRewardKey(rarity))
    if (!reward) return undefined
    const perRun = average(reward)
    if (perRun <= 0) return undefined
    firstAverage ??= perRun
    if (shards <= 0) continue
    totalShards += shards
    totalRuns += shards / perRun
    tokens += Math.ceil(shards / perRun)
  }
  return {
    avgShardsPerRun:
      totalRuns > 0 ? totalShards / totalRuns : (firstAverage ?? 0),
    tokens,
  }
}
