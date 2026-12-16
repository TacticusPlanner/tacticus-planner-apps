import { describe, expect, it } from "vitest"

import {
  DEFAULT_LIBRARY_OFFERS_QUERY,
  filterLibraryOffers,
  isFreeOffer,
  libraryOffersQueryNarrows,
  offerCategories,
  offerMultiple,
  offerCategoryKey,
  offerNameParts,
  offerPriceUsd,
  offerSpendTier,
  offerWorthUsd,
  readLibraryOffersQuery,
  rewardValueBs,
  rewardsByValue,
  writeLibraryOffersQuery,
} from "./library-offers"
import type {
  LibraryOffer,
  LibraryOfferReward,
  OfferCampaignKind,
  OfferNameParts,
} from "./library-offers"

const reward = (
  type: string,
  amount: number,
  bs: number | null,
  basis: LibraryOfferReward["basis"] = bs === null ? "unpriced" : "market"
): LibraryOfferReward => ({
  type,
  min: amount,
  max: amount,
  bs,
  basis,
  via: null,
})

const offer = (
  id: string,
  priceUsdCents: number,
  valueBs: number,
  category = "Bundles",
  rewards: LibraryOfferReward[] = []
): LibraryOffer => ({
  id,
  category,
  priceUsdCents,
  eventKind: null,
  eventNumber: null,
  eventWeek: null,
  rewards,
  valueBs,
})

describe("offer value", () => {
  it("converts Blackstone to dollars at 130 per dollar", () => {
    expect(offerWorthUsd({ valueBs: 2600 })).toBe(20)
  })

  it("is worth over price, and none for a free offer", () => {
    expect(offerMultiple({ valueBs: 5200, priceUsdCents: 1999 })).toBeCloseTo(
      2.001,
      3
    )
    expect(offerMultiple({ valueBs: 100, priceUsdCents: 0 })).toBeNull()
  })

  it("prices a shop product by its cost in Blackstone", () => {
    const blackstone = { type: "gems", amount: 300, bs: 300 }
    expect(offerPriceUsd({ priceUsdCents: 0, cost: blackstone })).toBeCloseTo(
      300 / 130
    )
    expect(
      offerMultiple({ valueBs: 900, priceUsdCents: 0, cost: blackstone })
    ).toBeCloseTo(3)
    // A currency with no Blackstone price has no multiple.
    expect(
      offerMultiple({
        valueBs: 900,
        priceUsdCents: 0,
        cost: { type: "mystery", amount: 5, bs: null },
      })
    ).toBeNull()
  })

  it("is free with no cost, or a cost of nothing", () => {
    expect(isFreeOffer({ priceUsdCents: 0, cost: null })).toBe(true)
    expect(
      isFreeOffer({
        priceUsdCents: 0,
        cost: { type: "free", amount: 0, bs: 0 },
      })
    ).toBe(true)
    expect(
      isFreeOffer({
        priceUsdCents: 0,
        cost: { type: "gems", amount: 25, bs: 25 },
      })
    ).toBe(false)
    expect(isFreeOffer({ priceUsdCents: 499 })).toBe(false)
  })

  it("values a range at its midpoint and leaves an unpriced reward out", () => {
    expect(rewardValueBs({ ...reward("gems", 0, 1), min: 10, max: 20 })).toBe(
      15
    )
    expect(rewardValueBs(reward("stamina_lhe", 6, null))).toBeNull()
  })

  it("lists rewards most valuable first, unpriced last", () => {
    const rewards = [
      reward("stamina_lhe", 6, null),
      reward("gems", 100, 1),
      reward("shards_orksWeirdboy", 102, 35),
    ]
    expect(rewardsByValue(rewards).map((r) => r.type)).toEqual([
      "shards_orksWeirdboy",
      "gems",
      "stamina_lhe",
    ])
  })
})

describe("offers query", () => {
  it("reads defaults and keeps a known sort only", () => {
    expect(readLibraryOffersQuery(new URLSearchParams())).toEqual(
      DEFAULT_LIBRARY_OFFERS_QUERY
    )
    expect(
      readLibraryOffersQuery(new URLSearchParams("sort=price&category=VIP"))
    ).toMatchObject({ sort: "price", category: "VIP" })
    expect(readLibraryOffersQuery(new URLSearchParams("sort=name")).sort).toBe(
      "multiple"
    )
  })

  it("reads a unit and a known reward kind only", () => {
    expect(
      readLibraryOffersQuery(
        new URLSearchParams("unit=orksWeirdboy&reward=orbs")
      )
    ).toMatchObject({ unit: "orksWeirdboy", reward: "orbs" })
    expect(
      readLibraryOffersQuery(new URLSearchParams("reward=gold")).reward
    ).toBe("")
  })

  it("leaves defaults out of the URL", () => {
    const params = writeLibraryOffersQuery(new URLSearchParams(), {
      sort: "multiple",
      q: "bundle",
    })
    expect(params.toString()).toBe("q=bundle")
  })

  it("narrows on a search or a category, not on the sort", () => {
    expect(
      libraryOffersQueryNarrows({
        ...DEFAULT_LIBRARY_OFFERS_QUERY,
        sort: "price",
      })
    ).toBe(false)
    expect(
      libraryOffersQueryNarrows({
        ...DEFAULT_LIBRARY_OFFERS_QUERY,
        category: "VIP",
      })
    ).toBe(true)
    expect(
      libraryOffersQueryNarrows({
        ...DEFAULT_LIBRARY_OFFERS_QUERY,
        unit: "orksWeirdboy",
      })
    ).toBe(true)
    expect(
      libraryOffersQueryNarrows({
        ...DEFAULT_LIBRARY_OFFERS_QUERY,
        reward: "upgrades",
      })
    ).toBe(true)
  })
})

const searchText = (o: LibraryOffer) =>
  [o.id, ...o.rewards.map((r) => r.type)].join(" ")

describe("filterLibraryOffers", () => {
  const offers = [
    offer("cheap", 499, 1300, "Blackstone"),
    offer("rich", 999, 8525, "Battle Pass", [reward("upgHpR017C", 3, 90)]),
    offer("free", 0, 50, "Bundles"),
    offer("mid", 1999, 5200, "Bundles", [
      reward("shards_orksWeirdboy", 102, 35),
    ]),
  ]
  const ids = (query: Partial<typeof DEFAULT_LIBRARY_OFFERS_QUERY>) =>
    filterLibraryOffers(
      offers,
      { ...DEFAULT_LIBRARY_OFFERS_QUERY, ...query },
      searchText,
      "en"
    ).map((o) => o.id)

  it("sorts by multiple by default, free offers last", () => {
    expect(ids({})).toEqual(["rich", "cheap", "mid", "free"])
  })

  it("ranks a shop product by its Blackstone cost against real-money prices", () => {
    const shop: LibraryOffer = {
      ...offer("shop", 0, 3900, "Blackstone Shop"),
      cost: { type: "gems", amount: 1300, bs: 1300 },
    }
    const listed = filterLibraryOffers(
      [...offers, shop],
      { ...DEFAULT_LIBRARY_OFFERS_QUERY, sort: "price" },
      searchText,
      "en"
    ).map((o) => o.id)
    // 1,300 Blackstone is $10: between the $9.99 pass and the $19.99 bundle.
    expect(listed).toEqual(["mid", "shop", "rich", "cheap", "free"])
  })

  it("sorts by value or price, highest first", () => {
    expect(ids({ sort: "value" })).toEqual(["rich", "mid", "cheap", "free"])
    expect(ids({ sort: "price" })).toEqual(["mid", "rich", "cheap", "free"])
  })

  it("keeps one category", () => {
    expect(ids({ category: "Bundles" })).toEqual(["mid", "free"])
  })

  it("searches the id and reward types, ignoring case", () => {
    expect(ids({ q: "WEIRDBOY" })).toEqual(["mid"])
    expect(ids({ q: " ric " })).toEqual(["rich"])
  })

  it("keeps offers paying a unit's shards", () => {
    expect(ids({ unit: "orksWeirdboy" })).toEqual(["mid"])
    expect(ids({ unit: "astraYarrick" })).toEqual([])
  })

  it("keeps offers paying a reward kind", () => {
    expect(ids({ reward: "upgrades" })).toEqual(["rich"])
    expect(ids({ reward: "orbs" })).toEqual([])
  })

  it("lists each category once, by name", () => {
    expect(offerCategories(offers, "en")).toEqual([
      "Battle Pass",
      "Blackstone",
      "Bundles",
    ])
  })

  it("orders categories by their shown label", () => {
    const labels: Record<string, string> = { Bundles: "Aa bundles" }
    expect(
      offerCategories(offers, "en", (category) => labels[category] ?? category)
    ).toEqual(["Bundles", "Battle Pass", "Blackstone"])
  })

  it.each([
    ["HRE Offers", "hreOffers"],
    ["Starter Packs and Chasers", "starterPacksAndChasers"],
    ["VIP", "vip"],
  ])("keys the category %s as %s", (category, key) => {
    expect(offerCategoryKey(category)).toBe(key)
  })
})

const campaign = (
  groupId: string,
  offer: OfferCampaignKind,
  rarity: string | null = null,
  size: "small" | "large" | null = null
): OfferNameParts => ({ kind: "campaign", groupId, offer, rarity, size })

const isUnit = (word: string) =>
  ["adeptCanoness", "astraYarrick"].includes(word)

describe("offer names", () => {
  it.each<[string, OfferNameParts]>([
    ["product_bp_44", { kind: "battlePass", number: 44, track: "premium" }],
    [
      "product_bp_44_ep_upgrade",
      { kind: "battlePass", number: 44, track: "extraPremiumUpgrade" },
    ],
    ["product_bp_44_free", { kind: "battlePass", number: 44, track: "free" }],
    [
      "product_leg_event_16_progress_chest_07",
      { kind: "progressChest", number: 7, week: null, crate: false },
    ],
    [
      "product_se_progress_chest_june_2026_week2_12",
      { kind: "progressChest", number: 12, week: 2, crate: false },
    ],
    [
      "product_hre_progress_chest_1_05",
      { kind: "progressChest", number: 5, week: null, crate: true },
    ],
    ["product_chest_mythic", { kind: "shopChest", tier: "mythic" }],
    [
      "product_calendar_blackstone_week_day_3_M2_CU",
      { kind: "calendar", season: "blackstoneWeek", day: 3, variant: "M2 CU" },
    ],
    [
      "product_gold_002_step7",
      { kind: "refill", resource: "gold", pack: 2, step: 7 },
    ],
    [
      "product_stamina_00_2",
      { kind: "refill", resource: "energy", pack: 1, step: 1 },
    ],
    [
      "realMoneyProduct_lhe_adventure_bundle_91",
      { kind: "questBundle", number: 91 },
    ],
    [
      "realMoneyProduct_hreBundle_w2_47_SHD",
      { kind: "hre", offer: "bundle", week: 2, number: 47 },
    ],
    [
      "realMoneyProduct_hreEcBonus_w1_46_standard",
      { kind: "hre", offer: "ecBonus", week: 1, number: 46 },
    ],
    [
      "realMoneyProduct_hreDaily_ecMixLow_HD",
      { kind: "hreDaily", variant: "ecMixLow" },
    ],
    [
      "product_calendar_advent_2026_day_10_L3_M_HD",
      { kind: "calendar", season: "advent", day: 10, variant: "L3 M" },
    ],
    [
      "product_calendar_seasonal_event_june_2026_day_11_M1_HD",
      { kind: "calendar", season: "june", day: 11, variant: "M1" },
    ],
    [
      "product_power_level_12_1_002",
      { kind: "powerLevel", level: 12, variant: "1 002" },
    ],
    [
      "campaign2_character_unlock_offer_AB",
      campaign("campaign2", "heroUnlock"),
    ],
    [
      "eventCampaign1_character_unlock_offer_C",
      campaign("eventCampaign1", "heroUnlock"),
    ],
    [
      "product_campaign_eventCampaign2_TitusUnlock",
      campaign("eventCampaign2", "heroUnlock"),
    ],
    [
      "product_campaign_eventCampaign1_pass",
      campaign("eventCampaign1", "pass"),
    ],
    [
      "product_eventCampaign1_armaments_CURE_HD",
      campaign("eventCampaign1", "armaments", "rareToEpic"),
    ],
    [
      "product_eventCampaign5_armaments_L_LD",
      campaign("eventCampaign5", "armaments", "Legendary"),
    ],
    [
      "product_eventCampaign1_shards_only",
      campaign("eventCampaign1", "shards"),
    ],
    [
      "product_eventCampaign1_upgrades_m_epic_v3",
      campaign("eventCampaign1", "upgrades", "Epic", "large"),
    ],
    [
      "product_eventCampaign7_upgrades_s_fallback_v2",
      campaign("eventCampaign7", "upgrades", null, "small"),
    ],
  ])("reads %s", (id, parts) => {
    expect(offerNameParts(id, isUnit)).toEqual(parts)
  })

  it.each([
    ["realMoneyProduct_gems_004", "Blackstone 004"],
    ["product_astartes_daily_bundle_L1_HD", "astartes daily bundle L1"],
    [
      "product_hero_unlocked_adeptCanoness_v2",
      "hero unlocked <adeptCanoness> v2",
    ],
    ["product_bp_starter", "battle pass starter"],
  ])("falls back to the words of %s", (id, words) => {
    const parts = offerNameParts(id, isUnit)
    if (parts.kind !== "words") throw new Error(`${id} has a template`)
    expect(
      parts.words
        .map((word) => ("unit" in word ? `<${word.unit}>` : word.text))
        .join(" ")
    ).toBe(words)
  })

  it("reads the spend tier from the id's last part", () => {
    expect(offerSpendTier("realMoneyProduct_hreBundle_w2_47_SHD")).toBe("SHD")
    expect(offerSpendTier("product_bp_44")).toBeUndefined()
  })
})
