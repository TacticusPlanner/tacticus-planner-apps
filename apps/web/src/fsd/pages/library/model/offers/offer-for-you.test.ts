import { describe, expect, it } from "vitest"

import {
  SURPLUS_SHARD_BS,
  energyPriceBs,
  forYouOffer,
  forYouReward,
  needAmounts,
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
  needs: new Map([["shards/orksWeirdboy", 60]]),
  bookXp: new Map([["Legendary", 12_500]]),
  ownedUnits: new Set(["orksWeirdboy"]),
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
      neededBs: 4.65,
    })
    expect(item.valueBs).toBeCloseTo(60 * 4.65 + 42 * SURPLUS_SHARD_BS)
  })

  it("keeps the list price for needed shards the player can't farm cheaper", () => {
    const item = forYouReward(
      reward("shards_ultraTitus", 50, 35),
      context({ needs: new Map([["shards/ultraTitus", 100]]) })
    )
    expect(item).toMatchObject({ basis: "goal", needed: 50, neededBs: 35 })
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

describe("forYouReward for the plan's other needs", () => {
  it("values badges, orbs, upgrades and books by what the goals are short of", () => {
    const needs = new Map([
      ["badge/Legendary/Xenos", 3],
      ["upgrade/upgHpL112", 10],
      ["xp", 20_000],
    ])
    // 3 of 5 at the list price, the other 2 at a quarter of it.
    expect(
      forYouReward(
        reward("abilityTokenLegendary_Xenos", 5, 100),
        context({ needs })
      )
    ).toMatchObject({ basis: "goalAndSurplus", needed: 3, valueBs: 350 })
    expect(
      forYouReward(reward("upgHpL112", 4, 90), context({ needs }))
    ).toMatchObject({ basis: "goal", needed: 4, valueBs: 360 })
    // 20,000 XP takes two Legendary books.
    expect(
      forYouReward(reward("xpLegendary", 5, 40), context({ needs }))
    ).toMatchObject({ basis: "goalAndSurplus", needed: 2, valueBs: 110 })
    expect(
      forYouReward(
        reward("abilityTokenLegendary_Imperial", 5, 100),
        context({ needs })
      )
    ).toMatchObject({ basis: "surplus", needed: 0, valueBs: 125 })
  })

  it("covers whichever alliance is short with a pick of alliance", () => {
    expect(
      forYouReward(
        reward("draft_ascensionOrbsEpic", 5, 100),
        context({
          needs: new Map([
            ["orb/Epic/Imperial", 2],
            ["orb/Epic/Chaos", 3],
          ]),
        })
      )
    ).toMatchObject({ basis: "goal", needed: 5 })
  })

  it("counts the unlock of a hero the player has for nothing", () => {
    expect(
      forYouReward(reward("hero_orksWeirdboy", 1, 4550), context())
    ).toMatchObject({ basis: "owned", valueBs: 0 })
    expect(
      forYouReward(reward("hero_ultraTitus", 1, 4550), context())
    ).toMatchObject({ basis: "list", valueBs: 4550 })
  })

  it("keeps list prices for a player whose goals need nothing", () => {
    expect(
      forYouReward(
        reward("shards_ultraTitus", 10, 35),
        context({ needs: new Map() })
      )
    ).toMatchObject({ basis: "list", valueBs: 350 })
  })
})

describe("needAmounts", () => {
  it("lists what the plan is short of", () => {
    expect(
      needAmounts({
        abilityBadges: {
          Xenos: { Legendary: { short: 3 }, Epic: { short: 0 } },
        },
        orbs: { Chaos: { Epic: { short: 2 } } },
        forgeBadges: { Rare: { short: 4 } },
        components: { Imperial: { short: 5 } },
        xp: { short: 100 },
        upgrades: new Map([["upgHpL112", { short: 6 }]]),
        shards: new Map([["orksWeirdboy", 7]]),
      })
    ).toEqual(
      new Map([
        ["badge/Legendary/Xenos", 3],
        ["orb/Epic/Chaos", 2],
        ["forge/Rare", 4],
        ["component/Imperial", 5],
        ["xp", 100],
        ["upgrade/upgHpL112", 6],
        ["shards/orksWeirdboy", 7],
      ])
    )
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
      context({ needs: new Map([["shards/spaceWolfPriest", 60]]) })
    )
    expect(offer.rewards[0]).toMatchObject({ basis: "goal", needed: 50 })
    expect(offer.rewards[1]).toMatchObject({
      basis: "goalAndSurplus",
      needed: 10,
    })
    expect(offer.valueBs).toBe(60 * 35 + 40 * 8.75)
  })
})
