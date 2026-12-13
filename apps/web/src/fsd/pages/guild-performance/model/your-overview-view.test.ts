import { describe, expect, it } from "vitest"

import { fmtCompact } from "@/entities/guild-raid/performance"

import type {
  GuildRaidHit,
  GuildRaidPlayerFigures,
  GuildRaidSummary,
} from "@/entities/guild-raid/performance"

import {
  bestHits,
  copyLinesFromFigures,
  discordRarities,
  encounterComparison,
  yourSeason,
} from "./your-overview-view"

type Enemy = NonNullable<GuildRaidSummary["enemies"]>[number]

const me = { playerId: "me", label: "Kaela", isCaller: true, isFormer: false }
const other = {
  playerId: "p-2",
  label: "Varro",
  isCaller: false,
  isFormer: false,
}

const enemy = (
  unitSetId: string,
  difficulty: "Legendary" | "Mythic",
  set: number,
  averageDamage: number,
  maxDamage: number | null = null
): Enemy => ({
  unitSetId,
  difficulty,
  encounterType: "Boss",
  bossId: unitSetId,
  set,
  encounterIndex: 0,
  hits: 10,
  players: 5,
  averageDamage,
  maxDamage,
  topHits: [],
})

const hiveTyrant = enemy("hiveTyrant", "Legendary", 1, 1_600_000, 2_880_000)
const magnus = enemy("magnus", "Mythic", 0, 2_000_000, 3_000_000)

const mine = (
  source: Enemy,
  averageDamage: number,
  maxDamage: number
): GuildRaidPlayerFigures["enemies"][number] => ({
  unitSetId: source.unitSetId,
  difficulty: source.difficulty,
  set: source.set,
  encounterIndex: 0,
  hits: 3,
  averageDamage,
  maxDamage,
  pi: averageDamage / source.averageDamage,
})

const callerRow: GuildRaidPlayerFigures = {
  player: me,
  hits: 16,
  bombs: 3,
  damage: 21_840_000,
  averageDamage: 1_365_000,
  maxDamage: 2_880_000,
  pi: 1.09,
  enemies: [mine(hiveTyrant, 2_210_000, 2_880_000)],
}

const summary = (overrides: Partial<GuildRaidSummary> = {}) =>
  ({
    season: 114,
    seasons: [],
    filter: {
      bosses: [],
      automatic: true,
      encounters: "Boss",
      damage: "Battle",
      kills: "Exclude",
      excludedPlayers: [],
    },
    availableBosses: [],
    totals: null,
    overall: {
      hits: 386,
      players: 24,
      averageDamage: 1_068_800,
      maxDamage: 3_000_000,
      topHits: [],
    },
    enemies: [hiveTyrant, magnus],
    loops: null,
    comps: null,
    players: [callerRow],
    ...overrides,
  }) as GuildRaidSummary

const hit = (
  source: Enemy,
  damage: number,
  player = me,
  minute = 0
): GuildRaidHit =>
  ({
    player,
    unitSetId: source.unitSetId,
    difficulty: source.difficulty,
    set: source.set,
    encounterIndex: 0,
    damageDealt: damage,
    remainingHp: 1,
    completedAt: `2026-11-20T10:${String(minute).padStart(2, "0")}:00Z`,
    units: [],
  }) as unknown as GuildRaidHit

describe("yourSeason", () => {
  it("computes the spec's worked example", () => {
    const season = yourSeason(summary())!

    expect(Math.round(season.fairShare!)).toBe(17_189_867)
    expect(Math.round((season.damageRatio! - 1) * 100)).toBe(27)
    expect(season.bombs).toBe(3)
    expect(season.guildHits).toBe(386)
    expect(season.best).toEqual({ enemy: hiveTyrant, guildBest: true })
  })

  it("leaves out what Own hits only cannot see", () => {
    const season = yourSeason(
      summary({
        overall: {
          hits: null,
          players: null,
          averageDamage: 1_068_800,
          maxDamage: null,
          topHits: null,
        } as unknown as GuildRaidSummary["overall"],
        enemies: [{ ...hiveTyrant, maxDamage: null }, magnus],
      })
    )!

    expect(season.fairShare).toBeNull()
    expect(season.damageRatio).toBeNull()
    expect(season.guildHits).toBeNull()
    expect(season.bombs).toBe(3)
    expect(season.best?.guildBest).toBe(false)
  })

  it("counts bombs only while the damage filter is Battle, and is null without hits", () => {
    const bombsFilter = summary()
    bombsFilter.filter.damage = "Bomb"
    expect(yourSeason(bombsFilter)!.bombs).toBeNull()
    expect(yourSeason(summary({ players: [] }))).toBeNull()
  })
})

describe("encounterComparison", () => {
  it("compares the caller's average with the guild's on one shared scale", () => {
    const comparison = encounterComparison(summary())

    expect(comparison.rows).toHaveLength(1)
    expect(comparison.rows[0]?.you).toMatchObject({
      average: 2_210_000,
      band: "above",
    })
    expect(Math.round((comparison.rows[0]!.you!.ratio - 1) * 100)).toBe(38)
    expect(comparison.scale).toBe(2_210_000)
  })

  it("keeps the guild averages without a hit of the caller's", () => {
    const comparison = encounterComparison(summary({ players: [] }))
    expect(comparison.rows.map((row) => [row.key, row.you])).toEqual([
      ["Legendary:1:0", null],
      ["Mythic:0:0", null],
    ])
  })
})

describe("bestHits", () => {
  it("lists the caller's best hits, fewer than five when there are fewer", () => {
    const hits = [
      hit(hiveTyrant, 1_200_000, me, 1),
      hit(hiveTyrant, 2_880_000, me, 2),
      hit(magnus, 9_000_000, other, 3),
      hit(magnus, 2_300_000, me, 4),
    ]
    const best = bestHits(summary(), hits)

    expect(best.map((entry) => entry.hit.damageDealt)).toEqual([
      2_880_000, 2_300_000, 1_200_000,
    ])
    expect(best.map((entry) => entry.band)).toEqual([
      "above",
      "around",
      "below",
    ])
  })
})

describe("bestHits at its edges", () => {
  it("keeps exactly the caller's five best of more", () => {
    const damages = [
      1_100_000, 2_900_000, 1_500_000, 2_200_000, 900_000, 2_600_000, 1_800_000,
    ]
    const hits = damages.map((damage, index) =>
      hit(hiveTyrant, damage, me, index)
    )

    expect(
      bestHits(summary(), hits).map((entry) => entry.hit.damageDealt)
    ).toEqual([2_900_000, 2_600_000, 2_200_000, 1_800_000, 1_500_000])
  })

  it("leaves the % and band out where the encounter has no guild average", () => {
    const unknown = enemy("ghazghkull", "Legendary", 3, 1_000_000)
    const [entry] = bestHits(summary(), [hit(unknown, 1_000_000, me, 1)])

    expect(entry).toMatchObject({ ratio: null, band: null })
  })
})

describe("discordRarities", () => {
  it("gives no lines without the caller's hits", () => {
    expect(discordRarities([])).toEqual([])
    expect(discordRarities([hit(magnus, 9_000_000, other)])).toEqual([])
  })

  it("gives one line per rarity of the caller's hits, highest first", () => {
    const lines = discordRarities([
      hit(hiveTyrant, 1_000_000),
      hit(hiveTyrant, 2_880_000),
      hit(magnus, 2_000_000),
      hit(magnus, 9_000_000, other),
    ])

    expect(lines).toEqual([
      {
        difficulty: "Mythic",
        hits: 1,
        average: 2_000_000,
        best: 2_000_000,
        bestUnitSetId: "magnus",
      },
      {
        difficulty: "Legendary",
        hits: 2,
        average: 1_940_000,
        best: 2_880_000,
        bestUnitSetId: "hiveTyrant",
      },
    ])
  })
})

/** A per-enemy row of the caller's figures, from its hits and damage. */
const enemyFigures = (
  unitSetId: string,
  difficulty: "Legendary" | "Mythic",
  hits: number,
  damage: number,
  maxDamage: number
) => ({
  unitSetId,
  difficulty,
  set: 0,
  encounterIndex: 0,
  hits,
  averageDamage: damage / hits,
  maxDamage,
  pi: 1,
})

describe("copyLinesFromFigures", () => {
  it("sums a rarity's hits and damage over its enemies and names the best one's boss", () => {
    const lines = copyLinesFromFigures([
      enemyFigures(
        "guildBossAvatarHiveTyrant",
        "Legendary",
        7,
        9_800_000,
        2_100_000
      ),
      enemyFigures(
        "guildBossAvatarMagnus",
        "Legendary",
        5,
        6_200_000,
        2_880_000
      ),
    ])

    expect(lines).toHaveLength(1)
    const legendary = lines.at(0)
    expect(legendary).toMatchObject({
      difficulty: "Legendary",
      hits: 12,
      best: 2_880_000,
      bestUnitSetId: "guildBossAvatarMagnus",
    })
    // 16,000,000 / 12, which the line reads as "average 1.33M".
    expect(legendary?.average).toBeCloseTo(1_333_333.33, 1)
    expect(fmtCompact(legendary?.average, "en-US")).toBe("1.33M")
    expect(fmtCompact(legendary?.best, "en-US")).toBe("2.88M")
  })

  it("lists the highest rarity first and skips enemies without hits", () => {
    expect(
      copyLinesFromFigures([
        enemyFigures(
          "guildBossAvatarMagnus",
          "Legendary",
          5,
          6_200_000,
          2_880_000
        ),
        enemyFigures(
          "guildBossAvatarMortarion",
          "Mythic",
          2,
          1_800_000,
          1_000_000
        ),
        { ...enemyFigures("guildBossAvatarGhaz", "Mythic", 1, 0, 0), hits: 0 },
      ]).map((line) => [line.difficulty, line.hits])
    ).toEqual([
      ["Mythic", 2],
      ["Legendary", 5],
    ])
  })
})
