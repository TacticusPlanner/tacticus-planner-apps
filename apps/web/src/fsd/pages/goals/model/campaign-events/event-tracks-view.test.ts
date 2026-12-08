import { describe, expect, it } from "vitest"

import type { PlanEventTrack } from "@/features/goal-planning"

import {
  eventNodeNumber,
  isEventTrackTier,
  tracksOfTier,
} from "./event-tracks-view"

const track = (id: string, tier: "standard" | "extremis") =>
  ({ id, tier }) as PlanEventTrack

describe("event tracks view", () => {
  it("keeps the plan's ranking within a tier", () => {
    const tracks = [
      track("b:extremis", "extremis"),
      track("a:standard", "standard"),
      track("a:extremis", "extremis"),
    ]
    expect(tracksOfTier(tracks, "extremis").map((item) => item.id)).toEqual([
      "b:extremis",
      "a:extremis",
    ])
  })

  it("numbers Challenge nodes with a B", () => {
    expect(eventNodeNumber({ nodeNumber: 4, challenge: false })).toBe("4")
    expect(eventNodeNumber({ nodeNumber: 2, challenge: true })).toBe("2B")
  })

  it("only accepts the whole event and the two tracks", () => {
    expect(isEventTrackTier("extremis")).toBe(true)
    expect(isEventTrackTier("event")).toBe(true)
    expect(isEventTrackTier("elite")).toBe(false)
  })
})
