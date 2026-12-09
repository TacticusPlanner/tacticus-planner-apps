import { afterEach, describe, expect, it, vi } from "vitest"

import { collapseUpcoming, selectHomeEvents } from "./select-home-events"
import type { HomeEventRow } from "./select-home-events"

const hse = (definitionId: string, startUtc: string, endUtc: string) => ({
  definitionId,
  startUtc,
  endUtc,
})
const le = (id: string, start: string) => ({
  id,
  eventStageStartDatesUtc: [start],
})

const machineHunt = hse(
  "hse-machine-hunt",
  "2026-10-01T08:00:00Z",
  "2026-10-05T08:00:00Z"
)
const trainingRush = hse(
  "hse-training-rush",
  "2026-10-09T08:00:00Z",
  "2026-10-12T08:00:00Z"
)
const warpSurge = hse(
  "hse-warp-surge",
  "2026-10-20T00:00:00Z",
  "2026-10-23T00:00:00Z"
)
const nightfall = hse(
  "hse-squig-smash",
  "2026-10-25T00:00:00Z",
  "2026-10-28T00:00:00Z"
)
const extra = hse(
  "hse-machine-hunt",
  "2026-11-01T00:00:00Z",
  "2026-11-04T00:00:00Z"
)
const early1 = hse("hse-a", "2026-10-04T00:00:00Z", "2026-10-05T00:00:00Z")
const early2 = hse("hse-b", "2026-10-06T00:00:00Z", "2026-10-07T00:00:00Z")
const early3 = hse("hse-c", "2026-10-08T00:00:00Z", "2026-10-09T00:00:00Z")
// Lysander's run 2026-09-29 → 2026-10-06 (7 days).
const lysander = le("astarLysander", "2026-09-29T00:00:00Z")
const uthar = le("votanUthar", "2026-10-11T00:00:00Z")
const lysanderProgress = {
  id: "astarLysander",
  currentEventRun: 2,
  currentPoints: 3410,
} as never

const summary = (rows: readonly HomeEventRow[]) =>
  rows.map((row) => [
    row.type === "homeScreen"
      ? row.definitionId
      : row.type === "legendaryEvent"
        ? row.unitId
        : row.type,
    row.live,
  ])
// Live rows, then upcoming rows, as one list.
const both = (events: ReturnType<typeof selectHomeEvents>) => [
  ...events.live,
  ...events.upcoming,
]

const eventShop = (
  id: string,
  startUtc: string | null,
  definitionId: string | null = "skull-harvest-shop"
) => ({ id, eventKey: "November2026", definitionId, startUtc, dayCount: 7 })

describe("selectHomeEvents", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("splits the live HSE and Legendary Event from the upcoming ones", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [machineHunt], upcoming: [trainingRush] },
      legendary: { events: [uthar, lysander], progress: [lysanderProgress] },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.live)).toEqual([
      ["hse-machine-hunt", true],
      ["astarLysander", true],
    ])
    expect(summary(events.upcoming)).toEqual([
      ["hse-training-rush", false],
      ["votanUthar", false],
    ])
    const rows = both(events)
    expect(rows[1]).toMatchObject({
      destination: "/legendary-events/astarLysander",
      runNumber: 2,
      points: 3410,
      endMs: Date.parse("2026-10-06T00:00:00Z"),
    })
    // The HSE row opens the HSE tab on that instance (a placeholder's key is definitionId@startUtc).
    expect(rows[0]).toMatchObject({
      destination: `/dailies/hse?event=${encodeURIComponent("hse-machine-hunt@2026-10-01T08:00:00Z")}`,
    })
  })

  it("keys an authored HSE occurrence by its occurrence id", () => {
    const events = selectHomeEvents({
      homeScreen: {
        live: [{ ...machineHunt, occurrenceId: "occ-machine-hunt" }],
        upcoming: [],
      },
      legendary: { events: [], progress: [] },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(events.live[0]).toMatchObject({
      destination: "/dailies/hse?event=occ-machine-hunt",
    })
  })

  it("orders only-upcoming events across both types by start", () => {
    const rows = both(
      selectHomeEvents({
        homeScreen: { live: [], upcoming: [trainingRush] },
        legendary: {
          events: [le("votanUthar", "2026-10-04T00:00:00Z")],
          progress: [],
        },
        nowMs: Date.parse("2026-10-02T00:00:00Z"),
      })
    )

    expect(summary(rows)).toEqual([
      ["votanUthar", false],
      ["hse-training-rush", false],
    ])
    expect(rows[0]).not.toHaveProperty("runNumber")
  })

  it("lists only the Home Screen Events that start first", () => {
    const events = selectHomeEvents({
      homeScreen: {
        live: [machineHunt],
        upcoming: [
          trainingRush,
          { ...warpSurge, startUtc: trainingRush.startUtc },
          nightfall,
          extra,
        ],
      },
      legendary: { events: [lysander, uthar], progress: [] },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.upcoming)).toEqual([
      ["hse-training-rush", false],
      ["hse-warp-surge", false],
      ["votanUthar", false],
    ])
  })

  it("lists every running Home Screen Event, soonest end first", () => {
    const bloodTithe = hse(
      "hse-global-blood-tithe",
      "2026-10-02T08:00:00Z",
      "2026-10-09T08:00:00Z"
    )
    const events = selectHomeEvents({
      homeScreen: { live: [bloodTithe, machineHunt], upcoming: [] },
      legendary: null,
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.live)).toEqual([
      ["hse-machine-hunt", true],
      ["hse-global-blood-tithe", true],
    ])
  })

  it("orders live events by end, then start, then type, so events with one window sit together", () => {
    // Three events end together (a Campaign Event, two HSEs); the Legendary Event ends later.
    const endsAt = "2026-10-07T08:00:00Z"
    const bloodTithe = hse(
      "hse-global-blood-tithe",
      "2026-10-02T08:00:00Z",
      endsAt
    )
    const skullHarvest = hse(
      "hse-skull-harvest",
      "2026-10-02T08:00:00Z",
      endsAt
    )
    const events = selectHomeEvents({
      homeScreen: {
        live: [skullHarvest, machineHunt, bloodTithe],
        upcoming: [],
      },
      legendary: { events: [lysander], progress: [] },
      campaignEvent: {
        status: "live",
        startMs: Date.parse("2026-10-02T08:00:00Z"),
        endMs: Date.parse(endsAt),
        campaignId: null,
        confirmed: true,
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.live)).toEqual([
      ["hse-machine-hunt", true],
      ["astarLysander", true],
      ["campaignEvent", true],
      ["hse-global-blood-tithe", true],
      ["hse-skull-harvest", true],
    ])
  })

  it("lists a live Incursion as live, by its end among the other live events", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [machineHunt], upcoming: [] },
      legendary: null,
      incursion: {
        status: "live",
        startMs: Date.parse("2026-10-02T00:00:00Z"),
        endMs: Date.parse("2026-10-05T00:00:00Z"),
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.live)).toEqual([
      ["incursion", true],
      ["hse-machine-hunt", true],
    ])
    expect(events.live[0]).toMatchObject({ destination: "/my-game/incursions" })
    expect(events.upcoming).toEqual([])
  })

  it("lists a live Campaign Event with the synced campaign, before Incursion", () => {
    const window = {
      status: "live" as const,
      startMs: Date.parse("2026-10-02T00:00:00Z"),
      endMs: Date.parse("2026-10-05T00:00:00Z"),
    }
    const events = selectHomeEvents({
      homeScreen: null,
      legendary: null,
      campaignEvent: {
        ...window,
        campaignId: "eventCampaign1",
        confirmed: true,
      },
      incursion: window,
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.live)).toEqual([
      ["campaignEvent", true],
      ["incursion", true],
    ])
    expect(events.live[0]).toMatchObject({
      campaignId: "eventCampaign1",
      destination: "/my-game/campaign-events",
      endConfirmed: true,
    })
  })

  it("marks a projected Campaign Event window's end as unconfirmed", () => {
    const events = selectHomeEvents({
      homeScreen: null,
      legendary: null,
      campaignEvent: {
        status: "live",
        startMs: Date.parse("2026-10-02T00:00:00Z"),
        endMs: Date.parse("2026-10-05T00:00:00Z"),
        campaignId: "eventCampaign1",
        confirmed: false,
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(events.live[0]).toMatchObject({
      type: "campaignEvent",
      endConfirmed: false,
    })
  })

  it("lists an upcoming Campaign Event by start, without a campaign", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [], upcoming: [trainingRush] },
      legendary: null,
      campaignEvent: {
        status: "upcoming",
        startMs: Date.parse("2026-10-06T00:00:00Z"),
        endMs: Date.parse("2026-10-09T00:00:00Z"),
        // A stale sync names the previous event; it is not this one.
        campaignId: "eventCampaign1",
        confirmed: true,
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.upcoming)).toEqual([
      ["campaignEvent", false],
      ["hse-training-rush", false],
    ])
    expect(events.upcoming[0]).toMatchObject({ campaignId: null })
  })

  it("lists a live Quest Event by its end, linking to the Quest tab", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [machineHunt], upcoming: [] },
      legendary: null,
      incursion: {
        status: "live",
        startMs: Date.parse("2026-10-02T00:00:00Z"),
        endMs: Date.parse("2026-10-05T00:00:00Z"),
      },
      quest: {
        live: [
          {
            key: "occ-quest-1",
            startMs: Date.parse("2026-10-03T00:00:00Z"),
            endMs: Date.parse("2026-10-06T00:00:00Z"),
            featuredCharacterId: "votanChampion",
          },
        ],
        next: {
          key: "occ-quest-2",
          startMs: Date.parse("2026-10-10T00:00:00Z"),
          endMs: Date.parse("2026-10-13T00:00:00Z"),
          featuredCharacterId: "orksWeirdboy",
        },
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.live)).toEqual([
      ["incursion", true],
      ["hse-machine-hunt", true],
      ["quest", true],
    ])
    expect(events.live[2]).toMatchObject({
      featuredCharacterId: "votanChampion",
      destination: "/dailies/quest",
    })
    // The following quest is already upcoming while this one runs.
    expect(events.upcoming).toMatchObject([
      {
        type: "quest",
        featuredCharacterId: "orksWeirdboy",
        live: false,
        destination: "/dailies/quest?hero=orksWeirdboy",
      },
    ])
  })

  it("gives an upcoming Quest Event a slot by start", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [], upcoming: [trainingRush] },
      legendary: null,
      quest: {
        live: [],
        next: {
          key: "quest@2026-10-04T00:00:00Z",
          startMs: Date.parse("2026-10-04T00:00:00Z"),
          endMs: Date.parse("2026-10-07T00:00:00Z"),
          featuredCharacterId: null,
        },
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(events.live).toEqual([])
    expect(summary(events.upcoming)).toEqual([
      ["quest", false],
      ["hse-training-rush", false],
    ])
    expect(events.upcoming[0]).toMatchObject({ featuredCharacterId: null })
  })

  it("gives an upcoming Incursion a row by start, however many events start before it", () => {
    const incursion = {
      status: "upcoming" as const,
      startMs: Date.parse("2026-10-10T00:00:00Z"),
      endMs: Date.parse("2026-10-13T00:00:00Z"),
    }
    const nowMs = Date.parse("2026-10-03T12:00:00Z")

    expect(
      summary(
        selectHomeEvents({
          homeScreen: { live: [], upcoming: [trainingRush] },
          legendary: null,
          incursion,
          nowMs,
        }).upcoming
      )
    ).toEqual([
      ["hse-training-rush", false],
      ["incursion", false],
    ])
    expect(
      summary(
        selectHomeEvents({
          homeScreen: { live: [], upcoming: [early1, early2, early3] },
          legendary: null,
          incursion,
          nowMs,
        }).upcoming
      )
    ).toEqual([
      ["hse-a", false],
      ["incursion", false],
    ])
  })

  it("lists only the next Legendary Event", () => {
    const later = le("bloodDante", "2026-11-20T00:00:00Z")
    const events = selectHomeEvents({
      homeScreen: { live: [], upcoming: [early1, early2, early3] },
      legendary: { events: [later, uthar], progress: [] },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(summary(events.upcoming)).toEqual([
      ["hse-a", false],
      ["votanUthar", false],
    ])
  })

  it("lists a running Hero Release Event and the next one, opening the HRE tab on each", () => {
    const events = selectHomeEvents({
      homeScreen: null,
      legendary: null,
      hre: {
        live: [
          {
            key: "occ-hre-1",
            startMs: Date.parse("2026-10-01T00:00:00Z"),
            endMs: Date.parse("2026-10-15T00:00:00Z"),
            featuredCharacterId: "lostaFearmonger",
          },
        ],
        next: {
          key: "new-character-event@2026-10-20T00:00:00Z",
          startMs: Date.parse("2026-10-20T00:00:00Z"),
          endMs: Date.parse("2026-11-03T00:00:00Z"),
          featuredCharacterId: null,
        },
      },
      nowMs: Date.parse("2026-10-03T12:00:00Z"),
    })

    expect(events.live).toMatchObject([
      {
        type: "hre",
        live: true,
        featuredCharacterId: "lostaFearmonger",
        destination: "/dailies/hre?event=occ-hre-1",
      },
    ])
    expect(events.upcoming).toMatchObject([
      {
        type: "hre",
        live: false,
        destination: `/dailies/hre?event=${encodeURIComponent("new-character-event@2026-10-20T00:00:00Z")}`,
      },
    ])
  })

  it("lists a running Survival event and the next one, opening the Survival page on each", () => {
    const events = selectHomeEvents({
      homeScreen: null,
      legendary: null,
      survival: {
        live: [
          {
            startMs: Date.parse("2026-12-03T00:00:00Z"),
            endMs: Date.parse("2026-12-10T00:00:00Z"),
            survivalEventId: "december-2026",
          },
        ],
        next: {
          startMs: Date.parse("2027-01-07T00:00:00Z"),
          endMs: Date.parse("2027-01-14T00:00:00Z"),
          survivalEventId: null,
        },
      },
      nowMs: Date.parse("2026-12-05T12:00:00Z"),
    })

    expect(events.live).toMatchObject([
      {
        type: "survival",
        live: true,
        survivalEventId: "december-2026",
        destination: "/plan/survival?event=december-2026",
      },
    ])
    expect(events.upcoming).toMatchObject([
      {
        type: "survival",
        live: false,
        survivalEventId: null,
        destination: "/plan/survival",
      },
    ])
  })

  describe("event shops", () => {
    const nowMs = Date.parse("2026-10-03T12:00:00Z")

    it("lists a running shop as live, opening its own shop", () => {
      const events = selectHomeEvents({
        homeScreen: null,
        legendary: null,
        eventShops: [eventShop("october-2026", "2026-10-01T00:00:00Z")],
        nowMs,
      })

      expect(events.live).toMatchObject([
        {
          type: "eventShop",
          live: true,
          dateTba: false,
          endMs: Date.parse("2026-10-08T00:00:00Z"),
          destination: "/plan/event-shop/october-2026",
        },
      ])
      expect(events.upcoming).toEqual([])
    })

    it("lists the next dated shop by start, never an ended one", () => {
      const events = selectHomeEvents({
        homeScreen: { live: [], upcoming: [trainingRush] },
        legendary: null,
        eventShops: [
          eventShop("june-2026", "2026-06-01T00:00:00Z"),
          eventShop("december-2026", "2026-12-01T00:00:00Z"),
          eventShop("november-2026", "2026-10-05T00:00:00Z"),
          eventShop("january-2027", null, null),
        ],
        nowMs,
      })

      expect(events.live).toEqual([])
      expect(summary(events.upcoming)).toEqual([
        ["eventShop", false],
        ["hse-training-rush", false],
      ])
      expect(events.upcoming[0]).toMatchObject({
        key: "event-shop:november-2026",
      })
    })

    it("lists a shop with no start date as TBA, last and never live", () => {
      const events = selectHomeEvents({
        homeScreen: { live: [], upcoming: [trainingRush] },
        legendary: null,
        eventShops: [eventShop("december-2026", null, null)],
        nowMs,
      })

      expect(events.live).toEqual([])
      expect(summary(events.upcoming)).toEqual([
        ["hse-training-rush", false],
        ["eventShop", false],
      ])
      expect(events.upcoming[1]).toMatchObject({
        dateTba: true,
        definitionId: null,
        eventKey: "November2026",
        destination: "/plan/event-shop/december-2026",
      })
    })
  })

  it("skips archived Legendary Events and tolerates a missing source", () => {
    const rows = both(
      selectHomeEvents({
        homeScreen: null,
        legendary: {
          events: [le("bloodDante", "2026-01-01T00:00:00Z"), uthar],
          progress: [],
        },
        nowMs: Date.parse("2026-10-03T12:00:00Z"),
      })
    )
    expect(summary(rows)).toEqual([["votanUthar", false]])

    expect(
      selectHomeEvents({
        homeScreen: { live: [], upcoming: [trainingRush] },
        legendary: null,
        nowMs: Date.parse("2026-10-03T12:00:00Z"),
      }).upcoming
    ).toHaveLength(1)
  })

  it("decides order and liveness by UTC instants, independent of the device timezone", () => {
    const input = {
      homeScreen: {
        live: [],
        upcoming: [
          hse("hse-x", "2026-10-02T08:00:00Z", "2026-10-05T08:00:00Z"),
        ],
      },
      legendary: {
        events: [le("votanUthar", "2026-10-02T07:00:00Z")],
        progress: [],
      },
      nowMs: Date.parse("2026-10-01T00:00:00Z"),
    }
    vi.stubEnv("TZ", "UTC")
    const utc = summary(both(selectHomeEvents(input)))
    vi.stubEnv("TZ", "Pacific/Honolulu")
    const honolulu = summary(both(selectHomeEvents(input)))

    expect(utc).toEqual([
      ["votanUthar", false],
      ["hse-x", false],
    ])
    expect(honolulu).toEqual(utc)
  })
})

describe("collapseUpcoming", () => {
  const nowMs = Date.parse("2026-10-03T12:00:00Z")

  it("shows the first three by start", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [], upcoming: [early1] },
      legendary: { events: [lysander], progress: [] },
      campaignEvent: {
        status: "upcoming",
        startMs: Date.parse("2026-10-05T00:00:00Z"),
        endMs: Date.parse("2026-10-08T00:00:00Z"),
        campaignId: null,
        confirmed: true,
      },
      incursion: {
        status: "upcoming",
        startMs: Date.parse("2026-10-06T00:00:00Z"),
        endMs: Date.parse("2026-10-09T00:00:00Z"),
      },
      eventShops: [eventShop("november-2026", "2026-10-07T00:00:00Z")],
      nowMs,
    })

    expect(events.upcoming).toHaveLength(4)
    expect(summary(collapseUpcoming(events, 3))).toEqual([
      ["hse-a", false],
      ["campaignEvent", false],
      ["incursion", false],
    ])
  })

  it("pins the next Legendary Event into the last slot when none is live", () => {
    const events = selectHomeEvents({
      homeScreen: { live: [], upcoming: [early1] },
      legendary: { events: [uthar], progress: [] },
      campaignEvent: {
        status: "upcoming",
        startMs: Date.parse("2026-10-05T00:00:00Z"),
        endMs: Date.parse("2026-10-08T00:00:00Z"),
        campaignId: null,
        confirmed: true,
      },
      incursion: {
        status: "upcoming",
        startMs: Date.parse("2026-10-06T00:00:00Z"),
        endMs: Date.parse("2026-10-09T00:00:00Z"),
      },
      nowMs,
    })

    expect(summary(collapseUpcoming(events, 3))).toEqual([
      ["hse-a", false],
      ["campaignEvent", false],
      ["votanUthar", false],
    ])
  })
})

const guildWarPhase = (
  kind: "preparation" | "war",
  war: number,
  start: string
) => ({
  phase: kind,
  war,
  season: 29,
  startMs: Date.parse(start),
  endMs: Date.parse(start) + 36 * 3_600_000,
})

describe("selectHomeEvents Guild War", () => {
  it("links every phase to Offense, preparation too", () => {
    const events = selectHomeEvents({
      homeScreen: null,
      legendary: null,
      guildWar: {
        live: guildWarPhase("war", 1, "2026-11-28T09:00:00Z"),
        next: guildWarPhase("preparation", 2, "2026-11-29T21:00:00Z"),
      },
      nowMs: Date.parse("2026-11-29T12:00:00Z"),
    })
    expect(events.live).toEqual([
      expect.objectContaining({
        type: "guildWar",
        phase: "war",
        war: 1,
        live: true,
        destination: "/guild/war/offense",
      }),
    ])
    expect(events.upcoming).toEqual([
      expect.objectContaining({
        type: "guildWar",
        phase: "preparation",
        war: 2,
        live: false,
        destination: "/guild/war/offense",
      }),
    ])
  })

  it("adds no row for a missing phase", () => {
    const events = selectHomeEvents({
      homeScreen: null,
      legendary: null,
      guildWar: {
        live: null,
        next: guildWarPhase("preparation", 1, "2026-11-27T09:00:00Z"),
      },
      nowMs: Date.parse("2026-11-26T12:00:00Z"),
    })
    expect(events.live).toEqual([])
    expect(events.upcoming).toHaveLength(1)
  })
})
