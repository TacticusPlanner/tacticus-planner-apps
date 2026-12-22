import { describe, expect, it } from "vitest"

import type { LibraryOffer } from "./library-offers"
import { offerDeals } from "./offer-deals"
import type { OfferEventDates } from "./offer-event-dates"
import {
  freeToday,
  groupOfferDeals,
  offerSections,
  splitToday,
} from "./offer-groups"

const NOW = Date.parse("2026-12-22T12:00:00Z")
const at = (date: string) => Date.parse(`${date}T00:00:00Z`)

/** An offer worth `multiple` times its $10. */
const offer = (
  id: string,
  multiple = 1,
  extra: Partial<LibraryOffer> = {}
): LibraryOffer => ({
  id,
  category: "Bundles",
  priceUsdCents: 1000,
  eventKind: null,
  eventNumber: null,
  eventWeek: null,
  rewards: [
    {
      type: "gems",
      min: 1300 * multiple,
      max: 1300 * multiple,
      bs: 1,
      basis: "market",
      via: null,
    },
  ],
  valueBs: 1300 * multiple,
  ...extra,
})

const dates: OfferEventDates = {
  windows: new Map([
    [
      "season/holidays_2026",
      [{ startMs: at("2026-12-25"), endMs: at("2027-01-08") }],
    ],
    [
      "season/crescendo_01",
      [{ startMs: at("2026-12-19"), endMs: at("2026-12-26") }],
    ],
    [
      "hse-xenos-hunt//",
      [{ startMs: at("2026-12-23"), endMs: at("2026-12-26") }],
    ],
    [
      "hse-warp-surge//",
      [{ startMs: at("2026-12-01"), endMs: at("2026-12-05") }],
    ],
  ]),
  hreHeroes: new Map(),
}

const groups = groupOfferDeals(
  offerDeals([
    offer("realMoneyProduct_gems_004"),
    offer("product_seasonal_event_july_2026_pass"),
    offer("product_homescreen_event_warp_surge_bundle"),
    offer("product_seasonal_event_holidays_2026_pass"),
    offer("product_homescreen_event_xenos_hunt_bundle"),
    offer("product_calendar_advent_2026_day_23_M1", 2),
    offer("product_calendar_advent_2026_day_22_M1", 1),
    offer("product_calendar_advent_2026_day_22_free", 1, { priceUsdCents: 0 }),
    offer("product_calendar_advent_2026_day_21_free", 1, { priceUsdCents: 0 }),
    offer("product_seasonal_event_crescendo_01_pass", 3),
    offer("product_homescreen_event_squig_smash_bundle"),
  ]),
  dates,
  NOW
)

const sectionsBy = (sort: "multiple" | "price") =>
  offerSections(groups, { nameOf: (group) => group.key, locale: "en", sort })

describe("offerSections", () => {
  it("puts what is on now first by its best offer, then what starts next, then the rest", () => {
    expect(
      sectionsBy("multiple").map((section) => [
        section.kind,
        section.groups.map((group) => group.key),
      ])
    ).toEqual([
      ["now", ["season:crescendo_01", "advent:2026"]],
      ["upcoming", ["hse:xenos_hunt", "season:holidays_2026"]],
      ["always", ["category:Bundles"]],
      ["undated", ["hse:squig_smash"]],
      ["past", ["hse:warp_surge", "season:july_2026"]],
    ])
  })
})

describe("a running calendar", () => {
  const advent = groups.find((group) => group.key === "advent:2026")
  if (!advent) throw new Error("no Advent calendar")

  it("knows its day, and shows that day's offers before the others", () => {
    expect(advent.today).toEqual({ day: 22, total: 24 })
    const { shown, otherDays } = splitToday(advent)
    expect(shown.map((deal) => deal.id)).toEqual([
      "product_calendar_advent_2026_day_22_M1",
      "product_calendar_advent_2026_day_22_free",
    ])
    expect(otherDays).toHaveLength(2)
  })

  it("shows every day when none is today's", () => {
    const rest = {
      ...advent,
      deals: advent.deals.filter((deal) => !deal.id.includes("day_22")),
    }
    expect(splitToday(rest)).toEqual({ shown: rest.deals, otherDays: [] })
  })

  it("gives today's free offers", () => {
    expect(freeToday(groups).map((deal) => deal.id)).toEqual([
      "product_calendar_advent_2026_day_22_free",
    ])
  })
})
