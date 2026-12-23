import { describe, expect, it } from "vitest"

import type { LibraryOffer } from "./library-offers"
import {
  eventDayOf,
  offerEventDates,
  offerEventStatus,
  offerEventStatuses,
} from "./offer-event-dates"
import type { DatedGroup } from "./offer-event-dates"
import { offerEvent, offerEventKey, withoutDay } from "./offer-events"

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
  {
    definitionId: "survival",
    startUtc: "2026-12-12T00:00:00Z",
    endUtc: "2026-12-19T00:00:00Z",
    parameters: { survivalEventId: "crescendo-b" },
  },
  {
    definitionId: "hse-against-the-tide",
    startUtc: "2026-12-19T00:00:00Z",
    endUtc: "2026-12-26T00:00:00Z",
    parameters: { hseVariant: "run-2" },
  },
  {
    definitionId: "campaign-event",
    startUtc: "2026-12-10T00:00:00Z",
    endUtc: "2026-12-20T00:00:00Z",
    parameters: null,
  },
]
const NOW = Date.parse("2026-12-16T09:00:00Z")
const dates = offerEventDates({
  rows,
  shops: [
    {
      eventKey: "Holidays2026",
      startUtc: "2026-12-25T00:00:00Z",
      dayCount: 14,
    },
    { eventKey: "January2027", startUtc: null, dayCount: 14 },
  ],
  hreHeroes: new Map([[46, "lostaFearmonger"]]),
  activeCampaign: "eventCampaign3",
  nowMs: NOW,
})

const groupOf = (offers: LibraryOffer[]): DatedGroup => {
  const event = offers[0] ? withoutDay(offerEvent(offers[0])) : null
  return { key: event ? offerEventKey(event) : "none", event, offers }
}

const statusOf = (...offers: LibraryOffer[]) =>
  offerEventStatus(groupOf(offers), dates, NOW)

describe("offerEventDates", () => {
  it("keeps each window once", () => {
    expect(dates.windows.get("battle-pass/thousAhriman")).toHaveLength(1)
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

  it("dates a season by its event shop, or the Survival run that goes with it", () => {
    expect(
      statusOf(offer("product_seasonal_event_holidays_2026_pass"))
    ).toEqual({
      phase: "upcoming",
      dated: true,
      startMs: Date.parse("2026-12-25T00:00:00Z"),
      endMs: Date.parse("2027-01-08T00:00:00Z"),
    })
    expect(
      statusOf(offer("product_seasonal_event_crescendo_01_pass"))
    ).toMatchObject({ phase: "running" })
  })

  it("dates a home screen event by its calendar name and run", () => {
    expect(
      statusOf(offer("product_homescreen_event_defeat_waves_2_playmore"))
    ).toMatchObject({ phase: "upcoming", dated: true })
    expect(
      statusOf(offer("product_homescreen_event_defeat_waves_playmore"))
    ).toBeNull()
  })

  it("dates the campaign event the player's game says is running", () => {
    expect(
      statusOf(offer("product_campaign_eventCampaign3_pass"))
    ).toMatchObject({ phase: "running" })
    expect(statusOf(offer("product_campaign_eventCampaign1_pass"))).toBeNull()
  })

  it("ends a month's season by the id's date and runs an Advent calendar in December", () => {
    expect(statusOf(offer("product_seasonal_event_july_2026_pass"))).toEqual({
      phase: "ended",
      dated: false,
    })
    expect(
      statusOf(offer("product_seasonal_event_december_2026_pass"))
    ).toBeNull()
    const advent = statusOf(
      offer("product_calendar_advent_2026_day_1_M1_M_SHD")
    )
    expect(advent).toMatchObject({ phase: "running" })
    if (!advent?.dated) throw new Error("the calendar has no dates")
    expect(eventDayOf(advent, NOW)).toEqual({ day: 16, total: 24 })
    expect(
      statusOf(offer("product_calendar_advent_2025_day_1_M1_M_SHD"))
    ).toMatchObject({ phase: "ended", dated: true })
  })

  it("tells nothing for an event the calendar lacks or the id can't date", () => {
    expect(statusOf(offer("product_bp_12", "unknownHero"))).toBeNull()
    expect(
      statusOf(offer("product_seasonal_event_crescendo_02_pass"))
    ).toBeNull()
    expect(statusOf(offer("realMoneyProduct_gems_004"))).toBeNull()
  })
})

describe("offerEventStatuses", () => {
  it("ends a battle pass numbered below one the calendar dates", () => {
    const groups = [
      offer("product_bp_42", "darkaCompanion"),
      offer("product_bp_43", "thousAhriman"),
      offer("product_bp_45", "unknownHero"),
      offer("product_seasonal_event_crescendo_02_pass"),
    ].map((one) => groupOf([one]))
    const statuses = offerEventStatuses(groups, dates, NOW)
    expect(statuses.get("battlePass:42")).toEqual({
      phase: "ended",
      dated: false,
    })
    expect(statuses.get("battlePass:43")).toMatchObject({ phase: "running" })
    expect(statuses.get("battlePass:45")).toBeNull()
    expect(statuses.get("season:crescendo_02")).toBeNull()
  })
})
