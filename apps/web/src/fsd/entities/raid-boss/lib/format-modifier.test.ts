import { describe, expect, it } from "vitest"

import { humanizeToken } from "./format-modifier"

describe("humanizeToken", () => {
  it("splits camelCase and PascalCase", () => {
    expect(humanizeToken("bossStatDecrease")).toBe("boss Stat Decrease")
    expect(humanizeToken("MassiveScythingTalons")).toBe(
      "Massive Scything Talons"
    )
  })
})
