import { describe, expect, it } from "vitest"

import type { GoalDetail } from "@/entities/goal"

import { goalPlacements, placedGoalIds, placedOutcomes } from "./goal-placement"
import type { PlacedUnitGoals } from "./goal-placement"

const goal = (goalId: string, globalPriority: number) =>
  ({ goalId, globalPriority, status: "Active" }) as GoalDetail

const UNITS: PlacedUnitGoals[] = [
  {
    entityType: "Character",
    entityId: "calgar",
    existingGoalIds: ["c"],
    newGoals: [
      {
        goalType: "Rank",
        config: { rank: { start: null, end: "Gold1", includeRow1: false } },
      } as never,
    ],
  },
  {
    entityType: "Character",
    entityId: "dante",
    existingGoalIds: ["a", "gone"],
    newGoals: [],
  },
]

describe("goalPlacements", () => {
  const active = [goal("a", 1), goal("b", 2), goal("c", 5)]
  const { first, after } = goalPlacements(active, UNITS)
  const order = (entries: typeof first) =>
    entries.map(({ goal: entry }) => [entry.goalId, entry.globalPriority])

  it("puts the plan's goals on top in the plan's own order", () => {
    expect(order(first)).toEqual([
      ["c", 1],
      ["preview:calgar:0", 2],
      ["a", 3],
      ["b", 4],
    ])
  })

  it("leaves every goal where it is and adds the new ones at the end", () => {
    expect(order(after)).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
      ["preview:calgar:0", 4],
    ])
  })

  it("names the plan's goals as the placements do", () => {
    expect(placedGoalIds(UNITS)).toEqual(["c", "preview:calgar:0", "a", "gone"])
  })

  it("counts the new goals as active", () => {
    expect(after.at(-1)?.goal.status).toBe("Active")
  })
})

describe("placedOutcomes", () => {
  it("tells a goal that only lacks orbs from a finished one, and keeps estimates", () => {
    const estimate = {
      days: 3,
      date: "2027-01-10",
      energyTotal: 0,
      raidsTotal: 0,
    }
    const outcomes = placedOutcomes({
      estimates: new Map([["farms", estimate]]),
      planNetByGoalId: new Map([
        ["farms", { orbsByType: { Epic: 4 } }],
        ["orbs", { orbsByType: { Legendary: 10 } }],
        ["done", { orbsByType: { Legendary: 0 } }],
      ]),
      scarcestByGoalId: new Map([["farms", { kind: "shards", missing: 12 }]]),
    })
    expect([...outcomes]).toEqual([
      ["farms", { ...estimate, scarcest: { kind: "shards", missing: 12 } }],
      ["orbs", { status: "NeedsOrbs" }],
    ])
  })
})
