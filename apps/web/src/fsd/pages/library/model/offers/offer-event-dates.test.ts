import { describe, expect, it } from "vitest"

import type { LibraryOffer } from "./library-offers"
import {
  offerEventDates,
  offerEventStatus,
  offerEventStatuses,
  statusRank,
} from "./offer-event-dates"
import { groupOffersByEvent } from "./offer-events"

const offer = (
  id: string,
  shardsOf: string | null = null,
  event: Partial<Pick<LibraryOffer, "eventKind" | "eventNumber">> = {}
): LibraryOffer => ({
  id,
  category: "Seasonal Offers",
  priceUsdCents: 999,
  eventKind: event.eventKind ?? null,
  eventNumber: event.eventNumber ?? null,
  eventWeek: null,
  rewards:
    shardsOf === null
      ? []
      : [
          {
            type: `shards_${shardsOf}`,
            min: 10,
            max: 10,
            bs: 350,
            basis: "market",
            via: null,
          },
        ],
  valueBs: 1000,
})

const row = (
  definitionId: string,
  hero: string,
  startUtc: string,
  endUtc: string
) => ({
  definitionId,
  startUtc,
  endUtc,
  parameters: { featuredCharacterId: hero },
})

const rows = [
  row(
    "battle-pass",
    "thousAhriman",
    "2026-11-15T00:00:00Z",
    "2026-12-20T00:00:00Z"
  ),
  // One row per day the event shows on: the same window twice.
  row(
    "battle-pass",
    "thousAhriman",
    "2026-11-15T00:00:00Z",
    "2026-12-20T00:00:00Z"
  ),
  row(
    "battle-pass",
    "spaceWolfPriest",
    "2026-12-20T00:00:00Z",
    "2027-01-24T00:00:00Z"
  ),
  row("quest", "orksWeirdboy", "2026-11-25T00:00:00Z", "2026-11-28T00:00:00Z"),
  row(
    "new-character-event",
    "lostaFearmonger",
    "2026-11-22T00:00:00Z",
    "2026-12-06T00:00:00Z"
  ),
  row(
    "legendary-event",
    "thousAhriman",
    "2026-11-01T00:00:00Z",
    "2026-11-08T00:00:00Z"
  ),
]
const dates = offerEventDates(rows, new Map([[46, "lostaFearmonger"]]))
const NOW = Date.parse("2026-12-16T09:00:00Z")

const statusOf = (...offers: LibraryOffer[]) => {
  const [group] = groupOffersByEvent(offers)
  if (!group) throw new Error("no group")
  return offerEventStatus(group, dates, NOW)
}

describe("offerEventDates", () => {
  it("keeps each window once and only the events that sell offers", () => {
    expect(dates.windows.get("battle-pass")?.get("thousAhriman")).toHaveLength(
      1
    )
    expect(dates.windows.has("legendary-event")).toBe(false)
  })
})

describe("offerEventStatus", () => {
  it("dates a battle pass by the hero its offers pay shards of", () => {
    expect(statusOf(offer("product_bp_43", "thousAhriman"))).toEqual({
      phase: "running",
      dated: true,
      startMs: Date.parse("2026-11-15T00:00:00Z"),
      endMs: Date.parse("2026-12-20T00:00:00Z"),
    })
    expect(statusOf(offer("product_bp_44", "spaceWolfPriest"))).toMatchObject({
      phase: "upcoming",
    })
  })

  it("dates a Quest by its hero and a Hero Release Event by its number", () => {
    expect(
      statusOf(
        offer("realMoneyProduct_lhe_adventure_bundle_72", "orksWeirdboy", {
          eventKind: "questEvent",
          eventNumber: 72,
        })
      )
    ).toMatchObject({ phase: "ended", dated: true })
    expect(
      statusOf(
        offer("realMoneyProduct_hreBundle_w1_46", null, {
          eventKind: "heroReleaseEvent",
          eventNumber: 46,
        })
      )
    ).toMatchObject({ phase: "ended", dated: true })
  })

  it("ends a month's season and an Advent calendar by the id's date", () => {
    expect(statusOf(offer("product_seasonal_event_july_2026_pass"))).toEqual({
      phase: "ended",
      dated: false,
    })
    expect(
      statusOf(offer("product_seasonal_event_december_2026_pass"))
    ).toBeNull()
    expect(
      statusOf(offer("product_calendar_advent_2026_day_1_M1_M_SHD"))
    ).toBeNull()
    expect(
      statusOf(offer("product_calendar_advent_2025_day_1_M1_M_SHD"))
    ).toEqual({ phase: "ended", dated: false })
  })

  it("tells nothing for an event the calendar lacks or the id can't date", () => {
    expect(statusOf(offer("product_bp_12", "unknownHero"))).toBeNull()
    expect(
      statusOf(offer("product_seasonal_event_crescendo_01_pass"))
    ).toBeNull()
    expect(statusOf(offer("realMoneyProduct_gems_004"))).toBeNull()
  })
})

describe("offerEventStatuses", () => {
  it("ends a battle pass numbered below one the calendar dates", () => {
    const groups = groupOffersByEvent([
      offer("product_bp_42", "darkaCompanion"),
      offer("product_bp_43", "thousAhriman"),
      offer("product_bp_45", "unknownHero"),
      offer("product_seasonal_event_crescendo_01_pass"),
    ])
    const statuses = offerEventStatuses(groups, dates, NOW)
    expect(statuses.get("battlePass:42")).toEqual({
      phase: "ended",
      dated: false,
    })
    expect(statuses.get("battlePass:43")).toMatchObject({ phase: "running" })
    expect(statuses.get("battlePass:45")).toBeNull()
    expect(statuses.get("season:crescendo_01")).toBeNull()
  })
})

describe("statusRank", () => {
  it("puts running first and ended last", () => {
    expect(
      [
        { phase: "ended", dated: false } as const,
        null,
        statusOf(offer("product_bp_44", "spaceWolfPriest")),
        statusOf(offer("product_bp_43", "thousAhriman")),
      ].map(statusRank)
    ).toEqual([3, 2, 1, 0])
  })
})
