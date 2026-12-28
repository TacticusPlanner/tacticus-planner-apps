import { describe, expect, it } from "vitest"
import type { OnslaughtRewardStorageModel } from "@workspace/game-catalog"

import { shardResourceId } from "@/entities/goal-farming"
import type { FlatSupplier } from "@/entities/goal-farming"
import type { OnslaughtProgress } from "@/entities/player-data-override"

import {
  isOnslaughtProgressSaved,
  onslaughtRewardKeyForProgression,
  onslaughtShardsPerRun,
  supplyAfterUnlock,
} from "./onslaught-yield"

describe("onslaughtRewardKeyForProgression", () => {
  it("uses the current rarity's regular reward below the Mythic tier", () => {
    expect(onslaughtRewardKeyForProgression("Legendary:OneBlueStar")).toBe(
      "Legendary"
    )
    expect(onslaughtRewardKeyForProgression("Rare:TwoStars")).toBe("Rare")
  })

  it("uses the Mythic reward once the current progression is in the Mythic tier", () => {
    expect(onslaughtRewardKeyForProgression("Mythic:OneStar")).toBe("Mythic")
  })

  it("does not consider the goal target — a below-Mythic current tier stays regular (align-acquisition-source-yield-estimates)", () => {
    // Same character, current progression well below Mythic: the key never flips to Mythic
    // regardless of how far the goal's target reaches.
    expect(onslaughtRewardKeyForProgression("Epic:ThreeStars")).toBe("Epic")
  })
})

const rewards: OnslaughtRewardStorageModel[] = [
  {
    id: "Gold-3",
    sector: "Gold",
    tier: 3,
    regular: [
      { min: 1, max: 1 },
      { min: 2, max: 2 },
      { min: 3, max: 3 },
      { min: 4, max: 4 },
      { min: 5, max: 7 },
    ],
    mythic: { min: 1, max: 3 },
  },
]

const progress: OnslaughtProgress = {
  imperial: { sector: "Gold", tier: 4, isSet: true },
  xenos: { sector: "Stone", tier: 1, isSet: true },
  chaos: { sector: "Gold", tier: 3, isSet: true },
  revision: 1,
}

describe("onslaughtShardsPerRun", () => {
  it("averages the reward range for the alliance's saved position", () => {
    // Imperial is Gold 4 (sector complete), which uses the tier-3 row.
    expect(
      onslaughtShardsPerRun({
        progress,
        rewards,
        alliance: "Imperial",
        currentProgression: "Legendary:RedFourStars",
      })
    ).toEqual({ shardsPerRun: 6, available: true, progressSet: true })
  })

  it("averages over the rarities the goal's remaining shards are farmed at (apps#946)", () => {
    // Epic now, but every remaining shard is farmed after the Legendary promotion.
    expect(
      onslaughtShardsPerRun({
        progress,
        rewards,
        alliance: "Imperial",
        currentProgression: "Epic:RedThreeStars",
        shardsByRarity: { Legendary: 60 },
      })
    ).toEqual({ shardsPerRun: 6, available: true, progressSet: true })
    // 8 Epic shards (4/run, 2 runs) + 12 Legendary shards (6/run, 2 runs): 20 shards in 4 runs.
    expect(
      onslaughtShardsPerRun({
        progress,
        rewards,
        alliance: "Imperial",
        currentProgression: "Epic:RedThreeStars",
        shardsByRarity: { Epic: 8, Legendary: 12 },
      }).shardsPerRun
    ).toBe(5)
  })

  it("uses the mythic range once the current progression is Mythic", () => {
    expect(
      onslaughtShardsPerRun({
        progress,
        rewards,
        alliance: "Chaos",
        currentProgression: "Mythic:OneBlueStar",
      })
    ).toEqual({ shardsPerRun: 2, available: true, progressSet: true })
  })

  it("is unavailable when the saved position has no reward row", () => {
    expect(
      onslaughtShardsPerRun({
        progress,
        rewards,
        alliance: "Xenos",
        currentProgression: "Rare:FourStars",
      })
    ).toEqual({ shardsPerRun: 0, available: false, progressSet: true })
  })

  it("reports an alliance the player never saved instead of yielding its Stone 1 placeholder", () => {
    expect(
      onslaughtShardsPerRun({
        progress: {
          ...progress,
          chaos: { sector: "Stone", tier: 1, isSet: false },
        },
        rewards,
        alliance: "Chaos",
        currentProgression: "Legendary:RedFourStars",
      })
    ).toEqual({ shardsPerRun: 0, available: false, progressSet: false })
  })
})

describe("supplyAfterUnlock", () => {
  const supplier: FlatSupplier = {
    key: "onslaught:regular",
    resourceId: shardResourceId("kharn"),
    supplyOnDay: () => 6,
    shardsPerRun: 4,
  }
  const firstDays = (days: number) => {
    const held = supplyAfterUnlock(supplier, {
      days,
      date: "2026-01-01",
      energyTotal: 0,
      raidsTotal: 0,
    })
    return [0, 1, 2, 3].map((dayIndex) => held?.supplyOnDay(dayIndex))
  }

  it("starts the day after the unlock's last day", () => {
    expect(firstDays(2)).toEqual([0, 0, 6, 6])
  })

  it("never starts today, even with every unlock shard owned", () => {
    expect(firstDays(0)).toEqual([0, 6, 6, 6])
  })

  it("supplies nothing when the unlock can't be farmed", () => {
    expect(
      supplyAfterUnlock(supplier, {
        status: "Blocked",
        reason: "NoFarmLocation",
        resourceIds: [],
      })
    ).toBeNull()
  })
})

describe("isOnslaughtProgressSaved", () => {
  const unset = { sector: "Stone", tier: 1, isSet: false } as const

  it("is false before the progress query resolves", () => {
    expect(isOnslaughtProgressSaved(undefined, "Imperial")).toBe(false)
  })

  it("is false for an alliance the API reports as unset", () => {
    expect(
      isOnslaughtProgressSaved({ ...progress, xenos: unset }, "Xenos")
    ).toBe(false)
  })

  it("is true for a saved alliance, including a saved Stone 1", () => {
    expect(isOnslaughtProgressSaved(progress, "Xenos")).toBe(true)
  })

  it("falls back to Imperial when the unit's alliance is unknown", () => {
    expect(
      isOnslaughtProgressSaved({ ...progress, imperial: unset }, undefined)
    ).toBe(false)
  })
})
