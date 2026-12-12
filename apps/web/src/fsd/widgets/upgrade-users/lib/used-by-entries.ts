import { rankIndex } from "@workspace/game-domain"
import type { Rank, UnitId } from "@workspace/game-domain"

import { rankUseAmount, remainingUpgradeUse } from "@/entities/rank-lookup"
import type { OwnedRankProgress, UpgradeUser } from "@/entities/rank-lookup"

/** "needed": owned characters that still have the material ahead of them; "all": every character. */
export type UsedByMode = "needed" | "all"

/** One character in the "Used by" list. */
export interface UsedByEntry {
  characterId: UnitId
  name: string
  /** Null without a roster: nothing says whether the player has the character. */
  owned: boolean | null
  /** The lowest and highest rank whose rank-up (still) uses the material. */
  firstRank: Rank
  lastRank: Rank
  /** How many of the material those rank-ups (still) take in total. */
  amount: number
}

/**
 * The "Used by" list for one material: a row per character, soonest need first (lowest rank that
 * uses it), then by name. `needed` keeps owned characters only, with what they still have ahead
 * (`remainingUpgradeUse`); `all` keeps every character with every rank, marking which are owned.
 * Without a roster (`owned` null) `needed` has nothing to go on, so callers show `all`.
 */
export function usedByEntries(
  users: readonly UpgradeUser[],
  mode: UsedByMode,
  owned: ReadonlyMap<string, OwnedRankProgress> | null,
  name: (characterId: UnitId) => string,
  compare: (a: string, b: string) => number
): UsedByEntry[] {
  const entries: UsedByEntry[] = []
  for (const user of users) {
    const progress = owned?.get(user.characterId)
    const use =
      mode === "needed"
        ? progress
          ? remainingUpgradeUse(user, progress)
          : null
        : user
    const first = use?.ranks[0]
    const last = use?.ranks.at(-1)
    if (!use || !first || !last) continue
    entries.push({
      characterId: user.characterId,
      name: name(user.characterId),
      owned: owned ? progress !== undefined : null,
      firstRank: first.rank,
      lastRank: last.rank,
      amount: use.ranks.reduce((sum, rank) => sum + rankUseAmount(rank), 0),
    })
  }
  return entries.toSorted((a, b) => {
    const byRank = rankIndex(a.firstRank) - rankIndex(b.firstRank)
    return byRank === 0 ? compare(a.name, b.name) : byRank
  })
}
