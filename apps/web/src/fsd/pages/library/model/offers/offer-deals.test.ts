import { describe, expect, it } from "vitest"

import { DEFAULT_LIBRARY_OFFERS_QUERY } from "./library-offers"
import type { LibraryOffer, LibraryOfferReward } from "./library-offers"
import {
  bestMultiple,
  chestRewards,
  dealDays,
  dealRewards,
  dealValue,
  filterOfferDeals,
  offerDeals,
  offerValue,
  offerVerdict,
  ownedRewards,
  sizeLabels,
  sortOfferDeals,
} from "./offer-deals"
import { forYouOffer } from "./offer-for-you"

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

const offer = (
  id: string,
  priceUsdCents: number,
  rewards: LibraryOfferReward[],
  extra: Partial<LibraryOffer> = {}
): LibraryOffer => ({
  id,
  category: "Bundles",
  priceUsdCents,
  eventKind: null,
  eventNumber: null,
  eventWeek: null,
  rewards,
  valueBs: rewards.reduce((sum, { bs, min }) => sum + (bs ?? 0) * min, 0),
  ...extra,
})

const gems = (amount: number) => [reward("gems", amount, 1)]

/** 1,250 Blackstone is $10. */
const sized = [
  offer("product_deal_HD", 1000, gems(3750)),
  offer("product_deal_LD", 500, gems(1250)),
  offer("product_other", 1000, gems(625)),
]

const only = (offers: LibraryOffer[]) => {
  const [deal] = offerDeals(offers)
  if (!deal) throw new Error("no deal")
  return deal
}

describe("offerDeals", () => {
  it("makes one deal of an offer's sizes, cheapest first", () => {
    expect(
      offerDeals(sized).map(({ id, offer: shown, sizes }) => [
        id,
        shown.id,
        sizes.length,
      ])
    ).toEqual([
      ["product_deal", "product_deal_LD", 2],
      ["product_other", "product_other", 1],
    ])
  })
})

describe("offerValue and offerVerdict", () => {
  const verdictOf = (one: LibraryOffer) => offerVerdict(offerValue(one))

  it("is great from twice the price, fair from the price, else poor", () => {
    expect(verdictOf(offer("a", 1000, gems(2500)))).toBe("great")
    expect(verdictOf(offer("a", 1000, gems(2400)))).toBe("fair")
    expect(verdictOf(offer("a", 1000, gems(1250)))).toBe("fair")
    expect(verdictOf(offer("a", 1000, gems(1150)))).toBe("poor")
  })

  it("judges the multiple as it is shown, with one decimal", () => {
    expect(verdictOf(offer("a", 1000, gems(2440)))).toBe("great")
    expect(verdictOf(offer("b", 1000, gems(1200)))).toBe("fair")
  })

  it("does not judge an event's chest, even with no cost in the data", () => {
    const chest = (amount: number) =>
      offer("product_hre_progress_chest_1_01", 0, gems(700), {
        cost: { type: "hreCurrency", amount, bs: amount },
      })
    expect(offerValue(chest(100))).toEqual({
      state: "eventChest",
      valueBs: 700,
    })
    expect(offerVerdict(offerValue(chest(100)))).toBeNull()
    expect(dealValue(only([chest(0)]))).toEqual({ state: "eventChest" })
  })

  it("is not valued when none of its rewards has a price", () => {
    const pass = offer("a", 999, [reward("legEcBonus", 1, null)])
    expect(offerValue(pass)).toEqual({ state: "unvalued" })
    expect(verdictOf(pass)).toBeNull()
  })

  it("is worth at least its priced rewards, and judged only when they are enough", () => {
    const unpriced = reward("stamina_lhe", 6, null)
    const some = offer("a", 1000, [...gems(1875), unpriced])
    expect(offerValue(some)).toMatchObject({ multiple: 1.5, atLeast: true })
    expect(verdictOf(some)).toBeNull()
    expect(verdictOf(offer("a", 1000, [...gems(2500), unpriced]))).toBe("great")
  })

  it("is free with no price, whatever it is worth", () => {
    expect(offerValue(offer("a", 0, gems(100)))).toEqual({
      state: "free",
      valueBs: 100,
    })
  })
})

describe("dealValue", () => {
  it("spans the sizes and says when they disagree", () => {
    expect(dealValue(only(sized))).toEqual({
      state: "valued",
      worst: 2,
      best: 3,
      atLeast: false,
      verdict: "great",
    })
    expect(
      dealValue(
        only([
          offer("product_deal_LD", 1000, gems(1250)),
          offer("product_deal_HD", 1000, gems(2500)),
        ])
      )
    ).toMatchObject({ verdict: "mixed" })
  })
})

describe("dealRewards", () => {
  it("adds up a size's lines and spans the sizes, most valuable first", () => {
    expect(
      dealRewards(
        only([
          offer("product_deal_LD", 500, [
            reward("gold", 10, 1),
            reward("shards_a", 5, 35),
            reward("shards_a", 5, 35),
          ]),
          offer("product_deal_HD", 999, [
            reward("legEcBonus", 1, null),
            reward("shards_a", 40, 35),
          ]),
        ])
      )
    ).toEqual([
      { type: "shards_a", min: 10, max: 40 },
      { type: "gold", min: 10, max: 10 },
      { type: "legEcBonus", min: 1, max: 1 },
    ])
  })
})

describe("dealRewards of an event's sizes", () => {
  it("shows the points of each tier as one reward", () => {
    const tier = (name: string, price: number, points: number) =>
      offer(`product_event_tier_${name}_bundle`, price, [
        reward(`tieredRewardPoints_hse_event_tier_${name}`, points, null),
      ])
    expect(
      dealRewards({
        ...only([tier("low", 499, 250)]),
        sizes: [tier("low", 499, 250), tier("high", 1499, 275)],
      })
    ).toEqual([
      { type: "tieredRewardPoints_hse_event_tier_low", min: 250, max: 275 },
    ])
  })
})

describe("bestMultiple", () => {
  it("counts offers bought with money or Blackstone only", () => {
    const chest = offer("product_chest", 0, gems(1000), {
      cost: { type: "legendaryEventCurrency", amount: 10, bs: 10 },
    })
    const crate = offer("product_crate", 0, gems(400), {
      cost: { type: "gems", amount: 100, bs: 100 },
    })
    expect(bestMultiple(offerDeals([chest, ...sized]))).toBe(3)
    expect(bestMultiple(offerDeals([chest, crate]))).toBe(4)
    expect(bestMultiple(offerDeals([chest]))).toBeNull()
  })
})

describe("the player's own values", () => {
  it("give a deal's days of energy and the heroes the player has", () => {
    const deal = only([
      offer("product_deal_LD", 500, [reward("hero_a", 1, 4000), ...gems(100)]),
      offer("product_deal_HD", 999, [reward("hero_a", 1, 4000), ...gems(200)]),
    ])
    const context = {
      needs: new Map<string, number>(),
      bookXp: new Map<string, number>(),
      ownedUnits: new Set(["a"]),
      farmShardBs: () => undefined,
      energyBs: 0.5,
      dailyEnergy: 200,
    }
    const forYou = new Map(
      deal.sizes.map((size) => [size.id, forYouOffer(size, context)])
    )
    expect(dealDays(deal, forYou)).toEqual({ min: 1, max: 2 })
    expect(dealDays(deal, undefined)).toBeNull()
    expect([...ownedRewards(deal, forYou)]).toEqual(["hero_a"])
  })
})

describe("filterOfferDeals and sortOfferDeals", () => {
  const deals = offerDeals([
    offer("product_cheap", 499, gems(1200), { category: "Blackstone" }),
    offer("product_rich", 999, [reward("upgHpR017C", 3, 2842)], {
      category: "Battle Pass",
    }),
    offer("product_free", 0, gems(50)),
    offer("product_mid_LD", 1499, gems(3750)),
    offer("product_mid_HD", 1999, [reward("shards_orksWeirdboy", 148, 35)]),
  ])
  const ids = (query: Partial<typeof DEFAULT_LIBRARY_OFFERS_QUERY>) => {
    const full = { ...DEFAULT_LIBRARY_OFFERS_QUERY, ...query }
    return sortOfferDeals(
      filterOfferDeals(
        deals,
        full,
        ({ id, rewards }) => [id, ...rewards.map(({ type }) => type)].join(" "),
        "en"
      ),
      full.sort
    ).map((deal) => deal.id.replace("product_", ""))
  }

  it("sorts by the best size: value for money, value or price, free offers last", () => {
    expect(ids({})).toEqual(["rich", "mid", "cheap", "free"])
    expect(ids({ sort: "value" })).toEqual(["rich", "mid", "cheap", "free"])
    expect(ids({ sort: "price" })).toEqual(["mid", "rich", "cheap", "free"])
  })

  it("keeps a deal when one of its sizes matches", () => {
    expect(ids({ q: "WEIRDBOY" })).toEqual(["mid"])
    expect(ids({ unit: "orksWeirdboy" })).toEqual(["mid"])
    expect(ids({ reward: "upgrades" })).toEqual(["rich"])
    expect(ids({ category: "Bundles" })).toEqual(["mid", "free"])
    expect(ids({ event: "hre" })).toEqual([])
    expect(ids({ event: "none" })).toHaveLength(4)
  })
})

describe("sizeLabels", () => {
  it("adds the value, then a number, where sizes cost the same", () => {
    const labels = sizeLabels(
      [
        offer("a", 499, gems(1)),
        offer("b", 999, gems(2)),
        offer("c", 999, gems(3)),
        offer("d", 1999, gems(4)),
        offer("e", 1999, gems(4)),
      ],
      {
        price: (size) => `$${size.priceUsdCents / 100}`,
        priceAndValue: (size) => `$${size.priceUsdCents / 100}/${size.valueBs}`,
        numbered: (label, number) => `${label} (${number})`,
      }
    )
    expect(labels).toEqual([
      "$4.99",
      "$9.99/2",
      "$9.99/3",
      "$19.99/4 (1)",
      "$19.99/4 (2)",
    ])
  })
})

describe("chestRewards", () => {
  it("keeps the game's order, small rewards last, however much they are worth", () => {
    const chest = offer("product_hre_progress_chest_1_01", 0, [
      reward("gold", 100_000, 0.01),
      reward("hreShards", 11, 35),
    ])
    expect(chestRewards(only([chest])).map(({ type }) => type)).toEqual([
      "hreShards",
      "gold",
    ])
  })
})
