import { describe, expect, it } from "vitest"

import {
  SURPLUS_SHARD_BS,
  energyPriceBs,
  forYouOffer,
  forYouReward,
  nodeShardPriceBs,
} from "./offer-for-you"
import type { EnergyTier, ForYouContext } from "./offer-for-you"
import type { LibraryOfferReward } from "./library-offers"

const tiers: EnergyTier[] = [
  { energy: 288, source: "free" },
  { energy: 378, source: "ad" },
  { energy: 428, source: { gems: 25 } },
  { energy: 478, source: { gems: 50 } },
  { energy: 538, source: { gems: 100 } },
]

const reward = (
  type: string,
  amount: number,
  bs: number | null
): LibraryOfferReward => ({
  type,
  min: amount,
  max: amount,
  bs,
  basis: bs === null ? "unpriced" : "market",
  via: null,
})

const context = (overrides: Partial<ForYouContext> = {}): ForYouContext => ({
  shardNeeds: new Map([["orksWeirdboy", 60]]),
  farmShardBs: (unit) => (unit === "orksWeirdboy" ? 4.65 : undefined),
  energyBs: 0.5,
  dailyEnergy: 538,
  ...overrides,
})

describe("energyPriceBs", () => {
  it("prices energy at the last refill the setting buys", () => {
    expect(energyPriceBs(tiers, 538)).toBeCloseTo(100 / 60)
    expect(energyPriceBs(tiers, 428)).toBe(0.5)
  })

  it("prices energy at the first refill when the setting buys none", () => {
    expect(energyPriceBs(tiers, 288)).toBe(0.5)
    expect(energyPriceBs(tiers, 378)).toBe(0.5)
  })

  it("has no price without a refill", () => {
    expect(energyPriceBs(tiers.slice(0, 2), 378)).toBeNull()
  })
})

describe("nodeShardPriceBs", () => {
  it("takes the cheapest node's energy per shard at the energy price", () => {
    expect(
      nodeShardPriceBs(
        [
          { energyCost: 10, rate: 0.5 },
          { energyCost: 6, rate: 0.6 },
        ],
        0.5
      )
    ).toBe(5)
  })

  it("has no price without a node it can read", () => {
    expect(nodeShardPriceBs([{ energyCost: 6, rate: 0 }], 0.5)).toBeUndefined()
    expect(nodeShardPriceBs([], 0.5)).toBeUndefined()
  })
})

describe("forYouReward", () => {
  it("prices shards a goal needs at the player's node price, the rest at the Rogue Trader's", () => {
    const item = forYouReward(reward("shards_orksWeirdboy", 102, 35), context())
    expect(item).toMatchObject({
      basis: "goalAndSurplus",
      needed: 60,
      shardBs: 4.65,
    })
    expect(item.valueBs).toBeCloseTo(60 * 4.65 + 42 * SURPLUS_SHARD_BS)
  })

  it("keeps the list price for needed shards the player can't farm cheaper", () => {
    const item = forYouReward(
      reward("shards_ultraTitus", 50, 35),
      context({ shardNeeds: new Map([["ultraTitus", 100]]) })
    )
    expect(item).toMatchObject({ basis: "goal", needed: 50, shardBs: 35 })
    expect(item.valueBs).toBe(1750)
  })

  it("prices shards no goal needs at the Rogue Trader's rate", () => {
    const item = forYouReward(reward("shards_ultraTitus", 10, 35), context())
    expect(item).toMatchObject({ basis: "surplus", valueBs: 87.5 })
  })

  it("prices energy at the player's refill price and keeps everything else", () => {
    expect(
      forYouReward(reward("stamina", 100, 0.5), context({ energyBs: 1 }))
    ).toMatchObject({ basis: "energy", valueBs: 100 })
    expect(forYouReward(reward("gems", 10, 1), context())).toMatchObject({
      basis: "list",
      valueBs: 10,
    })
    expect(
      forYouReward(reward("stamina_lhe", 6, null), context())
    ).toMatchObject({ basis: "list", valueBs: null })
  })
})

describe("forYouOffer", () => {
  it("sums the rewards and turns the value into days of daily energy", () => {
    const offer = forYouOffer(
      { rewards: [reward("gems", 538, 1), reward("stamina_lhe", 6, null)] },
      context({ energyBs: 0.5, dailyEnergy: 538 })
    )
    expect(offer.valueBs).toBe(538)
    expect(offer.days).toBe(2)
  })

  it("uses a goal's need once across lines paying the same hero's shards", () => {
    // A battle pass's premium and extra premium tracks both pay Space Wolf Priest shards.
    const offer = forYouOffer(
      {
        rewards: [
          reward("shards_spaceWolfPriest", 50, 35),
          reward("shards_spaceWolfPriest", 50, 35),
        ],
      },
      context({ shardNeeds: new Map([["spaceWolfPriest", 60]]) })
    )
    expect(offer.rewards[0]).toMatchObject({ basis: "goal", needed: 50 })
    expect(offer.rewards[1]).toMatchObject({
      basis: "goalAndSurplus",
      needed: 10,
    })
    expect(offer.valueBs).toBe(60 * 35 + 40 * 8.75)
  })
})
