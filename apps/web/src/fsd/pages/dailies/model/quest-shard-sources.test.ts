import { describe, expect, it } from "vitest"
import type { ShopShardOffer } from "@workspace/game-catalog"

import type { FarmLocation } from "@/entities/goal-farming"

import { questShardNodeRows, questShopShardOffers } from "./quest-shard-sources"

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
    const battles = new Map([["b1", { energyCost: 10 }]])
    expect(questShardNodeRows([node("b1", 0.3)], battles)).toEqual([
      expect.objectContaining({ rate: 0.3, energy: 34 }),
    ])
  })

  it("has no energy while the catalog loads or without a chance", () => {
    expect(questShardNodeRows([node("b1", 0.3)], undefined)[0]).toMatchObject({
      battle: undefined,
      energy: null,
    })
    const battles = new Map([["b1", { energyCost: 10 }]])
    expect(questShardNodeRows([node("b1", 0)], battles)[0]?.energy).toBeNull()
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
