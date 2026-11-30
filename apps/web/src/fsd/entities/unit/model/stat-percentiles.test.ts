import { describe, expect, it } from "vitest"

import { percentileBelow, toughnessStandings } from "./stat-percentiles"

describe("percentileBelow", () => {
  it("is the share strictly lower, ties not counted", () => {
    expect(percentileBelow(3, [1, 2, 3, 3])).toBe(50)
    expect(percentileBelow(1, [])).toBe(0)
  })
})

describe("toughnessStandings", () => {
  it("places each character's Health and Armour among all characters", () => {
    const standings = toughnessStandings([
      { id: "tank", health: 120, armour: 30 },
      { id: "glass", health: 60, armour: 10 },
      { id: "brick", health: 80, armour: 30 },
      { id: "even", health: 80, armour: 20 },
    ])
    expect(standings.get("tank")).toEqual({
      health: { below: 75, above: 0 },
      armour: { below: 50, above: 0 },
    })
    expect(standings.get("even")).toEqual({
      health: { below: 25, above: 25 },
      armour: { below: 25, above: 50 },
    })
  })
})
