import { describe, expect, it } from "vitest"

import { seasonStatuses } from "./season-status"

describe("seasonStatuses", () => {
  it("marks the newest season live and older ones by finality", () => {
    expect(
      seasonStatuses([
        { season: 115, final: false, startsAt: null, endsAt: null },
        { season: 114, final: false, startsAt: null, endsAt: null },
        { season: 113, final: true, startsAt: null, endsAt: null },
      ])
    ).toEqual(["live", "ended", "final"])
  })

  it("never calls a final season live, even the newest", () => {
    expect(
      seasonStatuses([
        { season: 114, final: true, startsAt: null, endsAt: null },
        { season: 113, final: true, startsAt: null, endsAt: null },
      ])
    ).toEqual(["final", "final"])
  })

  it("has nothing to label without seasons", () => {
    expect(seasonStatuses([])).toEqual([])
  })
})
