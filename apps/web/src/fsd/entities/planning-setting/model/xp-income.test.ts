import { describe, expect, it } from "vitest"

import {
  blueStarShardCharacters,
  DEFAULT_XP_ANSWERS,
  toXpByBook,
  weeklyXpBySource,
  xpIncomeMode,
  xpPerDayFrom,
} from "./xp-income"
import type { XpIncomeCalculator } from "./xp-income"

const xpByBook = {
  Common: 20,
  Uncommon: 100,
  Rare: 500,
  Epic: 2500,
  Legendary: 12_500,
  Mythic: 62_500,
}
/** Legendary books a week, V1's unit. */
const legendaryBooks = (
  answers: Partial<XpIncomeCalculator>,
  blueStars: string[] = []
) => {
  const weekly = weeklyXpBySource(
    { ...DEFAULT_XP_ANSWERS, ...answers },
    blueStars,
    xpByBook
  )
  return Object.fromEntries(
    Object.entries(weekly).map(([source, xp]) => [source, xp / 12_500])
  )
}

describe("weeklyXpBySource", () => {
  it("counts the arena league's weekly crates", () => {
    expect(legendaryBooks({ arenaLeague: "None" }).arena).toBe(0)
    expect(legendaryBooks({ arenaLeague: "HonorGuard" }).arena).toBeCloseTo(
      10.6
    )
    expect(legendaryBooks({ arenaLeague: "Captain" }).arena).toBeCloseTo(13)
    expect(legendaryBooks({ arenaLeague: "ChapterMaster" }).arena).toBeCloseTo(
      14.4
    )
  })

  it("turns the bosses of a two-week raid season into Mythic books", () => {
    // Common to Epic is 17 bosses; three more make 20,000 credits, 13.3 Mythic books a season.
    expect(
      legendaryBooks({ raidClearRarity: "Epic", extraRaidBosses: 3 }).guildRaid
    ).toBeCloseTo((20 / 1.5 / 2) * 5)
  })

  it("ignores a saved next-tier boss count once the last tier is cleared", () => {
    const books = (extraRaidBosses: number) =>
      legendaryBooks({ raidClearRarity: "Mythic", extraRaidBosses }).guildRaid
    expect(books(3)).toBe(books(0))
  })

  it("counts seven bosses per loop up to the shop's weekly limit", () => {
    const looped = { loopsRaids: true, raidLoops: 2, extraBossesAfterLoops: 3 }
    expect(legendaryBooks(looped).guildRaid).toBeCloseTo((39 / 1.5 / 2) * 5)
    expect(legendaryBooks({ ...looped, raidLoops: 50 }).guildRaid).toBe(90)
  })

  it("spends Rogue Trader currency only when the player buys books with it", () => {
    const answers = {
      hasBlueStarMow: true,
      incursionLevel: "Mythic" as const,
      onslaughtsMythicWinged: true,
      eliteEnergyPerDay: 240,
      nonEliteEnergyPerDay: 60,
    }
    expect(legendaryBooks(answers, ["orksRuntherd"]).trader).toBe(0)
    const currency = 28 + 210 / 5 + 7 * (24 * (25 / 24) + 10 * (3 / 7))
    expect(
      legendaryBooks({ ...answers, buysBooksFromRogueTrader: true }, [
        "orksRuntherd",
      ]).trader
    ).toBeCloseTo((currency / 57) * 5 + 25)
  })

  it("adds the Crusade shop's Mythic books and the player's other XP", () => {
    const books = legendaryBooks({
      crusadeBooksPerWeek: 2,
      otherXpPerWeek: 25_000,
    })
    expect(books.crusade).toBe(10)
    expect(books.other).toBe(2)
  })

  it("divides the week's total into days", () => {
    expect(
      xpPerDayFrom({ arena: 70, guildRaid: 0, trader: 7, crusade: 0, other: 0 })
    ).toBe(11)
  })
})

describe("blueStarShardCharacters", () => {
  it("lists only characters with free weekly shards at a blue star or above", () => {
    expect(
      blueStarShardCharacters([
        { unitId: "orksRuntherd", progressionIndex: "Legendary:OneBlueStar" },
        { unitId: "eldarRanger", progressionIndex: "Mythic:OneBlueStar" },
        { unitId: "orksBigMek", progressionIndex: "Epic:RedOneStar" },
        { unitId: "bellator", progressionIndex: "Mythic:OneBlueStar" },
      ])
    ).toEqual(["orksRuntherd", "eldarRanger"])
  })
})

describe("xpIncomeMode", () => {
  it("reads a typed amount first, zero as not counted", () => {
    const calculator = DEFAULT_XP_ANSWERS
    expect(xpIncomeMode({ xpPerDay: 5, calculator })).toBe("typed")
    expect(xpIncomeMode({ xpPerDay: 0, calculator })).toBe("off")
    expect(xpIncomeMode({ xpPerDay: null, calculator })).toBe("calculator")
    expect(xpIncomeMode({ xpPerDay: null, calculator: null })).toBe("off")
  })
})

describe("toXpByBook", () => {
  it("has no figures before the rules are read", () => {
    expect(toXpByBook([])).toBeUndefined()
  })
})
