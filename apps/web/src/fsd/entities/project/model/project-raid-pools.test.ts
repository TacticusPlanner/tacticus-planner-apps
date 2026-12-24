import { describe, expect, it } from "vitest"

import { projectRaidPools } from "./project-raid-pools"

const project = (
  projectId: string,
  raidOrder?: "Account" | "ByPriority" | "Combined",
  status: "Active" | "Archived" = "Active"
) => ({ projectId, raidOrder, status })
const goal = (goalId: string, ...projectIds: string[]) => ({
  goalId,
  projectIds,
})

describe("projectRaidPools", () => {
  it("pools a combined project's goals and takes a by-priority project's goals out", () => {
    const pools = projectRaidPools(
      [goal("a", "event"), goal("b", "push"), goal("c", "plain"), goal("d")],
      [
        project("event", "Combined"),
        project("push", "ByPriority"),
        project("plain", "Account"),
      ]
    )

    expect([...pools]).toEqual([
      ["a", "event"],
      ["b", null],
    ])
  })

  it("lets the first project in the list with an order of its own decide", () => {
    const goals = [goal("a", "push", "plain", "event")]
    const plain = project("plain", "Account")
    const event = project("event", "Combined")
    const push = project("push", "ByPriority")

    expect(projectRaidPools(goals, [plain, event, push]).get("a")).toBe("event")
    expect(projectRaidPools(goals, [plain, push, event]).get("a")).toBeNull()
  })

  it("ignores archived projects and projects cached without an order", () => {
    const pools = projectRaidPools(
      [goal("a", "old"), goal("b", "cached")],
      [project("old", "Combined", "Archived"), project("cached")]
    )

    expect(pools.size).toBe(0)
  })
})
