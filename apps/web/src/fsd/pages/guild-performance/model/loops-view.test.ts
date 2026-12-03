import { describe, expect, it } from "vitest"

import type { GuildRaidLoopSummary } from "@/entities/guild-raid/performance"

import { placements, shareOfBest } from "./leaderboard-view"
import {
  groupLoops,
  loopCardTotals,
  loopTiles,
  metricValue,
  modifiersByCard,
} from "./loops-view"

const row = (
  loop: number,
  tokens: number,
  first: string,
  last: string,
  extra: Partial<GuildRaidLoopSummary> = {}
): GuildRaidLoopSummary => ({
  loop,
  unitSetId: "guildBossAvatarMagnus",
  difficulty: "Legendary",
  set: 0,
  bossHits: tokens,
  leftPrimeHits: 0,
  rightPrimeHits: 0,
  bossOutcome: "Killed",
  leftPrimeOutcome: "Killed",
  rightPrimeOutcome: "Killed",
  bombs: 0,
  members: 1,
  bossRemainingHp: 0,
  bossMaximumHp: 37_500_000,
  firstHitAt: first,
  lastHitAt: last,
  ...extra,
})

describe("loops view", () => {
  it("reads efficiency as tokens per 10M HP (spec worked example)", () => {
    const magnus = row(1, 6, "2026-11-20T10:00:00Z", "2026-11-20T12:00:00Z", {
      leftPrimeHits: 2,
      rightPrimeHits: 1,
    })

    expect(metricValue(magnus, "tokens")).toBe(9)
    expect(metricValue(magnus, "efficiency")).toBeCloseTo(2.4, 6)
    expect(
      metricValue({ ...magnus, bossMaximumHp: null }, "efficiency")
    ).toBeNull()
  })

  it("computes the season tiles (spec worked example)", () => {
    const loops = [
      row(1, 52, "2026-11-20T10:00:00Z", "2026-11-22T10:00:00Z"),
      row(2, 45, "2026-11-22T11:00:00Z", "2026-11-25T10:00:00Z"),
      row(3, 41, "2026-11-25T11:00:00Z", "2026-11-27T22:00:00Z", {
        rightPrimeOutcome: "Skipped",
      }),
      row(4, 10, "2026-11-28T08:00:00Z", "2026-11-28T09:00:00Z", {
        bossOutcome: "Alive",
      }),
    ]

    const tiles = loopTiles(loops)

    expect(tiles.completed).toBe(3)
    expect(tiles.daysPerLoop).toBeCloseTo(7.5 / 3, 6)
    expect(tiles.tokensPerLoop).toBeCloseTo((52 + 45 + 41) / 3, 6)
    expect(tiles.firstLoopTokens).toBe(52)
    expect(tiles.skippedPrimes).toEqual([
      {
        unitSetId: "guildBossAvatarMagnus",
        difficulty: "Legendary",
        set: 0,
        loop: 3,
        side: "right",
      },
    ])
    expect(tiles.nowAt).toEqual({ difficulty: "Legendary", set: 0 })
  })

  it("names the least efficient boss and the skipped primes among the shown cards only", () => {
    const loops = [
      // A first-pass set off the cards: costly and with a skipped prime, but not shown.
      row(1, 90, "2026-11-20T10:00:00Z", "2026-11-20T11:00:00Z", {
        leftPrimeOutcome: "Skipped",
      }),
      row(1, 20, "2026-11-20T12:00:00Z", "2026-11-20T13:00:00Z", {
        difficulty: "Mythic",
        set: 2,
      }),
      row(2, 10, "2026-11-21T10:00:00Z", "2026-11-21T11:00:00Z", {
        difficulty: "Mythic",
        set: 2,
      }),
    ]

    const tiles = loopTiles(loops, (card) => card.difficulty === "Mythic")

    expect(tiles.leastEfficient).toMatchObject({
      difficulty: "Mythic",
      set: 2,
    })
    expect(tiles.skippedPrimes).toEqual([])
    expect(tiles.tokensPerLoop).toBe(110)
  })

  it("orders boss cards by rarity then set", () => {
    const cards = groupLoops([
      row(1, 1, "2026-11-20T10:00:00Z", "2026-11-20T10:00:00Z", {
        difficulty: "Mythic",
        set: 0,
      }),
      row(1, 1, "2026-11-20T10:00:00Z", "2026-11-20T10:00:00Z", { set: 2 }),
      row(1, 1, "2026-11-20T10:00:00Z", "2026-11-20T10:00:00Z", { set: 1 }),
    ])

    expect(cards.map((card) => card.key)).toEqual([
      "Legendary:1",
      "Legendary:2",
      "Mythic:0",
    ])
  })
})

describe("leaderboard view", () => {
  it("shares ranks between ties and sizes bars by the best hit (spec worked example)", () => {
    expect(placements([3_100_000, 2_480_000, 2_480_000])).toEqual([1, 2, 2])
    expect(
      [3_100_000, 2_480_000, 2_480_000].map((damage) =>
        shareOfBest(damage, 3_100_000)
      )
    ).toEqual([100, 80, 80])
  })
})

describe("modifiersByCard", () => {
  const encounter = (
    difficulty: "Legendary" | "Mythic",
    set: number,
    encounterIndex: number,
    text: string | null
  ) => ({
    difficulty,
    set,
    encounterIndex,
    encounterType:
      encounterIndex === 0 ? ("Boss" as const) : ("SideBoss" as const),
    unitSetId: "x",
    text,
  })

  it("keys the texts by boss card and leaves out the empty ones", () => {
    const cards = modifiersByCard([
      encounter("Legendary", 2, 0, "+50% crit damage"),
      encounter("Legendary", 2, 1, "  "),
      encounter("Legendary", 2, 2, "Immune to bleed"),
      encounter("Mythic", 0, 1, null),
    ])

    expect(cards.get("Legendary:2")).toEqual({
      boss: "+50% crit damage",
      right: "Immune to bleed",
    })
    expect(cards.has("Mythic:0")).toBe(false)
  })
})

describe("loopCardTotals", () => {
  it("adds up a card's loops in loop order and averages the efficiency over the loops with boss HP", () => {
    const [card] = groupLoops([
      row(2, 4, "2026-11-21T10:00:00Z", "2026-11-21T11:00:00Z", {
        leftPrimeHits: 1,
        bossOutcome: "Alive",
      }),
      row(1, 6, "2026-11-20T10:00:00Z", "2026-11-20T12:00:00Z", {
        rightPrimeHits: 2,
      }),
      row(3, 0, "2026-11-22T10:00:00Z", "2026-11-22T10:00:00Z", {
        bossOutcome: "NotStarted",
        bossMaximumHp: null,
      }),
    ])

    const totals = loopCardTotals(card!)

    expect(totals.rows.map((loop) => loop.loop)).toEqual([1, 2, 3])
    expect(totals).toMatchObject({
      tokens: 13,
      bossHits: 10,
      leftPrimeHits: 1,
      rightPrimeHits: 2,
      killed: 1,
      reached: 2,
    })
    // 8 and 5 tokens on 37.5M HP: 2.13 and 1.33 per 10M; the loop without HP is left out.
    expect(totals.efficiency).toBeCloseTo((8 / 3.75 + 5 / 3.75) / 2)
  })
})
