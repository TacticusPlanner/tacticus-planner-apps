import { describe, expect, it } from "vitest"

import type { LibraryOffer } from "./library-offers"
import {
  groupOffersByEvent,
  offerEvent,
  offerEventSections,
} from "./offer-events"

const offer = (
  id: string,
  event: Partial<Pick<LibraryOffer, "eventKind" | "eventNumber">> = {}
): LibraryOffer => ({
  id,
  category: "Seasonal Offers",
  priceUsdCents: 999,
  eventKind: event.eventKind ?? null,
  eventNumber: event.eventNumber ?? null,
  eventWeek: null,
  rewards: [],
  valueBs: 1000,
})

describe("offerEvent", () => {
  it.each([
    [
      "product_calendar_seasonal_event_june_2026_day_3_M1_L_HD",
      { kind: "season", season: "june", edition: "2026", day: 3 },
    ],
    [
      "product_seasonal_event_june_2026_pass",
      { kind: "season", season: "june", edition: "2026", day: null },
    ],
    [
      "product_calendar_seasonal_event_holidays_2026_day_14_S1",
      { kind: "season", season: "holidays", edition: "2026", day: 14 },
    ],
    [
      "product_seasonal_event_crescendo_01_day_5_XL2_M",
      { kind: "season", season: "crescendo", edition: "01", day: 5 },
    ],
    [
      "product_calendar_advent_2026_day_24_M1_M_SHD",
      { kind: "advent", year: "2026", day: 24 },
    ],
    ["product_bp_43_ep_upgrade", { kind: "battlePass", number: 43 }],
    [
      "product_legendary_event_pass_12_3",
      { kind: "legendaryEvent", number: 12 },
    ],
    [
      "product_homescreen_event_squig_smash_tier_high_bundle_v2",
      { kind: "hse", event: "squig_smash" },
    ],
    [
      "product_homescreen_event_11th_edition_week2_tier_low_booster_SHD",
      { kind: "hse", event: "11th_edition" },
    ],
    [
      "product_homescreen_event_da_red_gobbo_playmore",
      { kind: "hse", event: "da_red_gobbo" },
    ],
    [
      "product_eventCampaign1_upgrades_m_epic_v3",
      { kind: "campaignEvent", groupId: "eventCampaign1" },
    ],
    [
      "product_campaign_eventCampaign3_pass",
      { kind: "campaignEvent", groupId: "eventCampaign3" },
    ],
    [
      "product_calendar_blackstone_week_day_3_M2_CU",
      { kind: "blackstoneWeek", day: 3 },
    ],
    [
      "product_se_progress_chest_june_2026_week2_12",
      { kind: "season", season: "june", edition: "2026", day: null },
    ],
    [
      "product_se_progress_chest_november_2026_3",
      { kind: "season", season: "november", edition: "2026", day: null },
    ],
    [
      "product_loyalty_currency_crescendo_01",
      { kind: "season", season: "crescendo", edition: "01", day: null },
    ],
    [
      "product_leg_event_16_progress_chest_01",
      { kind: "legendaryEvent", number: 16 },
    ],
  ])("reads %s", (id, expected) => {
    expect(offerEvent(offer(id))).toEqual(expected)
  })

  it("takes the API's event for HRE, Quest and battle pass offers", () => {
    expect(
      offerEvent(
        offer("realMoneyProduct_hreBundle_w1_46", {
          eventKind: "heroReleaseEvent",
          eventNumber: 46,
        })
      )
    ).toEqual({ kind: "hre", number: 46 })
    expect(
      offerEvent(
        offer("realMoneyProduct_lhe_adventure_bundle_72_high", {
          eventKind: "questEvent",
          eventNumber: 72,
        })
      )
    ).toEqual({ kind: "quest", number: 72 })
  })

  it("finds no event for an offer sold any time", () => {
    expect(offerEvent(offer("realMoneyProduct_gems_004"))).toBeNull()
    expect(
      offerEvent(offer("product_campaign2_character_unlock_offer_A"))
    ).toBeNull()
  })
})

describe("groupOffersByEvent", () => {
  it("keeps the sort's group order, puts a calendar in day order and groups offers with no event by category last", () => {
    const listed = [
      offer("realMoneyProduct_gems_004"),
      offer("product_calendar_advent_2026_day_2_S1_SHD"),
      offer("product_bp_44"),
      offer("product_calendar_advent_2026_day_1_M1_M_SHD"),
      offer("product_calendar_advent_2026_day_2_S1_HD"),
      offer("product_bp_44_ep"),
    ]
    const groups = groupOffersByEvent(listed)
    expect(groups.map((group) => group.key)).toEqual([
      "advent:2026",
      "battlePass:44",
      "category:Seasonal Offers",
    ])
    expect(groups[0]).toMatchObject({
      event: { kind: "advent", year: "2026", day: null },
      days: 2,
    })
    expect(groups[0]?.offers.map((listedOffer) => listedOffer.id)).toEqual([
      "product_calendar_advent_2026_day_1_M1_M_SHD",
      "product_calendar_advent_2026_day_2_S1_SHD",
      "product_calendar_advent_2026_day_2_S1_HD",
    ])
    expect(groups[1]?.offers.map((listedOffer) => listedOffer.id)).toEqual([
      "product_bp_44",
      "product_bp_44_ep",
    ])
    expect(groups[2]).toMatchObject({
      event: null,
      category: "Seasonal Offers",
      days: 0,
    })
  })
})

const nameOf = (group: { key: string }) => group.key

describe("offerEventSections", () => {
  const groups = groupOffersByEvent([
    offer("realMoneyProduct_gems_004"),
    offer("product_seasonal_event_july_2026_pass"),
    offer("product_bp_43"),
    offer("product_seasonal_event_crescendo_01_pass"),
    offer("product_bp_44"),
    offer("product_seasonal_event_december_2026_pass"),
    offer("product_seasonal_event_holidays_2026_pass"),
  ])

  it("puts each kind of event under its own section, newest first, and offers with no event last", () => {
    const sections = offerEventSections(groups, nameOf, "en")
    expect(
      sections.map((section) => [
        section.kind,
        section.groups.map((group) => group.key),
      ])
    ).toEqual([
      [
        "season",
        [
          "season:crescendo_01",
          "season:holidays_2026",
          "season:december_2026",
          "season:july_2026",
        ],
      ],
      ["battlePass", ["battlePass:44", "battlePass:43"]],
      ["none", ["category:Seasonal Offers"]],
    ])
  })

  it("ranks before recency, so a running event goes above a newer ended one", () => {
    const sections = offerEventSections(groups, nameOf, "en", (group) =>
      group.key === "battlePass:44" ? 3 : 0
    )
    expect(
      sections
        .find((section) => section.kind === "battlePass")
        ?.groups.map((group) => group.key)
    ).toEqual(["battlePass:43", "battlePass:44"])
  })
})
