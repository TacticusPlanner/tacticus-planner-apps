import { describe, expect, it } from "vitest"

import { nextAnnouncedLegendaryEventRun } from "./next-run"

const lysander = {
  id: "astarLysander",
  eventStageStartDatesUtc: ["2026-08-30T00:00:00Z", "2026-12-13T00:00:00Z"],
}
const farsight = {
  id: "tauFarsight",
  eventStageStartDatesUtc: [
    "2025-12-28T00:00:00Z",
    "2026-06-21T00:00:00Z",
    "2027-01-17T00:00:00Z",
  ],
}
const at = (iso: string) => Date.parse(iso)

describe("nextAnnouncedLegendaryEventRun", () => {
  it("picks the earliest announced start after now across every event", () => {
    expect(
      nextAnnouncedLegendaryEventRun(
        [farsight, lysander],
        at("2026-12-01T12:00:00Z")
      )
    ).toEqual({
      eventId: "astarLysander",
      startMs: at("2026-12-13T00:00:00Z"),
      endMs: at("2026-12-20T00:00:00Z"),
    })
  })

  it("looks past a run that is live, from its first instant", () => {
    for (const now of ["2026-12-13T00:00:00Z", "2026-12-16T12:00:00Z"]) {
      expect(
        nextAnnouncedLegendaryEventRun([lysander, farsight], at(now))?.eventId
      ).toBe("tauFarsight")
    }
  })

  it("is null when only estimated runs are left, or a date is unreadable", () => {
    expect(
      nextAnnouncedLegendaryEventRun(
        [lysander, { id: "broken", eventStageStartDatesUtc: ["soon"] }],
        at("2026-12-23T12:00:00Z")
      )
    ).toBeNull()
    expect(nextAnnouncedLegendaryEventRun([], 0)).toBeNull()
  })
})
