import { describe, expect, it } from "vitest"
import type { ShopShardOffer } from "@workspace/game-catalog"

import type { FarmLocation } from "@/entities/goal-farming"

import {
  questShardNodeRows,
  questShopShardOffers,
  questShopShardsToMatch,
} from "./quest-shard-sources"

const node = (battleId: string, rate: number | null): FarmLocation => ({
  battleId: battleId as FarmLocation["battleId"],
  guaranteed: false,
  effectiveRate: rate,
  numerator: null,
  denominator: null,
  isMythic: false,
})

describe("questShardNodeRows", () => {
  it("gives energy per shard from the battle's energy and drop chance", () => {
    const battles = new Map([["b1", { energyCost: 10, dailyAttempts: 6 }]])
    expect(questShardNodeRows([node("b1", 0.3)], battles)).toEqual([
      expect.objectContaining({ rate: 0.3, energy: 34 }),
    ])
  })

  it("has no energy while the catalog loads or without a chance", () => {
    expect(questShardNodeRows([node("b1", 0.3)], undefined)[0]).toMatchObject({
      battle: undefined,
      energy: null,
    })
    const battles = new Map([["b1", { energyCost: 10, dailyAttempts: 6 }]])
    expect(questShardNodeRows([node("b1", 0)], battles)[0]?.energy).toBeNull()
  })
})

describe("the bundle's shards from one source", () => {
  it("gives a node's raids as days at its daily cap and energy", () => {
    const battles = new Map([["b1", { energyCost: 10, dailyAttempts: 6 }]])
    // 102 shards at 50% = 204 raids: 34 days at 6 a day, 2,040 energy.
    expect(
      questShardNodeRows([node("b1", 0.5)], battles, 102)[0]?.toMatch
    ).toEqual({ days: 34, cost: 2040 })
    expect(
      questShardNodeRows([node("b1", 0.5)], battles)[0]?.toMatch
    ).toBeNull()
  })

  it("gives a shop offer's price and its days from the weekday odds", () => {
    const offer = {
      offerId: "rogue",
      rewardQty: 5,
      maxPerDay: 1,
      cost: { currency: "blackstone", amount: 20 },
      days: ["Mon"],
      probabilityByDay: { Mon: 0.1 },
      isMythic: false,
    } as unknown as ShopShardOffer
    // 0.5 shards a week: 102 shards take 1,428 days; 21 packs cost 420.
    expect(questShopShardsToMatch(offer, 102)).toEqual({
      days: 1428,
      cost: 420,
    })
  })
})

describe("questShopShardOffers", () => {
  it("keeps regular-shard offers only", () => {
    const offers = [
      { offerId: "a", isMythic: false },
      { offerId: "b", isMythic: true },
    ] as unknown as ShopShardOffer[]
    expect(questShopShardOffers(offers).map((offer) => offer.offerId)).toEqual([
      "a",
    ])
  })
})
