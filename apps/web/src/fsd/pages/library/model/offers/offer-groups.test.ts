import { describe, expect, it } from "vitest"

import type { LibraryOffer } from "./library-offers"
import { offerDeals } from "./offer-deals"
import type { OfferEventDates } from "./offer-event-dates"
import {
  chainTotal,
  chestTotals,
  eventCount,
  freeToday,
  groupOfferDeals,
  offerSections,
  offerStatuses,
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
      min: 1250 * multiple,
      max: 1250 * multiple,
      bs: 1,
      basis: "market",
      via: null,
    },
  ],
  valueBs: 1250 * multiple,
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

const deals = offerDeals([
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
])
const groups = groupOfferDeals(deals, offerStatuses(deals, dates, NOW), NOW)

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

describe("offerStatuses with a search or filter on", () => {
  const shards = (unit: string) => ({
    type: `shards_${unit}`,
    min: 70,
    max: 70,
    bs: 35,
    basis: "market" as const,
    via: null,
  })
  const pass = (number: number, name: string, unit: string) =>
    offer(`product_bp_${number}${name}`, 1, {
      eventKind: "battlePass",
      eventNumber: number,
      rewards: [shards(unit)],
    })
  const all = offerDeals([
    pass(44, "", "spaceWolfPriest"),
    pass(44, "_extra", "spaceWolfPriest"),
    pass(44, "_other", "thousAhriman"),
    pass(42, "", "darkaCompanion"),
  ])
  const statuses = offerStatuses(
    all,
    {
      windows: new Map([
        [
          "battle-pass/spaceWolfPriest",
          [{ startMs: at("2026-12-20"), endMs: at("2027-01-24") }],
        ],
      ]),
      hreHeroes: new Map(),
    },
    NOW
  )
  const phasesOf = (part: string) =>
    groupOfferDeals(
      all.filter((deal) => deal.offer.id.includes(part)),
      statuses,
      NOW
    ).map((group) => [group.key, group.status?.phase])

  it("keeps an old pass ended when the pass that dates it is filtered out", () => {
    expect(phasesOf("bp_42")).toEqual([["battlePass:42", "ended"]])
  })

  it("keeps a pass on now when only another hero's offer is left of it", () => {
    expect(phasesOf("_other")).toEqual([["battlePass:44", "running"]])
  })
})

describe("an event's chests", () => {
  const chest = (id: string, amount: number) =>
    offer(`product_${id}`, 1, {
      priceUsdCents: 0,
      cost: { type: "seasonalEventCurrencyHolidays2026", amount, bs: 2000 },
    })
  const all = offerDeals([
    chest("se_progress_chest_holidays_2026_week2_01", 30),
    chest("se_progress_chest_holidays_2026_week1_10", 75),
    chest("se_progress_chest_holidays_2026_week1_02", 35),
    chest("se_progress_chest_holidays_2026_week1_01", 30),
    offer("product_seasonal_event_holidays_2026_pass"),
    offer("product_homescreen_event_xenos_hunt_bundle"),
  ])
  const statuses = offerStatuses(all, dates, NOW)
  const totals = chestTotals(all)
  const grouped = groupOfferDeals(all, statuses, NOW)
  const chain = grouped.find((group) => group.chests)
  if (!chain) throw new Error("no chests")
  const { deals: chests } = chain

  it("are their own group after the event's offers, in the order they open", () => {
    const [upcoming] = offerSections(grouped, {
      nameOf: (group) => group.key,
      locale: "en",
      sort: "multiple",
    })
    expect(upcoming?.groups.map((group) => group.key)).toEqual([
      "hse:xenos_hunt",
      "season:holidays_2026",
      "season:holidays_2026:chests",
    ])
    expect(chests.map((deal) => deal.id)).toEqual([
      "product_se_progress_chest_holidays_2026_week1_01",
      "product_se_progress_chest_holidays_2026_week1_02",
      "product_se_progress_chest_holidays_2026_week1_10",
      "product_se_progress_chest_holidays_2026_week2_01",
    ])
  })

  it("add up within a week, and to the whole chain", () => {
    expect(chests.map((deal) => totals.upTo.get(deal.id))).toEqual([
      30, 65, 140, 30,
    ])
    expect(chainTotal(chain, totals)).toBe(170)
  })

  it.each([
    ["the first", chests.slice(1)],
    ["the last of a week", chests.toSpliced(2, 1)],
    ["a whole week", chests.slice(0, 3)],
  ])("have no chain total while a filter hides %s", (_, deals) => {
    expect(chainTotal({ ...chain, deals }, totals)).toBeNull()
  })

  it("take the event's place when none of its other offers is listed", () => {
    const only = groupOfferDeals(
      all.filter((deal) => deal.id.includes("chest")),
      statuses,
      NOW
    )
    expect(only.map((group) => [group.key, group.status?.phase])).toEqual([
      ["season:holidays_2026:chests", "upcoming"],
    ])
    expect(eventCount(only)).toBe(1)
  })

  it("count as one event with its offers", () => {
    expect(grouped).toHaveLength(3)
    expect(eventCount(grouped)).toBe(2)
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
