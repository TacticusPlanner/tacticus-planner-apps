import { describe, expect, it } from "vitest"

import { suggestedObjectives, suggestionCount } from "./lane-suggestions"

const suggestion = (covered: number[]) => ({
  objectiveIndexes: covered,
  memberUnitIds: [],
  reserveUnitId: null,
  coveredObjectiveIndexes: covered,
  depth: 5,
  gainPoints: 10,
  tokensSaved: 0,
})

describe("lane suggestions", () => {
  it("collects the objectives the proposals cover, for the board's No team marks", () => {
    const state = {
      kind: "ready" as const,
      suggestions: [suggestion([0, 2]), suggestion([2, 3])],
    }
    expect([...suggestedObjectives(state)].toSorted((a, b) => a - b)).toEqual([
      0, 2, 3,
    ])
    expect(suggestionCount(state)).toBe(2)
  })

  it("marks nothing and counts nothing while the proposals aren't ready", () => {
    expect(suggestedObjectives({ kind: "loading" }).size).toBe(0)
    expect(suggestedObjectives({ kind: "needsEstimates" }).size).toBe(0)
    expect(suggestionCount({ kind: "needsEstimates" })).toBeNull()
  })
})
