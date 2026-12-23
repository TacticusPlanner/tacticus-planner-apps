import { describe, expect, it } from "vitest"

import { seasonLine } from "./season-line"

const live = {
  final: false,
  startsAt: "2026-12-02T10:00:00Z",
  endsAt: "2026-12-15T10:00:00Z",
}

describe("seasonLine", () => {
  it("gives a live season's day", () => {
    expect(
      seasonLine(live, Date.parse("2026-12-10T18:00:00Z"), "en-US")
    ).toEqual({ kind: "live", n: 9, m: 13 })
  })

  it("gives a final season's short date range", () => {
    const line = seasonLine(
      {
        final: true,
        startsAt: "2026-11-18T10:00:00Z",
        endsAt: "2026-12-01T10:00:00Z",
      },
      Date.parse("2026-12-10T18:00:00Z"),
      "en-US"
    )
    expect(line).toEqual({ kind: "dates", range: "Nov 18 – Dec 1" })
  })

  it("gives the years when the season is outside the current year", () => {
    const line = seasonLine(
      {
        final: true,
        startsAt: "2025-11-19T10:00:00Z",
        endsAt: "2025-12-02T10:00:00Z",
      },
      Date.parse("2026-12-10T18:00:00Z"),
      "en-US"
    )
    expect(line).toEqual({
      kind: "dates",
      range: "Nov 19, 2025 – Dec 2, 2025",
    })
  })

  it("gives the dates once a live season's end has passed", () => {
    expect(
      seasonLine(live, Date.parse("2026-12-16T10:00:00Z"), "en-US").kind
    ).toBe("dates")
  })

  it("gives the season alone when its dates are unknown", () => {
    expect(
      seasonLine({ final: true, startsAt: null, endsAt: null }, 0, "en-US")
    ).toEqual({ kind: "plain" })
  })
})
