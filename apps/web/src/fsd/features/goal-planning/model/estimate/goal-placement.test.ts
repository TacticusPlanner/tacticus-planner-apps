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
  const { first, after } = goalPlacements(active, UNITS, null)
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

  it("puts the plan's goals in the project they go into, and no other goal", () => {
    const placed = goalPlacements(
      active.map((entry) => ({ ...entry, projectIds: ["own"] })),
      UNITS,
      "event"
    ).after
    expect(
      placed.map(({ goal: entry }) => [entry.goalId, entry.projectIds])
    ).toEqual([
      ["a", ["own", "event"]],
      ["b", ["own"]],
      ["c", ["own", "event"]],
      ["preview:calgar:0", ["event"]],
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
  const estimate = {
    days: 3,
    date: "2027-01-10",
    energyTotal: 90,
    raidsTotal: 15,
  }
  const nothing = {
    estimates: new Map(),
    planNetByGoalId: new Map(),
    rankSlotsByGoalId: new Map(),
    scarcestByGoalId: new Map(),
  }
  const goals = (...goalIds: string[]) =>
    goalIds.map((goalId) => ({
      goal: { goalId, entityId: "abaddon", goalType: "Rank" } as GoalDetail,
    }))

  it("tells a goal that only lacks orbs from a finished one, and keeps estimates", () => {
    const outcomes = placedOutcomes(goals("farms", "orbs", "done"), {
      ...nothing,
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

  it("has no date for shards no source supplies, though the engine says nothing", () => {
    const outcomes = placedOutcomes(goals("mythic", "regular"), {
      ...nothing,
      planNetByGoalId: new Map([
        ["mythic", { mythicShards: 20, orbsByType: { Mythic: 5 } }],
        ["regular", { shards: 40 }],
      ]),
    })
    expect([...outcomes]).toEqual([
      ["mythic", { status: "NoSource" }],
      ["regular", { status: "NoSource" }],
    ])
  })

  describe("a goal an earlier goal of the unit already farms for", () => {
    const estimates = new Map([["far", estimate]])
    const [far, near] = goals("far", "near")
    const covered = {
      ...nothing,
      estimates,
      rankSlotsByGoalId: new Map([["near", { allocated: 0, standalone: 6 }]]),
    }

    it("is done with that goal, at no energy of its own", () => {
      expect(placedOutcomes([far!, near!], covered).get("near")).toEqual({
        status: "Estimated",
        days: 3,
        date: "2027-01-10",
        energyTotal: 0,
        raidsTotal: 0,
      })
    })

    it("has no date when that goal has none", () => {
      const blocked = {
        status: "Blocked" as const,
        reason: "NoFarmLocation" as const,
        resourceIds: [],
      }
      expect(
        placedOutcomes([far!, near!], {
          ...covered,
          estimates: new Map([["far", blocked]]),
        }).get("near")
      ).toEqual(blocked)
    })

    it("covers an ascension the same way", () => {
      const ascension = ({ goal }: { goal: GoalDetail }) => ({
        goal: { ...goal, goalType: "Ascension" as const },
      })
      expect(
        placedOutcomes([ascension(far!), ascension(near!)], {
          ...nothing,
          estimates,
        }).get("near")
      ).toMatchObject({ date: "2027-01-10" })
    })

    it("is not so for stock that covers the goal, nor for another unit", () => {
      expect(
        placedOutcomes([far!, near!], {
          ...covered,
          rankSlotsByGoalId: new Map([
            ["near", { allocated: 6, standalone: 6 }],
          ]),
        }).has("near")
      ).toBe(false)
      expect(
        placedOutcomes(
          [{ goal: { ...far!.goal, entityId: "other" } }, near!],
          covered
        ).has("near")
      ).toBe(false)
    })
  })
})
