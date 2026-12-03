import { describe, expect, it } from "vitest"

import type { GuildRaidHit } from "@/entities/guild-raid/performance"

import { enemyKey, figuresOf, setRanges, targetRank } from "./damage-view"

describe("enemyKey", () => {
  it("keys an enemy by its position, so two primes with the same unit stay apart", () => {
    const left = {
      unitSetId: "menhir",
      difficulty: "Mythic" as const,
      set: 1,
      encounterIndex: 1,
    }
    const right = { ...left, encounterIndex: 2 }

    expect(enemyKey(left)).toBe("Mythic:1:1")
    expect(enemyKey(right)).not.toBe(enemyKey(left))
  })
})

const hit = (playerId: string, damage: number, completedAt: string) =>
  ({
    player: { playerId, label: playerId, isCaller: false, isFormer: false },
    damageDealt: damage,
    completedAt,
    units: [],
  }) as unknown as GuildRaidHit

describe("figuresOf", () => {
  it("counts hits and distinct players, averages them, and keeps the earlier of two equal best hits", () => {
    const early = hit("b", 300, "2026-11-28T10:00:00Z")
    const figures = figuresOf([
      hit("a", 100, "2026-11-28T09:00:00Z"),
      hit("b", 300, "2026-11-29T10:00:00Z"),
      early,
      hit("a", 200, "2026-11-28T11:00:00Z"),
    ])

    expect(figures).toMatchObject({
      hits: 4,
      players: 2,
      averageDamage: 225,
      maxDamage: 300,
    })
    expect(figures.topHits).toEqual([
      { damage: 300, units: [], player: early.player },
    ])
  })

  it("has no average or best without hits", () => {
    expect(figuresOf([])).toEqual({
      hits: 0,
      players: 0,
      averageDamage: null,
      maxDamage: null,
      topHits: [],
    })
  })
})

describe("targetRank", () => {
  it("orders by rarity, then set, then the boss before its primes", () => {
    const at = (
      difficulty: "Legendary" | "Mythic",
      set: number,
      encounterIndex: number
    ) => targetRank({ difficulty, set, encounterIndex })
    expect(at("Legendary", 4, 2)).toBeLessThan(at("Mythic", 0, 0))
    expect(at("Mythic", 0, 2)).toBeLessThan(at("Mythic", 1, 0))
    expect(at("Mythic", 1, 0)).toBeLessThan(at("Mythic", 1, 1))
  })
})

describe("setRanges", () => {
  it("groups each rarity's sets into runs, highest rarity first", () => {
    expect(
      setRanges([
        { difficulty: "Legendary", set: 3 },
        { difficulty: "Mythic", set: 0 },
        { difficulty: "Legendary", set: 4 },
        { difficulty: "Mythic", set: 1 },
        { difficulty: "Mythic", set: 3 },
        { difficulty: "Mythic", set: 1 },
      ])
    ).toEqual([
      { difficulty: "Mythic", runs: ["1–2", "4"] },
      { difficulty: "Legendary", runs: ["4–5"] },
    ])
  })
})
