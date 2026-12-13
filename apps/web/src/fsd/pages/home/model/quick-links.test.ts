import { describe, expect, it } from "vitest"

import { HOME_QUICK_LINK_GROUPS, quickLinkPosition } from "./quick-links"

describe("quick links", () => {
  it("lists three pages per Menu section in Menu order", () => {
    expect(HOME_QUICK_LINK_GROUPS.map((group) => group.id)).toEqual([
      "myGame",
      "plan",
      "guild",
      "library",
    ])
    for (const group of HOME_QUICK_LINK_GROUPS) {
      expect(group.links).toHaveLength(3)
    }
  })

  it("numbers tiles across groups", () => {
    expect(quickLinkPosition(0, 0)).toBe(0)
    expect(quickLinkPosition(1, 0)).toBe(3)
    expect(quickLinkPosition(3, 2)).toBe(11)
  })
})
