import type { GuildRaidAvailableBoss } from "@/entities/guild-raid/performance"

import { DIFFICULTIES } from "./performance-filters"

/** Boss rows in fight order: by the earliest rarity and set each boss was fought at. */
export function bossRows(available: readonly GuildRaidAvailableBoss[]) {
  const rows = new Map<string, { bossId: string; order: number }>()
  for (const pair of available) {
    const order = DIFFICULTIES.indexOf(pair.difficulty) * 1000 + pair.set
    const row = rows.get(pair.bossId)
    if (!row || order < row.order)
      rows.set(pair.bossId, { bossId: pair.bossId, order })
  }
  return [...rows.values()]
    .toSorted((a, b) => a.order - b.order)
    .map((row) => row.bossId)
}
