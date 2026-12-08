import { describe, expect, it } from "vitest"

import { rankAbbreviation } from "./rank-abbreviation"

describe("rankAbbreviation", () => {
  it("writes ranks the way players do, Stone as St", () => {
    expect(rankAbbreviation("Diamond2")).toBe("D2")
    expect(rankAbbreviation("Stone1")).toBe("St1")
    expect(rankAbbreviation("Silver3")).toBe("S3")
    expect(rankAbbreviation("Adamantine1")).toBe("A1")
  })
})
