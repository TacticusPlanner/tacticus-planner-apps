import { describe, expect, it } from "vitest"

import { otherLiveEvent } from "./other-live-event"

const at = (iso: string) => Date.parse(iso)
const DURING = at("2026-12-15T12:00:00Z")
const AFTER = at("2026-12-21T12:00:00Z")
const live = {
  id: "live",
  eventStageStartDatesUtc: ["2026-12-13T00:00:00Z"],
}
const upcoming = {
  id: "upcoming",
  eventStageStartDatesUtc: ["2026-06-21T00:00:00Z", "2027-01-17T00:00:00Z"],
}
const finished = {
  id: "finished",
  eventStageStartDatesUtc: [
    "2025-05-04T00:00:00Z",
    "2025-09-07T00:00:00Z",
    "2026-01-01T00:00:00Z",
  ],
}
const events = [upcoming, live, finished]

describe("otherLiveEvent", () => {
  it("names the live event while an unfinished event waits for its next run", () => {
    expect(otherLiveEvent(events, "upcoming", DURING, DURING)).toEqual({
      event: live,
      ended: false,
    })
  })

  it.each(["live", "finished", "unknown"])("is null for the %s event", (id) => {
    expect(otherLiveEvent(events, id, DURING, DURING)).toBeNull()
    expect(otherLiveEvent(events, id, AFTER, DURING)).toBeNull()
  })

  it("still names the event after it ended when the last sync was during it", () => {
    expect(otherLiveEvent(events, "upcoming", AFTER, DURING)).toEqual({
      event: live,
      ended: true,
    })
  })

  it("still names it once the viewed event's own run has started", () => {
    const now = at("2027-01-17T12:00:00Z")
    expect(otherLiveEvent(events, "upcoming", now, DURING)).toEqual({
      event: live,
      ended: true,
    })
  })

  it.each([
    ["after a sync since it ended", at("2026-12-20T00:00:00Z")],
    ["when the last sync was before it started", at("2026-12-12T00:00:00Z")],
    ["when the sync time is unknown", null],
  ])("is null once it ended %s", (_, syncedAtMs) => {
    expect(otherLiveEvent(events, "upcoming", AFTER, syncedAtMs)).toBeNull()
  })
})
