// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ClearEstimateConfig } from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { setTestAuth } from "@/test/auth"
import { unitPowerContextFixture } from "@/test/fixtures/unit-power"

import { EMPTY_PLAN } from "./plan.fixtures"
import { usePlanSource } from "./use-plan-source"

const CONFIG: ClearEstimateConfig = {
  powerRatio: 1.2,
  calibrated: true,
  hordeMultipliers: new Map(),
  unitPower: unitPowerContextFixture(),
}
const CONFIG_STATE = { status: "ready", config: CONFIG }
let configState: unknown = CONFIG_STATE
let eventData: unknown = utharEvent
let planQuery = { query: { status: "success", data: EMPTY_PLAN } }
const PAID_SETTINGS = { showPaidOptions: false, loading: false, failed: false }
let paidSettings = PAID_SETTINGS
const EVENTS = [utharEvent]
const ROSTER: never[] = []
const BATTLES: never[] = []
const PROGRESS = { currentEventRun: 2 }
let progress: unknown = PROGRESS
let roster: unknown = ROSTER
let syncTimes = { syncedAtMs: 100 as number | null, progressObservedAtMs: null }
let syncStatus = "ready"
let refreshing = false
const FAILED_GOALS = { status: "failed" }

// Like the real reads, every render hands out a new state object around the same data.
const read = (data: unknown) => ({ status: "ready", data, retry: vi.fn() })

// Stable across renders, like the real resolver (a test swaps it to check the frozen source).
let unitName = () => ""
vi.mock("@/shared/unit-name", () => ({ useUnitName: () => unitName }))
vi.mock("@/shared/unit-power", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/unit-power")>()),
  useUnitPowerContext: () => ({}),
}))
vi.mock("@/features/legendary-event-goals", () => ({
  useLegendaryEventGoalTargets: () => FAILED_GOALS,
}))
vi.mock("@/features/legendary-event-plan", () => ({
  useShowPaidOptions: () => ({
    ...paidSettings,
    retry: vi.fn(),
    setShowPaidOptions: vi.fn(),
  }),
}))
vi.mock("@/shared/local-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/local-data")>()),
  useLocalDataRefreshing: () => refreshing,
}))
vi.mock("@/shared/player-data-status", () => ({
  usePlayerDataStatus: () => ({ status: syncStatus }),
}))
vi.mock("@/entities/npc", () => ({
  useNpcsById: () => ({ status: "loading" }),
}))
vi.mock("@/entities/legendary-event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/legendary-event")>()),
  useLegendaryEvent: () => ({
    status: "ready",
    data: eventData,
    retry: vi.fn(),
    nowMs: 0,
    // Re-derived every render, as the minute tick does.
    lifecycle: { state: "active", runStartMs: 1, runEndMs: 2 },
    missing: false,
  }),
  useLegendaryEvents: () => read(EVENTS),
  useLegendaryEventProgress: () => read(progress),
  useLegendaryEventUnits: () => read(legendaryEventCharacters),
  useLegendaryEventRoster: () => read(roster),
  useLegendaryEventBattles: () => read(BATTLES),
  useLegendaryEventSyncTimes: () => read(syncTimes),
  useClearEstimateConfig: () => configState,
  usePlanWriteQueue: () => planQuery,
}))

describe("usePlanSource", () => {
  beforeEach(() => {
    setTestAuth({ authenticated: true })
    progress = PROGRESS
    roster = ROSTER
    unitName = () => ""
    configState = CONFIG_STATE
    eventData = utharEvent
    planQuery = { query: { status: "success", data: EMPTY_PLAN } }
    paidSettings = PAID_SETTINGS
    syncTimes = { syncedAtMs: 100, progressObservedAtMs: null }
    syncStatus = "ready"
    refreshing = false
  })

  it("plans with the account's Show paid options over the stored plan's, both ways", () => {
    const paidOf = () => {
      const { result } = renderHook(() => usePlanSource(utharEvent.id))
      if (result.current.status !== "ready") throw new Error("not ready")
      return result.current.inputs.plan.showPaidOptions
    }
    paidSettings = { ...PAID_SETTINGS, showPaidOptions: true }
    planQuery = {
      query: {
        status: "success",
        data: { ...EMPTY_PLAN, showPaidOptions: false },
      },
    }
    expect(paidOf()).toBe(true)

    paidSettings = { ...PAID_SETTINGS, showPaidOptions: false }
    planQuery = {
      query: {
        status: "success",
        data: { ...EMPTY_PLAN, showPaidOptions: true },
      },
    }
    expect(paidOf()).toBe(false)
  })

  it("waits for the account settings, and fails rather than plan with their defaults", () => {
    paidSettings = { ...PAID_SETTINGS, loading: true }
    expect(
      renderHook(() => usePlanSource(utharEvent.id)).result.current.status
    ).not.toBe("ready")

    paidSettings = { ...PAID_SETTINGS, failed: true }
    expect(
      renderHook(() => usePlanSource(utharEvent.id)).result.current.status
    ).toBe("error")
  })

  it("is ready for an event with no synced progress", () => {
    // An upcoming event (Lost a Bile) has no progress record: the read is ready with no data.
    progress = undefined
    const { result } = renderHook(() => usePlanSource(utharEvent.id))
    expect(result.current.status).toBe("ready")
  })

  it("waits for the first sync instead of planning an empty roster", () => {
    syncTimes = { ...syncTimes, syncedAtMs: null }
    syncStatus = "syncing"
    roster = undefined
    progress = undefined
    const { result, rerender } = renderHook(() => usePlanSource(utharEvent.id))
    expect(result.current.status).toBe("syncing")
    // The roster is stored before the event progress: still not everything.
    roster = ROSTER
    rerender()
    expect(result.current.status).toBe("syncing")
    progress = PROGRESS
    syncTimes = { ...syncTimes, syncedAtMs: 200 }
    syncStatus = "ready"
    rerender()
    if (result.current.status !== "ready") throw new Error("not ready")
    expect(result.current.inputs.progress).toBe(PROGRESS)
    expect(result.current.update).toBeUndefined()
  })

  it("waits for the event progress when a retried sync's time is read first", () => {
    // The roster is there from the sync that failed halfway.
    syncTimes = { ...syncTimes, syncedAtMs: null }
    syncStatus = "syncing"
    progress = undefined
    const { result, rerender } = renderHook(() => usePlanSource(utharEvent.id))
    syncTimes = { ...syncTimes, syncedAtMs: 200 }
    syncStatus = "ready"
    refreshing = true
    rerender()
    expect(result.current.status).toBe("loading")
    progress = PROGRESS
    refreshing = false
    rerender()
    if (result.current.status !== "ready") throw new Error("not ready")
    expect(result.current.inputs.progress).toBe(PROGRESS)
  })

  it("says the roster never synced when no sync is on its way", () => {
    syncTimes = { ...syncTimes, syncedAtMs: null }
    // A sync that failed halfway stored the roster but not the event progress.
    for (const synced of [undefined, ROSTER]) {
      roster = synced
      for (const status of ["idle", "error"]) {
        syncStatus = status
        expect(
          renderHook(() => usePlanSource(utharEvent.id)).result.current.status
        ).toBe("notSynced")
      }
    }
  })

  it("offers to plan again once a sync brought a newer roster, and only then", () => {
    const { result, rerender } = renderHook(() => usePlanSource(utharEvent.id))
    const first = result.current
    if (first.status !== "ready") throw new Error("not ready")
    // A sync that changed nothing the plan reads.
    syncTimes = { ...syncTimes, syncedAtMs: 200 }
    rerender()
    expect(result.current).toBe(first)
    const newer: never[] = []
    roster = newer
    rerender()
    const offered = result.current
    if (offered.status !== "ready") throw new Error("not ready")
    expect(offered.inputs).toBe(first.inputs)
    act(() => offered.update?.())
    const updated = result.current
    if (updated.status !== "ready") throw new Error("not ready")
    expect(updated.inputs.roster).toBe(newer)
    expect(updated.update).toBeUndefined()
  })

  it("keeps the same inputs and goal targets across renders", () => {
    // A failed goal read still plans, without reusing goals.
    const { result, rerender } = renderHook(() => usePlanSource(utharEvent.id))
    const first = result.current
    expect(first.status).toBe("ready")
    rerender()
    const second = result.current
    if (first.status !== "ready" || second.status !== "ready") {
      throw new Error("not ready")
    }
    expect(second.inputs).toBe(first.inputs)
    expect(second.goalTargets).toBe(first.goalTargets)
    expect(second.goalTargets.size).toBe(0)
  })
  it("keeps its first ready value when a read refetches or the unit names change", () => {
    const { result, rerender } = renderHook(() => usePlanSource(utharEvent.id))
    const first = result.current
    // A refetch hands out new arrays around the same data; a language switch, a new resolver.
    roster = []
    progress = { ...PROGRESS }
    unitName = () => "renamed"
    rerender()
    expect(result.current).toBe(first)
  })
  it("says there is nothing to reach when the event has no reward ladder", () => {
    eventData = { ...utharEvent, rewards: undefined }
    const { result } = renderHook(() => usePlanSource(utharEvent.id))
    expect(result.current).toMatchObject({
      status: "nothingToReach",
      reason: "noLadder",
    })
  })

  it("names unit power as missing when clear estimates are unavailable", () => {
    configState = { status: "ready", config: { ...CONFIG, unitPower: null } }
    const { result } = renderHook(() => usePlanSource(utharEvent.id))
    expect(result.current).toMatchObject({
      status: "noEstimates",
      missing: ["unitPower"],
    })
  })
})
