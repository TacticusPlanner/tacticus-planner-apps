import { describe, expect, it } from "vitest"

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
