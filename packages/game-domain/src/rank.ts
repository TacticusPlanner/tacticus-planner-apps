export const Rank = {
  Stone1: "Stone1",
  Stone2: "Stone2",
  Stone3: "Stone3",
  Iron1: "Iron1",
  Iron2: "Iron2",
  Iron3: "Iron3",
  Bronze1: "Bronze1",
  Bronze2: "Bronze2",
  Bronze3: "Bronze3",
  Silver1: "Silver1",
  Silver2: "Silver2",
  Silver3: "Silver3",
  Gold1: "Gold1",
  Gold2: "Gold2",
  Gold3: "Gold3",
  Diamond1: "Diamond1",
  Diamond2: "Diamond2",
  Diamond3: "Diamond3",
  Adamantine1: "Adamantine1",
  Adamantine2: "Adamantine2",
  // The game has not revealed the Adamantine2 -> Adamantine3 upgrades yet: the catalog serves a
  // prediction for that row, marked `predicted` (see entities/rank-lookup `isPredictedRankUp`).
  Adamantine3: "Adamantine3",
} as const

export type Rank = (typeof Rank)[keyof typeof Rank]

export const rankOrder: readonly Rank[] = Object.values(Rank)
export const firstRank: Rank = rankOrder[0] ?? Rank.Stone1
export const lastRank: Rank = rankOrder.at(-1) ?? firstRank

/** The highest rank a unit can hold in the game today. The game has not revealed the upgrades to
 *  Adamantine3 (the catalog serves a prediction), so no roster unit is above Adamantine2 yet: views of
 *  real roster state (caps, tiers, enemies, "can rank up") stop here, while planning goes up to
 *  `lastRank`. Raise it to `lastRank` once a datamine ships the real upgrades. */
export const highestReleasedRank: Rank = Rank.Adamantine2

export const rankIndex = (id: Rank): number => rankOrder.indexOf(id)

/** True for a rank above `highestReleasedRank`: its rank-up row is predicted, so the UI marks it as
 *  unconfirmed. */
export const isPredictedRank = (rank: Rank): boolean =>
  rankIndex(rank) > rankIndex(highestReleasedRank)

export const isRank = (value: string): value is Rank =>
  (rankOrder as readonly string[]).includes(value)

export const isAdamantineRank = (rank: Rank): boolean =>
  rank.startsWith("Adamantine")

export const rankAt = (index: number): Rank =>
  rankOrder[Math.min(Math.max(index, 0), rankOrder.length - 1)] ?? firstRank
