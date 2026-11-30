import { describe, expect, it } from "vitest"

import { dailyMissionDays } from "./daily-schedule"

const START = Date.parse("2026-12-03T00:00:00Z")
const DAY = 86_400_000

describe("dailyMissionDays", () => {
  it("runs one mission a day from the event start", () => {
    const days = dailyMissionDays(3, { startMs: START, now: START + DAY + 5 })
    expect(days).toEqual([
      { day: 1, dateMs: START, state: "past" },
      { day: 2, dateMs: START + DAY, state: "today" },
      { day: 3, dateMs: START + 2 * DAY, state: "upcoming" },
    ])
  })

  it("starts a later week further into the event", () => {
    const days = dailyMissionDays(2, {
      startMs: START,
      firstDay: 7,
      now: START - DAY,
    })
    expect(days.map((entry) => entry.day)).toEqual([8, 9])
    expect(days.every((entry) => entry.state === "upcoming")).toBe(true)
  })

  it("marks every mission past once the event is over", () => {
    const days = dailyMissionDays(2, { startMs: START, now: START + 30 * DAY })
    expect(days.map((entry) => entry.state)).toEqual(["past", "past"])
  })
})
