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
    progressObservedAtMs: null,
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

  it("shows the next run between runs with points and shards, but no tokens or lanes", () => {
    const viewModel = build({})
    expect(viewModel).toMatchObject({
      kind: "event",
      eventId: "astarLysander",
      live: false,
      run: 2,
      startMs: Date.parse("2026-12-13T00:00:00Z"),
      row: { destination: "/legendary-events/astarLysander", live: false },
      synced: {
        kind: "entry",
        tokens: null,
        points: 12_531,
        lanes: null,
      },
    })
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

  it("adds the live run's tokens, with the next token anchored to the sync, and each lane", () => {
    const observedAt = DURING_RUN_2 - 10 * 60_000
    const viewModel = build({
      nowMs: DURING_RUN_2,
      progressObservedAtMs: observedAt,
    })
    if (viewModel.kind !== "event" || viewModel.synced.kind !== "entry") {
      throw new Error("expected a synced event")
    }
    expect(viewModel.live).toBe(true)
    expect(viewModel.run).toBe(2)
    expect(viewModel.endMs).toBe(Date.parse("2026-12-13T00:00:00Z") + 7 * DAY)
    expect(viewModel.synced.tokens).toEqual({
      current: 4,
      max: 12,
      nextMs: observedAt + 1_800_000,
    })
    const [alpha, beta] = viewModel.synced.lanes ?? []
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

  it("has no next token when the bucket is full or the sync time is unknown", () => {
    const full = build({
      nowMs: DURING_RUN_2,
      progressObservedAtMs: DURING_RUN_2,
      progress: ready([
        lysanderEntry({
          currentEventTokens: {
            current: 12,
            max: 12,
            nextTokenInSeconds: 0,
            regenDelayInSeconds: 3600,
          },
        }),
      ]),
    })
    expect(full).toMatchObject({
      synced: { tokens: { current: 12, max: 12, nextMs: null } },
    })
    expect(build({ nowMs: DURING_RUN_2 })).toMatchObject({
      synced: { tokens: { nextMs: null } },
    })
  })

  it("tells a missing entry apart from a failed progress read", () => {
    expect(build({ progress: ready([]) })).toMatchObject({
      kind: "event",
      synced: { kind: "none" },
    })
    expect(build({ progress: failed })).toMatchObject({
      kind: "event",
      synced: { kind: "unavailable" },
    })
  })
})
