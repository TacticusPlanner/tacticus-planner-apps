import { ratioTo } from "@/entities/guild-raid/performance"
import type { GuildRaidHit } from "@/entities/guild-raid/performance"

import { enemyKey, targetRank } from "./damage-view"

export type HitSortKey =
  "player" | "target" | "time" | "damage" | "vsAvg" | "hp"
export type HitSort = { key: HitSortKey; descending: boolean }

/** One encounter's hits read best first; every hit newest first. */
export function defaultHitSort(byDamage: boolean): HitSort {
  return { key: byDamage ? "damage" : "time", descending: true }
}

/** A click on a column: the current column flips; another starts A to Z for names and targets, else highest first. */
export function nextHitSort(sort: HitSort, key: HitSortKey): HitSort {
  return sort.key === key
    ? { key, descending: !sort.descending }
    : { key, descending: key !== "player" && key !== "target" }
}

function valueOf(
  hit: GuildRaidHit,
  key: HitSortKey,
  averages: ReadonlyMap<string, number>
): number | string {
  switch (key) {
    case "player":
      return hit.player.label ?? ""
    case "target":
      return targetRank(hit)
    case "time":
      return hit.completedAt
    case "damage":
      return hit.damageDealt
    case "vsAvg":
      return ratioTo(hit.damageDealt, averages.get(enemyKey(hit))) ?? -1
    case "hp":
      return hit.remainingHp
  }
}

/** The hits in `sort` order; `averages` (by enemy key) ranks "vs avg", with hits on an enemy without one last. */
export function sortHits(
  hits: readonly GuildRaidHit[],
  sort: HitSort,
  averages: ReadonlyMap<string, number>
): GuildRaidHit[] {
  return hits.toSorted((a, b) => {
    const left = valueOf(a, sort.key, averages)
    const right = valueOf(b, sort.key, averages)
    const order = left < right ? -1 : left > right ? 1 : 0
    return sort.descending ? -order : order
  })
}
