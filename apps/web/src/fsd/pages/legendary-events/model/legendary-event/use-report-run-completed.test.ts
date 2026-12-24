// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useReportRunCompleted } from "./use-report-run-completed"
import type { LiveRunSeen } from "./use-report-run-completed"

const capture = vi.fn()
const analytics = { isReady: true }
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({
    captureEvent: capture,
    isReady: analytics.isReady,
  }),
}))

const HOUR = 60 * 60 * 1000
const END = Date.parse("2026-12-20T00:00:00Z")

const live = (overrides: Partial<LiveRunSeen> = {}): LiveRunSeen => ({
  run: 2,
  endMs: END,
  forecastPoints: 21_340,
  targetPoints: null,
  tokens: 9,
  syncedAtMs: END - 100 * HOUR,
  ...overrides,
})

type Props = Parameters<typeof useReportRunCompleted>[0]

const show = (props: Partial<Props>) =>
  renderHook(() =>
    useReportRunCompleted({
      eventId: "astarLysander",
      live: null,
      results: null,
      teamCount: 0,
      ...props,
    })
  )

const ended = { run: 2, points: 19_870, targetPoints: 21_000 }

describe("useReportRunCompleted", () => {
  beforeEach(() => {
    localStorage.clear()
    capture.mockClear()
    analytics.isReady = true
    vi.useFakeTimers({ now: END - 100 * HOUR })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("reports the ended run against the first forecast and the last bucket it saw", () => {
    show({ live: live() }).unmount()
    // Later in the run the plan has moved with the results; the first forecast stays.
    vi.setSystemTime(END - 5 * HOUR)
    show({
      live: live({
        forecastPoints: 20_000,
        tokens: 3,
        syncedAtMs: END - 5 * HOUR,
      }),
    }).unmount()
    expect(capture).not.toHaveBeenCalled()

    vi.setSystemTime(END + 10 * HOUR)
    show({ results: ended, teamCount: 4 })

    expect(capture).toHaveBeenCalledExactlyOnceWith({
      type: "legendary_event_run_completed",
      eventId: "astarLysander",
      run: 2,
      points: 19_900,
      targetPoints: 21_000,
      forecastPoints: 21_300,
      tokensLeft: 3,
      hoursLeftAtSync: 5,
      teamCount: 4,
    })
  })

  it("reports a run once, however often the page opens", () => {
    vi.setSystemTime(END + HOUR)
    show({ results: ended }).unmount()
    show({ results: ended })

    expect(capture).toHaveBeenCalledOnce()
  })

  it("leaves out what this browser never saw during the run", () => {
    vi.setSystemTime(END + HOUR)
    show({ results: { ...ended, targetPoints: null } })

    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({
        points: 19_900,
        targetPoints: null,
        forecastPoints: null,
        tokensLeft: null,
        hoursLeftAtSync: null,
      })
    )
  })

  it("waits for analytics before it counts the run as reported", () => {
    vi.setSystemTime(END + HOUR)
    analytics.isReady = false
    show({ results: ended }).unmount()
    expect(capture).not.toHaveBeenCalled()

    analytics.isReady = true
    show({ results: ended })
    expect(capture).toHaveBeenCalledOnce()
  })

  it("keeps the run's target after its project moved on to the next run", () => {
    show({ live: live({ targetPoints: 21_000 }) }).unmount()
    show({ live: live({ targetPoints: null }) }).unmount()
    vi.setSystemTime(END + HOUR)
    show({ results: { ...ended, targetPoints: null } })

    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({ targetPoints: 21_000 })
    )
  })

  it("sends nothing from a browser that can't remember it did", () => {
    vi.setSystemTime(END + HOUR)
    const blocked = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("blocked")
      })
    show({ results: ended })
    expect(capture).not.toHaveBeenCalled()
    blocked.mockRestore()
  })

  it("does not read another run's figures", () => {
    show({ live: live({ run: 1 }) }).unmount()
    vi.setSystemTime(END + HOUR)
    show({ results: ended })

    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({ run: 2, tokensLeft: null })
    )
  })
})
