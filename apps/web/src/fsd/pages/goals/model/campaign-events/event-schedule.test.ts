import { describe, expect, it } from "vitest"

import { campaignEventSchedule, scheduleNoteParts } from "./event-schedule"

const entry = (
  startUtc: string,
  endUtc: string,
  confirmed = true,
  definitionId = "campaign-event"
) => ({ definitionId, startUtc, endUtc, confirmed })

const now = Date.parse("2026-12-08T12:00:00Z")

describe("campaignEventSchedule", () => {
  it("finds the running window and the next one, once each though the calendar repeats them per date", () => {
    const running = entry("2026-12-01T09:00:00Z", "2026-12-15T09:00:00Z")
    const next = entry("2026-12-24T09:00:00Z", "2027-01-07T09:00:00Z", false)
    const later = entry("2027-01-28T09:00:00Z", "2027-02-11T09:00:00Z", false)

    expect(
      campaignEventSchedule(
        [
          later,
          next,
          running,
          running,
          entry("2026-12-02T00:00:00Z", "2026-12-20T00:00:00Z", true, "quest"),
        ],
        now
      )
    ).toEqual({
      running: {
        startUtc: running.startUtc,
        endUtc: running.endUtc,
        confirmed: true,
      },
      next: { startUtc: next.startUtc, endUtc: next.endUtc, confirmed: false },
    })
  })

  it("has no running window between events and none ahead past the last one", () => {
    expect(
      campaignEventSchedule(
        [entry("2026-11-19T09:00:00Z", "2026-12-03T09:00:00Z")],
        now
      )
    ).toEqual({ running: null, next: null })
  })

  it("treats a window's end as exclusive", () => {
    expect(
      campaignEventSchedule(
        [entry("2026-11-24T12:00:00Z", "2026-12-08T12:00:00Z")],
        now
      ).running
    ).toBeNull()
  })
})

describe("scheduleNoteParts", () => {
  const running = {
    startUtc: "2026-12-01T09:00:00Z",
    endUtc: "2026-12-15T09:00:00Z",
    confirmed: true,
  }
  const next = {
    startUtc: "2026-12-24T09:00:00Z",
    endUtc: "2027-01-07T09:00:00Z",
    confirmed: false,
  }

  it("names the running event, then the next one, approximate when projected", () => {
    expect(scheduleNoteParts({ running, next }, "Tyranids")).toEqual([
      {
        key: "running",
        event: "Tyranids",
        date: running.endUtc,
        approximate: false,
      },
      { key: "next", date: next.startUtc, approximate: true },
    ])
  })

  it("says an event is running when the game didn't say which", () => {
    expect(scheduleNoteParts({ running, next: null }, null)).toEqual([
      { key: "runningUnknown", date: running.endUtc, approximate: false },
    ])
  })

  it("is empty when the calendar knows neither", () => {
    expect(
      scheduleNoteParts({ running: null, next: null }, "Tyranids")
    ).toEqual([])
  })
})
