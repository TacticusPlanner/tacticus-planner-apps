import { describe, expect, it } from "vitest"

import { restoredOrder } from "./restored-order"

describe("restoredOrder", () => {
  it("puts goals back where they were, next to each other included", () => {
    expect(
      restoredOrder(["a", "d", "c", "b"], ["a", "b", "c", "d"], ["b", "c"])
    ).toEqual(["a", "b", "c", "d"])
    expect(restoredOrder(["b", "a"], ["a", "b"], ["a"])).toEqual(["a", "b"])
  })

  it("keeps moves, additions and removals made since", () => {
    // "c" moved first, "new" was added and "b" is gone; "d" goes back behind "c", the last goal still
    // there that was ahead of it.
    expect(
      restoredOrder(["c", "a", "new", "d"], ["a", "b", "c", "d"], ["d"])
    ).toEqual(["c", "d", "a", "new"])
  })
})
