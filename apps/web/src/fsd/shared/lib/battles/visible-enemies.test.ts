import { describe, expect, it } from "vitest"

import { visibleEnemies } from "./visible-enemies"

describe("visibleEnemies", () => {
  it("shows every enemy type up to one over the limit", () => {
    expect(visibleEnemies(["a", "b", "c", "d"])).toEqual({
      shown: ["a", "b", "c", "d"],
      hidden: 0,
    })
  })

  it("shows the first 3 and counts the rest", () => {
    expect(visibleEnemies(["a", "b", "c", "d", "e", "f"])).toEqual({
      shown: ["a", "b", "c"],
      hidden: 3,
    })
  })
})
