import { describe, expect, it } from "vitest"

import { fitCount } from "./use-fit-count"

const fit = (width: number, total: number) =>
  fitCount({ width, total, itemWidth: 40, gap: 4, moreWidth: 24 })

describe("fitCount", () => {
  it("shows every item that fits, with no count", () => {
    expect(fit(172, 4)).toBe(4)
    expect(fit(500, 9)).toBe(9)
  })

  it("leaves room for '+N' when not all fit", () => {
    // 3 faces (128) + gap + "+N" (24) = 156.
    expect(fit(160, 9)).toBe(3)
    expect(fit(150, 9)).toBe(2)
  })

  it("always shows one, and nothing for an empty row", () => {
    expect(fit(10, 5)).toBe(1)
    expect(fit(100, 0)).toBe(0)
  })
})
