import { describe, expect, it } from "vitest"

import { TODAY_PLAN_JUMP_STATE, wantsTodayPlanJump } from "./today-plan-jump"

describe("wantsTodayPlanJump", () => {
  it("is true for the jump state", () => {
    expect(wantsTodayPlanJump(TODAY_PLAN_JUMP_STATE)).toBe(true)
  })

  it.each([undefined, null, "jumpToTodayPlan", {}, { jumpToTodayPlan: "yes" }])(
    "is false for %j",
    (state) => {
      expect(wantsTodayPlanJump(state)).toBe(false)
    }
  )
})
