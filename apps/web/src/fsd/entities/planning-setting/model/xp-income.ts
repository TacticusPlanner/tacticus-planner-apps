import type { ProgressionRulesStorageModel } from "@workspace/game-catalog"
import { progressionIndex } from "@workspace/game-domain"
import type { Progression, Rarity } from "@workspace/game-domain"

import type { ApiSchemas } from "@/shared/api"

/** The account's XP income: a typed amount, or the calculator's saved answers. */
export type XpIncome = ApiSchemas["XpIncome"]
export type XpIncomeCalculator = ApiSchemas["XpIncomeCalculator"]

/** The XP one book of each rarity gives. */
export type XpByBook = Readonly<Record<Rarity, number>>

/** Where the plan's XP a day comes from. */
export type XpIncomeMode = "off" | "typed" | "calculator"

export const NO_XP_INCOME: XpIncome = { xpPerDay: null, calculator: null }

/** The calculator's answers before the player changes any: the lowest league with books and one raid clear. */
export const DEFAULT_XP_ANSWERS: XpIncomeCalculator = {
  arenaLeague: "HonorGuard",
  loopsRaids: false,
  raidClearRarity: "Epic",
  extraRaidBosses: 0,
  raidLoops: 1,
  extraBossesAfterLoops: 0,
  buysBooksFromRogueTrader: false,
  hasBlueStarMow: false,
  incursionLevel: "Legendary12",
  onslaughtsMythicWinged: false,
  eliteEnergyPerDay: 0,
  nonEliteEnergyPerDay: 0,
  crusadeBooksPerWeek: 0,
  otherXpPerWeek: 0,
}

export function xpIncomeMode(income: XpIncome): XpIncomeMode {
  if (income.xpPerDay !== null) return income.xpPerDay > 0 ? "typed" : "off"
  return income.calculator ? "calculator" : "off"
}

/** Books a week from the arena's league crates. */
const ARENA_BOOKS: Readonly<
  Record<XpIncomeCalculator["arenaLeague"], Partial<Record<Rarity, number>>>
> = {
  None: {},
  HonorGuard: { Epic: 18, Legendary: 7 },
  Captain: { Epic: 20, Legendary: 4, Mythic: 1 },
  ChapterMaster: { Epic: 22, Legendary: 5, Mythic: 1 },
}

/** Guild Raid bosses beaten in a season once every tier up to this one is cleared. */
const BOSSES_THROUGH: Readonly<
  Record<XpIncomeCalculator["raidClearRarity"], number>
> = { Common: 4, Uncommon: 8, Rare: 12, Epic: 17, Legendary: 22, Mythic: 24 }
/** Whether a tier follows this one; a saved boss count for the next tier means nothing at the last. */
export const hasNextRaidTier = (
  rarity: XpIncomeCalculator["raidClearRarity"]
): boolean => rarity !== "Mythic"
/** A loop starts again at the first Legendary boss: five Legendary bosses and two Mythic. */
export const BOSSES_PER_LOOP = 7
const CREDITS_PER_BOSS = 1000
const CREDITS_PER_MYTHIC_BOOK = 1500
/** The guild shop's weekly limit. */
const MAX_RAID_MYTHIC_BOOKS_PER_WEEK = 18
const WEEKS_PER_RAID_SEASON = 2

/** Rogue Trader currency one Mythic book costs. */
const CURRENCY_PER_MYTHIC_BOOK = 57
const WEEKS_PER_INCURSION_MONTH = 5
const INCURSION_CURRENCY: Readonly<
  Record<XpIncomeCalculator["incursionLevel"], number>
> = { Legendary10: 203, Legendary12: 231, Mythic: 210 }
const ONSLAUGHT_MYTHIC_BOOKS_PER_WEEK = 5
export const ELITE_RAID_ENERGY = 10
export const NON_ELITE_RAID_ENERGY = 6
const CURRENCY_PER_ELITE_RAID = 25 / 24
const CURRENCY_PER_NON_ELITE_RAID = 3 / 7

/** Characters whose shards the player gets every week without farming them, and how many. At a blue
 *  star the shards turn into Rogue Trader currency. */
const WEEKLY_SHARD_CHARACTERS: ReadonlyMap<string, number> = new Map([
  ["orksRuntherd", 28], // Salvage Run
  ["deathBlightlord", 17], // Guild Raid bosses
  ["orksKillaKan", 17], // Arena crates
  ["eldarAutarch", 21], // Daily missions
  ["orksBigMek", 6], // Weekly event
  ["eldarRanger", 6], // Tournament Arena
])

/** The `WEEKLY_SHARD_CHARACTERS` the roster holds at a blue star or above. */
export function blueStarShardCharacters(
  characters: readonly { unitId: string; progressionIndex: Progression }[]
): string[] {
  const blueStar = progressionIndex("Legendary:OneBlueStar")
  return characters
    .filter(
      (unit) =>
        WEEKLY_SHARD_CHARACTERS.has(unit.unitId) &&
        progressionIndex(unit.progressionIndex) >= blueStar
    )
    .map((unit) => unit.unitId)
}

export type XpSource = "arena" | "guildRaid" | "trader" | "crusade" | "other"

/** The XP a week each source gives (V1's XP income math, plus the Crusade shop). */
export function weeklyXpBySource(
  answers: XpIncomeCalculator,
  blueStarCharacterIds: readonly string[],
  xpByBook: XpByBook
): Record<XpSource, number> {
  const arena = ARENA_BOOKS[answers.arenaLeague]
  const bosses = answers.loopsRaids
    ? BOSSES_THROUGH.Legendary +
      answers.raidLoops * BOSSES_PER_LOOP +
      answers.extraBossesAfterLoops
    : BOSSES_THROUGH[answers.raidClearRarity] +
      (hasNextRaidTier(answers.raidClearRarity) ? answers.extraRaidBosses : 0)
  const raidBooks = Math.min(
    (bosses * CREDITS_PER_BOSS) /
      CREDITS_PER_MYTHIC_BOOK /
      WEEKS_PER_RAID_SEASON,
    MAX_RAID_MYTHIC_BOOKS_PER_WEEK
  )
  return {
    arena:
      (arena.Epic ?? 0) * xpByBook.Epic +
      (arena.Legendary ?? 0) * xpByBook.Legendary +
      (arena.Mythic ?? 0) * xpByBook.Mythic,
    guildRaid: raidBooks * xpByBook.Mythic,
    trader: answers.buysBooksFromRogueTrader
      ? traderBooksPerWeek(answers, blueStarCharacterIds) * xpByBook.Mythic
      : 0,
    crusade: answers.crusadeBooksPerWeek * xpByBook.Mythic,
    other: answers.otherXpPerWeek,
  }
}

/** Mythic books a week for the Rogue Trader currency the answers add up to. */
function traderBooksPerWeek(
  answers: XpIncomeCalculator,
  blueStarCharacterIds: readonly string[]
): number {
  const shards = blueStarCharacterIds.reduce(
    (sum, id) => sum + (WEEKLY_SHARD_CHARACTERS.get(id) ?? 0),
    0
  )
  const incursion = answers.hasBlueStarMow
    ? INCURSION_CURRENCY[answers.incursionLevel] / WEEKS_PER_INCURSION_MONTH
    : 0
  const raids =
    7 *
    ((answers.eliteEnergyPerDay / ELITE_RAID_ENERGY) * CURRENCY_PER_ELITE_RAID +
      (answers.nonEliteEnergyPerDay / NON_ELITE_RAID_ENERGY) *
        CURRENCY_PER_NON_ELITE_RAID)
  return (
    (shards + incursion + raids) / CURRENCY_PER_MYTHIC_BOOK +
    (answers.onslaughtsMythicWinged ? ONSLAUGHT_MYTHIC_BOOKS_PER_WEEK : 0)
  )
}

/** XP a day from a week's sources. */
export const xpPerDayFrom = (weekly: Record<XpSource, number>): number =>
  Object.values(weekly).reduce((sum, xp) => sum + xp, 0) / 7

/** A module-level selector for `useCatalogDataset("progression-rules", …)`. */
export function toXpByBook(
  records: readonly Pick<ProgressionRulesStorageModel, "xpBooks">[]
): XpByBook | undefined {
  const books = records[0]?.xpBooks
  if (!books) return undefined
  const xp = {
    Common: 0,
    Uncommon: 0,
    Rare: 0,
    Epic: 0,
    Legendary: 0,
    Mythic: 0,
  }
  for (const book of books) xp[book.rarity] = book.xpIncrease
  return xp
}
