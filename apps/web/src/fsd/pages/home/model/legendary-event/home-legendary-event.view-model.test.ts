import { describe, expect, it } from "vitest"

import type {
  LegendaryEvent,
  LegendaryEventProgress,
} from "@/entities/legendary-event"
import {
  farsightEvent,
  lysanderAlphaProgressRecord,
  lysanderEvent,
  utharEvent,
} from "@/test/fixtures/legendary-events"

import {
  buildHomeLegendaryEventViewModel,
  pickFollowingLegendaryEvent,
  pickHomeLegendaryEvent,
} from "./home-legendary-event.view-model"

const DAY = 86_400_000
const retry = () => undefined
const ready = <T>(data: T) => ({ status: "ready" as const, data, retry })
const loading = { status: "loading" as const, retry }
const failed = { status: "error" as const, retry }

/** An event whose three runs start at the given instants. */
const withRuns = (event: LegendaryEvent, ...starts: string[]) =>
  ({ ...event, eventStageStartDatesUtc: starts }) as LegendaryEvent

// Lysander run 1 ended Dec 6; run 2 starts Dec 13 (as in the Dec 2026 schedule).
const lysander = withRuns(
  lysanderEvent,
  "2026-11-29T00:00:00Z",
  "2026-12-13T00:00:00Z",
  "2027-01-10T00:00:00Z"
)
const NOW = Date.parse("2026-12-09T12:00:00Z")
const DURING_RUN_2 = Date.parse("2026-12-15T12:00:00Z")

const lysanderEntry = (
  overrides: Partial<LegendaryEventProgress> = {}
): LegendaryEventProgress =>
  ({
    id: lysander.id,
    alpha: lysanderAlphaProgressRecord,
    beta: null,
    gamma: null,
    currentPoints: 12_531,
    currentCurrency: 40,
    currentShards: 150,
    currentClaimedChestIndex: 6,
    currentEventRun: 2,
    currentEventTokens: {
      current: 4,
      max: 12,
      nextTokenInSeconds: 1800,
      regenDelayInSeconds: 3600,
    },
    hasUsedAdForExtraTokenToday: false,
    extraCurrencyPerPayout: null,
    ...overrides,
  }) as LegendaryEventProgress

const build = (
  overrides: Partial<Parameters<typeof buildHomeLegendaryEventViewModel>[0]>
) =>
  buildHomeLegendaryEventViewModel({
    events: ready([lysander]),
    progress: ready([lysanderEntry()]),
    roster: ready([]),
    nowMs: NOW,
    ...overrides,
  })

describe("pickHomeLegendaryEvent", () => {
  it("prefers the live event over one that starts sooner", () => {
    const uthar = withRuns(utharEvent, "2026-12-10T00:00:00Z")
    const farsight = withRuns(farsightEvent, "2026-12-08T00:00:00Z")
    expect(pickHomeLegendaryEvent([uthar, farsight], NOW)?.event.id).toBe(
      farsight.id
    )
  })

  it("picks the next run to start between runs, skipping archived and TBA events", () => {
    const archived = withRuns(
      utharEvent,
      "2026-01-01T00:00:00Z",
      "2026-02-01T00:00:00Z",
      "2026-03-01T00:00:00Z"
    )
    const tba = withRuns(farsightEvent)
    const picked = pickHomeLegendaryEvent([archived, tba, lysander], NOW)
    expect(picked).toEqual({
      event: lysander,
      live: false,
      startMs: Date.parse("2026-12-13T00:00:00Z"),
      endMs: Date.parse("2026-12-20T00:00:00Z"),
    })
    expect(pickHomeLegendaryEvent([archived, tba], NOW)).toBeNull()
  })
})

describe("buildHomeLegendaryEventViewModel", () => {
  it("waits for the catalog, then for the progress read", () => {
    expect(build({ events: loading }).kind).toBe("loading")
    expect(build({ progress: loading }).kind).toBe("loading")
    expect(build({ events: failed }).kind).toBe("error")
  })

  it("has nothing to show without an announced event", () => {
    expect(build({ events: ready([withRuns(lysanderEvent)]) }).kind).toBe(
      "none"
    )
  })

  it("shows the next run between runs with its lanes' synced progress", () => {
    const viewModel = build({})
    expect(viewModel).toMatchObject({
      kind: "event",
      eventId: "astarLysander",
      live: false,
      run: 2,
      startMs: Date.parse("2026-12-13T00:00:00Z"),
      synced: { kind: "ready" },
    })
    if (viewModel.kind !== "event" || viewModel.synced.kind !== "ready") {
      throw new Error("expected a synced event")
    }
    // Progress carries over between runs, so the lanes show before run 2 starts.
    expect(viewModel.synced.lanes.map(({ laneId }) => laneId)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ])
    expect(
      viewModel.synced.lanes[0]?.objectives.map(({ cleared }) => cleared)
    ).toEqual([2, 8, 0, 8, 13])
  })

  it("counts shards toward the unit's next star from its synced progression", () => {
    // Not owned: 150 of the 400 shards that unlock Lysander.
    expect(build({})).toMatchObject({
      synced: {
        shards: { kind: "step", step: "unlock", shards: 150, stepSize: 400 },
      },
    })
    // Owned at 4 stars: the next step is 5 stars (180 shards), 150 held toward it.
    const owned = {
      unitId: "astarLysander",
      rank: 1,
      progressionIndex: "Legendary:RedFourStars",
    }
    expect(build({ roster: ready([owned]) as never })).toMatchObject({
      synced: {
        shards: { kind: "step", step: "fiveStars", shards: 150, stepSize: 180 },
      },
    })
    // While the roster loads the step is unknown, so no bar yet.
    expect(build({ roster: loading })).toMatchObject({
      synced: { shards: null },
    })
  })

  it("shows each lane of the live run", () => {
    const viewModel = build({ nowMs: DURING_RUN_2 })
    if (viewModel.kind !== "event" || viewModel.synced.kind !== "ready") {
      throw new Error("expected a synced event")
    }
    expect(viewModel.live).toBe(true)
    expect(viewModel.run).toBe(2)
    expect(viewModel.endMs).toBe(Date.parse("2026-12-13T00:00:00Z") + 7 * DAY)
    const [alpha, beta] = viewModel.synced.lanes
    // Alpha: 13 battles with defeat-all, No Resilient, and 1 to 4 objectives each; none complete.
    expect(alpha).toMatchObject({
      laneId: "alpha",
      battleCount: 18,
      completeBattles: 0,
    })
    expect(alpha?.objectives.map(({ cleared }) => cleared)).toEqual([
      2, 8, 0, 8, 13,
    ])
    // A lane the sync has as null reads as nothing cleared.
    expect(beta?.objectives.every(({ cleared }) => cleared === 0)).toBe(true)
  })

  it("shows empty lanes without an entry, and nothing synced when the read fails", () => {
    const empty = build({ progress: ready([]) })
    if (empty.kind !== "event" || empty.synced.kind !== "ready") {
      throw new Error("expected a synced event")
    }
    expect(empty.synced.lanes).toHaveLength(3)
    expect(
      empty.synced.lanes.every(({ objectives }) =>
        objectives.every(({ cleared }) => cleared === 0)
      )
    ).toBe(true)
    // No entry yet: no shards held toward unlocking Lysander.
    expect(empty.synced.shards).toMatchObject({ step: "unlock", shards: 0 })
    expect(build({ progress: failed })).toMatchObject({
      kind: "event",
      synced: { kind: "unavailable" },
    })
  })
})

describe("pickFollowingLegendaryEvent", () => {
  it("picks the other event whose next run starts soonest, never a running one", () => {
    const farsight = withRuns(farsightEvent, "2027-01-17T00:00:00Z")
    const uthar = withRuns(utharEvent, "2027-02-14T00:00:00Z")
    expect(
      pickFollowingLegendaryEvent([lysander, uthar, farsight], lysander.id, NOW)
        ?.event.id
    ).toBe(farsight.id)

    const runningFarsight = withRuns(farsightEvent, "2026-12-08T00:00:00Z")
    expect(
      pickFollowingLegendaryEvent(
        [lysander, runningFarsight, uthar],
        lysander.id,
        NOW
      )?.event.id
    ).toBe(uthar.id)
  })

  it("names the following event's run and start on the card, or none", () => {
    const farsight = withRuns(
      farsightEvent,
      "2027-01-17T00:00:00Z",
      "2027-02-14T00:00:00Z",
      "2027-03-14T00:00:00Z"
    )
    const state = build({ events: ready([lysander, farsight]) })
    expect(state.kind === "event" && state.next).toEqual({
      eventId: farsight.id,
      startMs: Date.parse("2027-01-17T00:00:00Z"),
      run: 1,
    })
    const alone = build({})
    expect(alone.kind === "event" && alone.next).toBeNull()
  })
})
