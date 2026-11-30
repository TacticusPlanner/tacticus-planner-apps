import { rarityOrder, rarityRank } from "@workspace/game-domain"

import type { DailyRaidResourceVisual } from "../daily-raids.domain"

/**
 * The order of the upgrades inside each goal (or the Combine goals list) on Today and Bonus Raids:
 * `time` keeps the plan's own order (longest to finish first), `rarity` puts the highest rarity
 * first. Only the display order changes: what gets raided and how energy is spent stay the same.
 */
export type RaidSort = "time" | "rarity"

export const RAID_SORTS = [
  "time",
  "rarity",
] as const satisfies readonly RaidSort[]

export const DEFAULT_RAID_SORT: RaidSort = "time"

export function isRaidSort(value: unknown): value is RaidSort {
  return (RAID_SORTS as readonly unknown[]).includes(value)
}

/**
 * A resource's place in the rarity sort: higher first. Shards rank above every upgrade, upgrades
 * rank by rarity (Common 0 … Mythic 5), and a resource with no known visual ranks last.
 */
export function raritySortRank(
  visual: DailyRaidResourceVisual | undefined
): number {
  if (visual === undefined) return -1
  return visual.kind === "shard"
    ? rarityOrder.length
    : rarityRank(visual.rarity)
}

/**
 * Reorders resources for the picked sort. `time` returns them as given; `rarity` sorts them by
 * `rankOf`, highest first, keeping the given order between resources of the same rank (so time to
 * finish breaks ties).
 */
export function sortRaidResources<Item>(
  items: readonly Item[],
  sort: RaidSort,
  rankOf: (item: Item) => number
): Item[] {
  if (sort === "time") return [...items]
  return items
    .map((item, index) => ({ item, index, rank: rankOf(item) }))
    .toSorted((left, right) =>
      right.rank === left.rank
        ? left.index - right.index
        : right.rank - left.rank
    )
    .map(({ item }) => item)
}
