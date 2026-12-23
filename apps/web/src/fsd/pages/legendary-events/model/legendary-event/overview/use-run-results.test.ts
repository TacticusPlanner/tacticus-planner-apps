import { describe, expect, it } from "vitest"

import type { TokenPlanView } from "@/features/legendary-event-tokens"

import type { RunStatusViewModel } from "../legendary-event-page.view-model"
import { liveRunSeen } from "./use-run-results"

const active = { state: "active", runStartMs: 0, runEndMs: 1000 } as const
const synced = {
  kind: "synced",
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
    syncedAtMs: 500,
    tokenPlan: plan(30),
    ...overrides,
  })

describe("liveRunSeen", () => {
  it("reads the run in progress: its forecast, bucket and last sync", () => {
    expect(seen()).toEqual({
      run: 2,
      endMs: 1000,
      forecastPoints: 21_000,
      tokens: 4,
      syncedAtMs: 500,
    })
  })

  it("has no forecast while the plan spends no token", () => {
    expect(seen({ tokenPlan: plan(0) })?.forecastPoints).toBeNull()
    expect(
      seen({ tokenPlan: { kind: "noTeams" } as TokenPlanView })?.forecastPoints
    ).toBeNull()
  })

  it("sees nothing between runs or before the status is synced", () => {
    expect(seen({ currentRun: null })).toBeNull()
    expect(seen({ runStatus: { kind: "loading" } })).toBeNull()
  })
})
