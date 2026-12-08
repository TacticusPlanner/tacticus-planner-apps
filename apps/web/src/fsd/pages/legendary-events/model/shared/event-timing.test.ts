import { describe, expect, it } from "vitest"

import { eventTiming } from "./event-timing"

const DAY_MS = 24 * 60 * 60 * 1000

// Tests run in UTC (vite.config.ts pins TZ), so the device zone is UTC here.
describe("eventTiming (LE audit 4, N8)", () => {
  const start = Date.parse("2026-12-13T00:00:00Z")
  const lifecycle = (state: "upcoming" | "active") => ({
    state,
    runStartMs: start,
    runEndMs: start + 7 * DAY_MS,
  })

  it("counts calendar days when the line shows a date", () => {
    const now = Date.parse("2026-12-08T18:30:00Z")
    const timing = eventTiming(lifecycle("upcoming"), now, "en", "en", false)
    expect(timing?.date).toBe("Dec 13")
    // 4 days 5 hours, but Dec 8 → Dec 13 is 5 days on the calendar beside it.
    expect(timing?.when).toBe("5 days")
  })

  it("names a run's last playable day, not the 00:00 UTC end", () => {
    const now = Date.parse("2026-12-15T09:00:00Z")
    const timing = eventTiming(lifecycle("active"), now, "en", "en", false)
    expect(timing?.date).toBe("Dec 19")
    expect(timing?.when).toBe("4 days")
  })
})
