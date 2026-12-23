import { describe, expect, it } from "vitest"

import { goalDeleteAttainments } from "./goal-delete-attainment"

const settled = {
  byGoalId: new Map([
    ["done", { status: "reached", reached: true }],
    ["open", { status: "not-reached", reached: false }],
    ["unclear", { status: "unknown", reached: false }],
  ] as const),
  pending: false,
  rosterSynced: true,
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

  it("reports a goal for a unit the player doesn't own as not reached, once synced", () => {
    const state = { ...settled, unownedUnitGoalIds: new Set(["unclear"]) }

    expect(goalDeleteAttainments(state).get("unclear")).toBe("NotReached")
    expect(goalDeleteAttainments({ ...state, rosterSynced: false }).size).toBe(
      0
    )
  })

  it("reports nothing while attainment loads or before the first roster sync", () => {
    expect(goalDeleteAttainments({ ...settled, pending: true }).size).toBe(0)
    expect(
      goalDeleteAttainments({ ...settled, rosterSynced: false }).size
    ).toBe(0)
  })
})
