import { describe, expect, it } from "vitest"

import {
  effectiveStartProgression,
  regularOnslaughtRewardKey,
  regularOnslaughtYield,
} from "./onslaught-yield"

// Gold 3: Epic 10–11 (10.5/run), Legendary 19–21 (20/run).
const rewards: Record<string, { min: number; max: number }> = {
  Epic: { min: 10, max: 11 },
  Legendary: { min: 19, max: 21 },
}
const rewardFor = (key: string) => rewards[key]

describe("regularOnslaughtYield (apps#946)", () => {
  it("prices each farming rarity at its own reward row", () => {
    const result = regularOnslaughtYield({
      shards: 310,
      shardsByRarity: { Epic: 60, Legendary: 250 },
      fallbackRarity: "Epic",
      rewardFor,
    })
    // ceil(60 / 10.5) + ceil(250 / 20) = 6 + 13
    expect(result?.tokens).toBe(19)
    // 310 shards over 60 / 10.5 + 250 / 20 runs
    expect(result?.avgShardsPerRun).toBeCloseTo(310 / (60 / 10.5 + 12.5))
  })

  it("uses only the Legendary row when every remaining shard is farmed at Legendary", () => {
    const result = regularOnslaughtYield({
      shards: 760,
      shardsByRarity: { Legendary: 760 },
      fallbackRarity: "Epic",
      rewardFor,
    })
    expect(result).toEqual({ avgShardsPerRun: 20, tokens: 38 })
  })

  it("falls back to one rarity without a split", () => {
    expect(
      regularOnslaughtYield({ shards: 21, fallbackRarity: "Epic", rewardFor })
    ).toEqual({ avgShardsPerRun: 10.5, tokens: 2 })
  })

  it("still reports the per-run yield when nothing is left to farm", () => {
    expect(
      regularOnslaughtYield({
        shards: 0,
        fallbackRarity: "Legendary",
        rewardFor,
      })
    ).toEqual({ avgShardsPerRun: 20, tokens: 0 })
  })

  it("supplies nothing when a farming rarity has no reward row", () => {
    expect(
      regularOnslaughtYield({
        shards: 30,
        shardsByRarity: { Rare: 10, Epic: 20 },
        fallbackRarity: "Rare",
        rewardFor,
      })
    ).toBeUndefined()
  })
})

describe("effectiveStartProgression", () => {
  it("takes the later of the goal's start and the roster's progression", () => {
    expect(
      effectiveStartProgression("Legendary:RedThreeStars", "Epic:RedThreeStars")
    ).toBe("Legendary:RedThreeStars")
    expect(
      effectiveStartProgression("Epic:RedOneStar", "Epic:RedThreeStars")
    ).toBe("Epic:RedThreeStars")
    expect(effectiveStartProgression("Epic:RedOneStar", undefined)).toBe(
      "Epic:RedOneStar"
    )
  })
})

describe("regularOnslaughtRewardKey", () => {
  it("reads the Legendary row for a Mythic unit", () => {
    expect(regularOnslaughtRewardKey("Epic")).toBe("Epic")
    expect(regularOnslaughtRewardKey("Mythic")).toBe("Legendary")
  })
})
