import { describe, expect, it } from "vitest"

import { laneGap } from "./lane-gap"
import { planInputs } from "./plan.fixtures"

const { lanes, roster, config } = planInputs()
const alpha = lanes[0]!
const rosterOf = (units = roster) =>
  new Map(units.map((unit) => [unit.unitId as string, unit]))
const fitting = roster.filter((unit) =>
  alpha.lane.availableUnitIds.includes(unit.unitId)
)

describe("laneGap", () => {
  it("counts the units missing for a team of three", () => {
    expect(laneGap(alpha, rosterOf(fitting.slice(0, 1)), config)).toEqual({
      kind: "needUnits",
      count: 2,
    })
  })

  it("says when the strongest units lose the first battle", () => {
    const hard = { ...alpha, battlePowers: [9_000_000] }
    expect(laneGap(hard, rosterOf(), config)).toEqual({ kind: "tooWeak" })
  })

  it("says when teams win but add nothing", () => {
    expect(laneGap(alpha, rosterOf(), config)).toEqual({
      kind: "nothingToGain",
    })
  })

  it("says when the lane's battles have no known strength", () => {
    expect(laneGap(lanes[1]!, rosterOf(), config)).toEqual({
      kind: "notEstimated",
    })
  })
})
