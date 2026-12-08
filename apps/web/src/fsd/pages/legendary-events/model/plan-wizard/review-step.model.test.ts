import { describe, expect, it } from "vitest"

import { stepAt } from "./plan-ceiling"
import type { StepTarget } from "./plan-ceiling"
import { teamNameSaysLane } from "./review-step.model"

describe("teamNameSaysLane", () => {
  it("matches the generated names only", () => {
    expect(teamNameSaysLane("Alpha · Flying · No Resilient", "Alpha")).toBe(
      true
    )
    expect(teamNameSaysLane("Alpha", "Alpha")).toBe(true)
    expect(teamNameSaysLane("Alphabet", "Alpha")).toBe(false)
    expect(teamNameSaysLane("Alpha strike", "Alpha")).toBe(false)
  })
})

describe("stepAt (LE audit 4, N2)", () => {
  const targets = [
    { step: "unlock", kind: "points", points: 3000 },
    { step: "fourStars", kind: "points", points: 12_000 },
    { step: "fiveStars", kind: "points", points: 16_400 },
    { step: "blueStar", kind: "unreachable" },
  ] as const satisfies readonly StepTarget[]

  it("names the highest step today's roster reaches beside the upgraded verdict", () => {
    expect(stepAt(targets, 16_356)).toBe("fourStars")
    expect(stepAt(targets, 16_468)).toBe("fiveStars")
    expect(stepAt(targets, 2000)).toBeNull()
  })
})
