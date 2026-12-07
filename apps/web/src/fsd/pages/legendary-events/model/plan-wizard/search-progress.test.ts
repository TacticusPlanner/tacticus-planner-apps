import { describe, expect, it, vi } from "vitest"

import { createSearchProgressTracker } from "./search-progress"

const step = (fraction: number, round = 1) => ({
  kind: "progress" as const,
  fraction,
  round,
  cap: 12,
})

describe("createSearchProgressTracker", () => {
  it("reports the current upgrade's progress throttled, and clears when the search stops", () => {
    const tracker = createSearchProgressTracker(250)
    const listener = vi.fn()
    tracker.subscribe(listener)
    expect(tracker.get()).toBeNull()
    tracker.report(step(0.5), 0)
    expect(tracker.get()).toBeNull()

    tracker.start(0)
    expect(tracker.get()).toEqual({ fraction: 0, round: 1 })
    tracker.report(step(0.01), 100)
    expect(tracker.get()?.fraction).toBe(0)
    // Upgrade 4 of a 12 cap, half its candidates scored: 3.5 / 12 of the whole cap.
    tracker.report(step(3.5 / 12, 4), 1000)
    expect(tracker.get()?.round).toBe(4)
    expect(tracker.get()?.fraction).toBeCloseTo(0.5, 9)
    tracker.report({ kind: "round", recommendations: [] }, 2000)
    expect(tracker.get()?.round).toBe(4)
    expect(listener).toHaveBeenCalledTimes(2)

    tracker.stop()
    expect(tracker.get()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(3)
  })
})
