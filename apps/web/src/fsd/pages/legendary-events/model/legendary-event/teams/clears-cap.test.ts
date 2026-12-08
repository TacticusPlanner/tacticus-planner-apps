import { describe, expect, it } from "vitest"

import { cappedClears } from "./clears-cap"

describe("cappedClears (LE audit 4, N6)", () => {
  it("never lets a unit's Clears ~n pass the lane's roster potential", () => {
    // Alpha: the roster reaches battle 14; Khârn's own figure says 15.
    expect(cappedClears(15, 14)).toBe(14)
    expect(cappedClears(12, 14)).toBe(12)
  })

  it("keeps the figure without a potential", () => {
    expect(cappedClears(15, null)).toBe(15)
    expect(cappedClears(15, 0)).toBe(15)
    expect(cappedClears(null, 14)).toBeNull()
  })
})
