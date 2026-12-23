import { describe, expect, it } from "vitest"

import { goalDeleteAttainments } from "./goal-delete-attainment"

const settled = {
  byGoalId: new Map([
    ["done", { status: "reached", reached: true }],
    ["open", { status: "not-reached", reached: false }],
    ["unclear", { status: "unknown", reached: false }],
  ] as const),
  pending: false,
  unsyncedRosterGoalIds: new Set<string>(),
  unownedUnitGoalIds: new Set<string>(),
}

describe("goalDeleteAttainments", () => {
  it("reports each status, keeping unknown apart from not reached", () => {
    expect([...goalDeleteAttainments(settled)]).toEqual([
      ["done", "Reached"],
      ["open", "NotReached"],
      ["unclear", "Unknown"],
    ])
  })

  it("reports a goal for a unit the player doesn't own as not reached", () => {
    const state = { ...settled, unownedUnitGoalIds: new Set(["unclear"]) }

    expect(goalDeleteAttainments(state).get("unclear")).toBe("NotReached")
  })

  it("leaves out only the goals whose roster was never synced", () => {
    const state = { ...settled, unsyncedRosterGoalIds: new Set(["open"]) }

    expect([...goalDeleteAttainments(state).keys()]).toEqual([
      "done",
      "unclear",
    ])
  })

  it("reports nothing while attainment loads", () => {
    expect(goalDeleteAttainments({ ...settled, pending: true }).size).toBe(0)
  })
})
