import { describe, expect, it } from "vitest"

import { criticalGoals, goalHref } from "./insights-view"

describe("insights view helpers", () => {
  it("names at most three goals as setting the date", () => {
    expect(criticalGoals(["a", "b", "c", "d"])).toEqual(["a", "b", "c"])
  })

  it("links a goal to its edit dialog on the Goals list", () => {
    expect(goalHref("goal 1")).toBe("/plan/goals?goal=goal%201")
  })
})
