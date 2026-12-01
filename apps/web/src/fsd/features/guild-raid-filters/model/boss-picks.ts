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

/** A rarity's fought sets, in fight order. */
export type SetRow = {
  difficulty: GuildRaidDifficulty
  pairs: GuildRaidAvailableBoss[]
}

/** The fought pairs as a row per rarity, the highest first, each row's sets in fight order. */
export function setRows(
  available: readonly GuildRaidAvailableBoss[]
): SetRow[] {
  return DIFFICULTIES.toReversed()
    .map((difficulty) => ({
      difficulty,
      pairs: available
        .filter((pair) => pair.difficulty === difficulty)
        .toSorted((a, b) => a.set - b.set),
    }))
    .filter((row) => row.pairs.length > 0)
}

/** How many of a season's highest sets repeat after the first pass, as the API's automatic pick counts them. */
const LOOP_SETS = 5

/** The loop among the fought pairs: the five highest sets, by rarity then set. */
export function loopPicks(
  available: readonly GuildRaidAvailableBoss[]
): GuildRaidBossPick[] {
  return sortPicks(
    available
      .toSorted((a, b) => {
        const byRarity =
          DIFFICULTIES.indexOf(b.difficulty) -
          DIFFICULTIES.indexOf(a.difficulty)
        return byRarity === 0 ? b.set - a.set : byRarity
      })
      .slice(0, LOOP_SETS)
      .map(({ bossId, difficulty }) => ({ bossId, difficulty }))
  )
}
