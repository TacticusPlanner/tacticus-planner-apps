import type {
  GuildRaidAvailableBoss,
  GuildRaidBossPick,
  GuildRaidDifficulty,
  GuildRaidFilterRequest,
} from "@/entities/guild-raid/performance"

/** The API's automatic filter, and the guild's default filters until a leader changes them. */
export const AUTOMATIC_FILTER: GuildRaidFilterRequest = {
  bosses: null,
  encounters: "Boss",
  damage: "Battle",
  kills: "Exclude",
}

/** The raid rarities, lowest first. */
export const DIFFICULTIES: readonly GuildRaidDifficulty[] = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic",
]

/** Sorted by difficulty then boss id, so equal picks give equal URLs. */
export function sortPicks(
  picks: readonly GuildRaidBossPick[]
): GuildRaidBossPick[] {
  return picks.toSorted((a, b) => {
    const byRarity =
      DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty)
    if (byRarity !== 0) return byRarity
    return a.bossId < b.bossId ? -1 : a.bossId > b.bossId ? 1 : 0
  })
}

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
