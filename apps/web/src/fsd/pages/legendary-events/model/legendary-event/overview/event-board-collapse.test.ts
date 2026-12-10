import { describe, expect, it } from "vitest"

import { hiddenUnitCount } from "./event-board-collapse"

describe("hiddenUnitCount", () => {
  it("counts the units past the best seven", () => {
    expect(hiddenUnitCount(12, false, 7)).toBe(5)
    expect(hiddenUnitCount(4, false, 7)).toBe(0)
  })

  it("hides nothing once every unit shows", () => {
    expect(hiddenUnitCount(12, true, 7)).toBe(0)
  })
})
