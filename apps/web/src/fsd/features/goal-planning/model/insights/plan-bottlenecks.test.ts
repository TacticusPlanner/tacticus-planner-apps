import { describe, expect, it } from "vitest"

import type {
  EstimateOutcome,
  EstimateResourceId,
  GoalInventoryAllocation,
  GoalNeed,
} from "@/entities/goal-farming"

import { netGoalNeeds, ownedShortfall } from "./plan-bottlenecks"

const vbm = "upg-vbm" as EstimateResourceId

// Belata's report (#846): 390 Venerable Battle Mark needed, 54 owned, and a long plan whose daily
// mythic shop offer is projected to supply 331 of the rest.
const goal: GoalNeed = {
  goalId: "goal-1",
  priority: 1,
  needs: [{ id: vbm, count: 390 }],
}
const allocation: GoalInventoryAllocation = {
  goalId: "goal-1",
  stages: [
    {
      target: "total",
      needs: [{ id: vbm, count: 390 }],
      remaining: [{ id: vbm, count: 336 }],
    },
  ],
}
const estimate = {
  days: 127,
  date: "2027-04-03",
  flatSupplyTotal: new Map([[vbm, 331]]),
} as unknown as EstimateOutcome

describe("ownedShortfall", () => {
  it("is the need beyond owned stock, before any projected shop supply", () => {
    expect(ownedShortfall(goal, allocation).get(vbm)).toBe(336)
  })

  it("is the whole need when the goal has no allocation yet", () => {
    expect(ownedShortfall(goal, undefined).get(vbm)).toBe(390)
  })
})

describe("netGoalNeeds", () => {
  const supplying = (supplied: number) =>
    ({
      ...estimate,
      flatSupplyTotal: new Map([[vbm, supplied]]),
    }) as unknown as EstimateOutcome

  it("also takes off the shop supply the plan projects, for what campaigns still farm", () => {
    expect(netGoalNeeds(goal, allocation, estimate).get(vbm)).toBe(5)
  })

  it("keeps the owned shortfall when the goal has no estimate or a blocked one", () => {
    const blocked = { status: "Blocked" } as unknown as EstimateOutcome
    expect(netGoalNeeds(goal, allocation, undefined).get(vbm)).toBe(336)
    expect(netGoalNeeds(goal, allocation, blocked).get(vbm)).toBe(336)
  })

  it.each([336, 400])(
    "drops a resource the supply fully covers (%i supplied)",
    (supplied) => {
      expect(netGoalNeeds(goal, allocation, supplying(supplied)).has(vbm)).toBe(
        false
      )
    }
  )
})
