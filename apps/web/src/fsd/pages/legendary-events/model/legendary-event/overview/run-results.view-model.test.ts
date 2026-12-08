import { describe, expect, it } from "vitest"
import { unitIdSchema } from "@workspace/game-domain"

import type { RunHistory } from "../../../lib/run-history"
import {
  recordRunDays,
  rosterProgression,
  runResults,
} from "./run-results.view-model"

const NOW = Date.parse("2026-12-21T12:00:00Z")
const previous = {
  recordId: "r2",
  run: 2,
  progressAt: "2026-12-19T22:00:00Z",
  points: 16_356,
  lanes: [],
  teamCount: 11,
  deltas: {},
} as unknown as RunHistory

describe("runResults (LE audit 4, A1/A3)", () => {
  it("leads with the run just played, against the wizard's planned points, and offers run 3", () => {
    expect(
      runResults({
        previous,
        currentRun: null,
        nextRun: 3,
        targets: [{ run: 2, points: 16_468 }],
        nowMs: NOW,
      })
    ).toEqual({
      run: 2,
      progressAt: previous.progressAt,
      points: 16_356,
      target: { points: 16_468, reached: false, gap: 112 },
      nextRun: 3,
    })
  })

  it("ignores a target for another run and shows no target", () => {
    const view = runResults({
      previous,
      currentRun: null,
      nextRun: 3,
      targets: [
        { run: 3, points: 20_000 },
        { run: null, points: null },
      ],
      nowMs: NOW,
    })
    expect(view?.target).toBeNull()
  })

  it("shows nothing while a run is in progress or days after the run", () => {
    const base = { previous, nextRun: 3 as const, targets: [] }
    expect(runResults({ ...base, currentRun: 3, nowMs: NOW })).toBeNull()
    expect(
      runResults({
        ...base,
        currentRun: null,
        nowMs: Date.parse("2026-12-26T00:00:00Z"),
      })
    ).toBeNull()
    expect(
      runResults({ ...base, previous: null, currentRun: null, nowMs: NOW })
    ).toBeNull()
  })

  it("offers no next run after run 3", () => {
    const view = runResults({
      previous: { ...previous, run: 3 },
      currentRun: null,
      nextRun: null,
      targets: [],
      nowMs: NOW,
    })
    expect(view?.nextRun).toBeNull()
  })
})

describe("recordRunDays (LE audit 4, A3)", () => {
  const schedule = {
    eventStageStartDatesUtc: ["2026-08-30T00:00:00Z", "2026-12-13T00:00:00Z"],
  }

  it("gives the run's first and last playable day, not the sync date", () => {
    expect(
      recordRunDays(schedule, { run: 2, progressAt: "2026-12-19T22:00:00Z" })
    ).toEqual({
      firstMs: Date.parse("2026-12-13T00:00:00Z"),
      lastMs: Date.parse("2026-12-20T00:00:00Z") - 1,
    })
  })

  it("keeps the run's days when the sync came after the run ended", () => {
    expect(
      recordRunDays(schedule, { run: 2, progressAt: "2026-12-21T09:00:00Z" })
    ).toEqual({
      firstMs: Date.parse("2026-12-13T00:00:00Z"),
      lastMs: Date.parse("2026-12-20T00:00:00Z") - 1,
    })
  })

  it("is null once the next run has started (another cycle)", () => {
    expect(
      recordRunDays(
        {
          eventStageStartDatesUtc: [
            "2026-08-30T00:00:00Z",
            "2026-12-13T00:00:00Z",
            "2027-04-04T00:00:00Z",
          ],
        },
        { run: 2, progressAt: "2027-04-05T09:00:00Z" }
      )
    ).toBeNull()
  })

  it("is null for a record from an earlier cycle of the event", () => {
    expect(
      recordRunDays(schedule, { run: 2, progressAt: "2025-12-19T22:00:00Z" })
    ).toBeNull()
  })
})

describe("rosterProgression (LE audit 4, A1)", () => {
  it("reads the synced progression step as it is", () => {
    expect(
      rosterProgression(
        [
          {
            unitId: unitIdSchema.parse("astarLysander"),
            rank: "Diamond1",
            progressionIndex: "Legendary:RedThreeStars",
          },
        ],
        "astarLysander"
      )
    ).toBe("Legendary:RedThreeStars")
    expect(rosterProgression([], "astarLysander")).toBeUndefined()
  })
})
