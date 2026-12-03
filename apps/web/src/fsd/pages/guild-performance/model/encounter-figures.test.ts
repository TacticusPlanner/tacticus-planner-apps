import { describe, expect, it } from "vitest"

import type {
  GuildRaidEnemySummary,
  GuildRaidHit,
  GuildRaidOverall,
  GuildRaidPlayerFigures,
} from "@/entities/guild-raid/performance"

import { encounterFigures } from "./encounter-figures"
import { EMPTY_HIT_FILTERS } from "./hit-filters"

const hit = (playerId: string, damage: number, encounterIndex = 0) =>
  ({
    player: { playerId, label: playerId, isCaller: false, isFormer: false },
    damageDealt: damage,
    completedAt: "2026-11-28T10:00:00Z",
    difficulty: "Legendary",
    set: 2,
    encounterIndex,
    unitSetId: "boss",
    units: [],
  }) as unknown as GuildRaidHit

const overall = {
  hits: 10,
  players: 4,
  averageDamage: 500,
  maxDamage: 900,
  topHits: [],
} as unknown as GuildRaidOverall

const hits = [hit("a", 300), hit("b", 100), hit("a", 200, 1)]

const whole = { level: "wholeGuild", seesOthers: true } as const

describe("encounterFigures", () => {
  it("shows the summary's figures until a filter is set", () => {
    const result = encounterFigures({
      hits,
      filters: EMPTY_HIT_FILTERS,
      enemy: null,
      overall,
      ownRow: null,
      flags: whole,
    })

    expect(result.figures).toBe(overall)
    expect(result.listedHits).toBe(hits)
    expect(result.averageRatio).toBeNull()
  })

  it("follows the list at Whole guild and compares picked players with the guild", () => {
    const result = encounterFigures({
      hits,
      filters: { ...EMPTY_HIT_FILTERS, players: ["b"] },
      enemy: null,
      overall,
      ownRow: null,
      flags: whole,
    })

    expect(result.figures).toMatchObject({ hits: 1, averageDamage: 100 })
    expect(result.guild).toMatchObject({ hits: 3, averageDamage: 200 })
    expect(result.averageRatio).toBeCloseTo(0.5)
  })

  it("keeps the summary's figures between Own hits only and Whole guild, and counts the hits it cannot list", () => {
    const enemy = {
      ...overall,
      hits: 5,
      difficulty: "Legendary",
      set: 2,
      encounterIndex: 0,
    } as unknown as GuildRaidEnemySummary
    const ownRow = {
      enemies: [
        { difficulty: "Legendary", set: 2, encounterIndex: 0, hits: 2 },
      ],
    } as unknown as GuildRaidPlayerFigures

    const result = encounterFigures({
      hits,
      filters: { ...EMPTY_HIT_FILTERS, players: ["a"] },
      enemy,
      overall,
      ownRow,
      flags: { level: "ownAndTotals", seesOthers: false },
    })

    expect(result.figures).toBe(enemy)
    expect(result.own).toMatchObject({ hits: 2 })
    // Five hits on the boss, two of them in the browser.
    expect(result.hidden).toBe(3)
  })

  it("takes the caller's own figures from the list at Own hits only", () => {
    const result = encounterFigures({
      hits,
      filters: { ...EMPTY_HIT_FILTERS, targets: ["Legendary:2:0"] },
      enemy: null,
      overall,
      ownRow: null,
      flags: { level: "ownOnly", seesOthers: false },
    })

    expect(result.own).toMatchObject({ hits: 2, maxDamage: 300 })
    expect(result.figures).toBe(overall)
  })
})
