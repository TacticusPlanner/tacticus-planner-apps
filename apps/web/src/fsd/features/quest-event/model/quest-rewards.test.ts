import { describe, expect, it } from "vitest"
import { questEventsFixture } from "@workspace/game-catalog/testing"

import {
  crateTrack,
  questRewardsLeft,
  questShards,
  shardMeaning,
} from "./quest-rewards"
import { questTokenPlan } from "./quest-token-plan"

const crates = [
  { number: 2, points: 1800 },
  { number: 1, points: 1000 },
  { number: 3, points: 2500 },
]

describe("crateTrack", () => {
  it("marks opened crates and the next one with the points it needs", () => {
    const track = crateTrack(crates, {
      total: 1200,
      nextCrate: { number: 2, points: 1800 } as never,
    })

    expect(track.map((view) => view.crate.number)).toEqual([1, 2, 3])
    expect(track.map((view) => view.opened)).toEqual([true, false, false])
    expect(track[1]).toMatchObject({ next: true, pointsToGo: 600 })
    expect(track[2]).toMatchObject({ next: false, pointsToGo: 1300 })
  })
})

describe("questShards", () => {
  it("counts a shard per won battle, plus 2 per medal with the bundle", () => {
    const medals = [...Array.from({ length: 10 }, () => 3), 1, 0]

    expect(questShards(medals, 0)).toEqual({
      earned: 11,
      max: 17,
      reachable: 6,
      medalsLeft: 20,
    })
    expect(questShards(medals, 2)).toEqual({
      earned: 73,
      max: 119,
      reachable: 46,
      medalsLeft: 20,
    })
  })

  it("uses the served shards per medal", () => {
    expect(questShards([], 3).max).toBe(17 + 51 * 3)
  })

  it("pays one shard for a won battle whatever its medals", () => {
    expect(questShards([1], 0).earned).toBe(1)
    expect(questShards([3], 0).earned).toBe(1)
    expect(questShards([0], 0).earned).toBe(0)
  })
})

describe("shardMeaning", () => {
  const unlockCostByRarity = new Map([["Rare", { shards: 40 }]])
  const ascensionCostByProgression = new Map([
    ["Common:OneStar", { shards: 10, mythicShards: 0 }],
    ["Common:TwoStars", { shards: 15, mythicShards: 0 }],
    ["Uncommon:TwoStars", { shards: 20, mythicShards: 0 }],
    ["Uncommon:ThreeStars", { shards: 30, mythicShards: 0 }],
  ])
  const base = {
    initialRarity: "Rare",
    unlockCostByRarity,
    ascensionCostByProgression,
  }

  it("weighs the unlock cost of a hero not owned against held plus maximum shards", () => {
    expect(
      shardMeaning({
        ...base,
        shards: questShards([3, 3], 0),
        owned: null,
        notOwnedShards: 12,
      })
    ).toEqual({ kind: "unlock", cost: 40, spare: -11, reachedSoFar: false })
  })

  it("walks the ascension costs an owned hero's shards cover", () => {
    expect(
      shardMeaning({
        ...base,
        shards: questShards([3, 3], 2),
        owned: { progression: "Common:None", shards: 5 },
        notOwnedShards: null,
      })
    ).toEqual({
      kind: "ascend",
      steps: [
        "Common:OneStar",
        "Common:TwoStars",
        "Uncommon:TwoStars",
        "Uncommon:ThreeStars",
      ],
      reachedSoFar: 1,
      spare: 49,
    })
  })

  it("is unknown without the cost tables", () => {
    expect(
      shardMeaning({
        shards: questShards([], 0),
        owned: null,
        notOwnedShards: 0,
        initialRarity: "Rare",
        unlockCostByRarity: undefined,
        ascensionCostByProgression: undefined,
      })
    ).toEqual({ kind: "unknown" })
  })
})

describe("questTokenPlan", () => {
  const bank = questEventsFixture[0]!.tokens
  const startMs = Date.parse("2026-10-21T00:00:00Z")
  const endMs = Date.parse("2026-10-24T00:00:00Z")

  it("counts tokens held plus the regen to the end, and when the bank fills", () => {
    const plan = questTokenPlan({
      phase: "running",
      bank,
      startMs,
      endMs,
      nowMs: Date.parse("2026-10-23T14:00:00Z"),
      tokens: { count: 5, atUtc: "2026-10-23T14:00:00Z" },
      battlesToImprove: 4,
    })

    expect(plan).toEqual({
      kind: "running",
      bankMax: 6,
      attempts: 10,
      assumedFull: false,
      battlesToImprove: 4,
      spare: 6,
      bankFullMs: Date.parse("2026-10-23T16:00:00Z"),
      bankFullNow: false,
    })
  })

  it("plans from the quest's served bank and caps an entry at it", () => {
    const plan = questTokenPlan({
      phase: "running",
      bank: { max: 4, regenSeconds: 3600, regenAmount: 2 },
      startMs,
      endMs,
      nowMs: Date.parse("2026-10-23T20:00:00Z"),
      tokens: { count: 9, atUtc: "2026-10-23T20:00:00Z" },
      battlesToImprove: 0,
    })

    // 4 held (the entry capped at the bank) plus 4 hourly ticks of 2; the bank is full now.
    expect(plan).toMatchObject({
      bankMax: 4,
      attempts: 12,
      bankFullMs: Date.parse("2026-10-23T20:00:00Z"),
      bankFullNow: true,
    })
  })

  it("counts a full bank entered after the last clock tick as full now", () => {
    const plan = questTokenPlan({
      phase: "running",
      bank,
      startMs,
      endMs,
      nowMs: Date.parse("2026-10-23T14:00:00Z"),
      tokens: { count: 6, atUtc: "2026-10-23T14:00:30Z" },
      battlesToImprove: 4,
    })

    expect(plan).toMatchObject({ bankFullNow: true })
  })

  it("assumes a full bank without an entry", () => {
    expect(
      questTokenPlan({
        phase: "running",
        bank,
        startMs,
        endMs,
        nowMs: startMs,
        tokens: null,
        battlesToImprove: 17,
      })
    ).toMatchObject({ attempts: 42, assumedFull: true, bankFullMs: null })
  })

  it("previews the whole quest's attempts and closes in the claim window", () => {
    const params = {
      bank,
      startMs,
      endMs,
      nowMs: startMs,
      tokens: null,
      battlesToImprove: 0,
    }
    expect(questTokenPlan({ ...params, phase: "preview" })).toEqual({
      kind: "preview",
      attempts: 42,
    })
    expect(questTokenPlan({ ...params, phase: "claim" })).toEqual({
      kind: "closed",
    })
  })
})

describe("questRewardsLeft", () => {
  const crate = (
    number: number,
    points: number,
    rewards: { type: string; min: number; max: number; rarity?: string }[]
  ) => ({ number, points, rewards })
  const crates = [
    crate(1, 100, [{ type: "Coins", min: 1000, max: 1000 }]),
    crate(2, 200, [
      { type: "Coins", min: 2000, max: 2000 },
      { type: "XpBook", min: 1, max: 2, rarity: "Rare" },
    ]),
    crate(3, 300, [
      { type: "XpBook", min: 2, max: 3, rarity: "Rare" },
      { type: "XpBook", min: 1, max: 1, rarity: "Epic" },
    ]),
  ]

  it("sums the unopened crates and counts the medals and shards still to win", () => {
    const left = questRewardsLeft(
      questShards([3, 2], 2),
      crateTrack(crates, { total: 150, nextCrate: null })
    )

    expect(left).toEqual({
      medals: 46,
      shards: 107,
      crates: 2,
      rewards: [
        { type: "Coins", min: 2000, max: 2000 },
        { type: "XpBook", min: 3, max: 5, rarity: "Rare" },
        { type: "XpBook", min: 1, max: 1, rarity: "Epic" },
      ],
    })
  })

  it("counts no crates when the crate track is unavailable", () => {
    expect(questRewardsLeft(questShards([], 0), null)).toMatchObject({
      medals: 51,
      shards: 17,
      crates: 0,
      rewards: [],
    })
  })
})
