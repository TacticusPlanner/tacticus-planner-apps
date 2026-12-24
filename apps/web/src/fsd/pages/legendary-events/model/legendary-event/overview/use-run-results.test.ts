import { describe, expect, it } from "vitest"

import type { TokenPlanView } from "@/features/legendary-event-tokens"

import type { RunHistory } from "../../../lib/run-history"
import type { RunStatusViewModel } from "../legendary-event-page.view-model"
import { endedRunReport, liveRunSeen } from "./use-run-results"

const active = { state: "active", runStartMs: 0, runEndMs: 1000 } as const
const synced = {
  kind: "synced",
  points: 19_870,
  tokens: { current: 4, max: 12, next: null },
} as unknown as RunStatusViewModel
const plan = (tokensUsed: number) =>
  ({
    kind: "ready",
    forecast: {
      runs: [
        { run: 1, tokensUsed: 0, endingPoints: 8000 },
        { run: 2, tokensUsed, endingPoints: 21_000 },
      ],
    },
  }) as unknown as TokenPlanView

const seen = (overrides: Partial<Parameters<typeof liveRunSeen>[0]> = {}) =>
  liveRunSeen({
    lifecycle: active,
    currentRun: 2,
    runStatus: synced,
    settingsKnown: true,
    syncedAtMs: 500,
    targets: [{ run: 2, points: 21_000 }],
    tokenPlan: plan(30),
    ...overrides,
  })

describe("liveRunSeen", () => {
  it("reads the run in progress: its forecast, target, bucket and last sync", () => {
    expect(seen()).toEqual({
      run: 2,
      endMs: 1000,
      forecastPoints: 21_000,
      targetPoints: 21_000,
      tokens: 4,
      syncedAtMs: 500,
    })
  })

  it("has no forecast while the plan spends no token", () => {
    expect(seen({ tokenPlan: plan(0) })?.forecastPoints).toBeNull()
    expect(seen({ tokenPlan: { kind: "loading" } })?.forecastPoints).toBeNull()
  })

  it("has no forecast until the account's planning settings are read", () => {
    expect(seen({ settingsKnown: false })?.forecastPoints).toBeNull()
  })

  it("sees nothing before a sync from during the run", () => {
    const lifecycle = { ...active, runStartMs: 400 }
    expect(seen({ lifecycle, syncedAtMs: 399 })).toBeNull()
    expect(seen({ lifecycle, syncedAtMs: null })).toBeNull()
    expect(seen({ lifecycle, syncedAtMs: 400 })).not.toBeNull()
  })

  it("sees nothing between runs or before the status is synced", () => {
    expect(seen({ currentRun: null })).toBeNull()
    expect(seen({ runStatus: { kind: "loading" } })).toBeNull()
  })
})

describe("endedRunReport", () => {
  const DAY = 24 * 60 * 60 * 1000
  const END = Date.parse("2026-12-20T00:00:00Z")
  const schedule = {
    eventStageStartDatesUtc: ["2026-08-30T00:00:00Z", "2026-12-13T00:00:00Z"],
  }
  const previous = {
    run: 2,
    // The last clear came on the run's second day.
    progressAt: "2026-12-14T22:00:00Z",
    points: 15_000,
  } as unknown as RunHistory
  const report = (
    overrides: Partial<Parameters<typeof endedRunReport>[0]> = {}
  ) =>
    endedRunReport({
      previous,
      currentRun: null,
      schedule,
      runStatus: synced,
      syncedAtMs: END + 1,
      syncFailed: false,
      nowMs: END + DAY,
      ...overrides,
    })

  it("reports the points synced after the end, not the record's", () => {
    expect(report()).toEqual({ run: 2, points: 19_870 })
  })

  it("counts its days from the run's end, not from the last progress", () => {
    expect(report({ nowMs: END + 5 * DAY })).not.toBeNull()
    expect(report({ nowMs: END + 5 * DAY + 1 })).toBeNull()
  })

  it("waits for a sync from after the end, and takes the record when it failed", () => {
    expect(report({ syncedAtMs: END - 1 })).toBeNull()
    expect(report({ syncedAtMs: undefined })).toBeNull()
    expect(report({ runStatus: { kind: "loading" } })).toBeNull()
    expect(report({ syncedAtMs: END - 1, syncFailed: true })).toEqual({
      run: 2,
      points: 15_000,
    })
  })

  it("reports nothing during a run or without a record", () => {
    expect(report({ currentRun: 3 })).toBeNull()
    expect(report({ previous: null })).toBeNull()
  })
})
