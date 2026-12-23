import { describe, expect, it } from "vitest"

import { modifierSegments } from "./modifier-segments"

const at = (remainingHp: number) => ({
  activation: { kind: "known" as const, remainingHp, active: false },
})

describe("modifierSegments", () => {
  it("cuts the bar where each modifier activates, from full HP down", () => {
    expect(modifierSegments([at(600), at(200), at(0)], 800)).toEqual([
      { start: 75, end: 100 },
      { start: 25, end: 75 },
      { start: 0, end: 25 },
    ])
  })

  it("keeps a threshold above the one before it, or above full HP, inside the bar", () => {
    expect(modifierSegments([at(900), at(400), at(500)], 800)).toEqual([
      { start: 100, end: 100 },
      { start: 50, end: 100 },
      { start: 50, end: 50 },
    ])
  })

  it("draws no segments without modifiers, HP or a known threshold", () => {
    expect(modifierSegments([], 800)).toBeNull()
    expect(modifierSegments([at(100)], 0)).toBeNull()
    expect(
      modifierSegments([at(100), { activation: { kind: "unknown" } }], 800)
    ).toBeNull()
  })
})
