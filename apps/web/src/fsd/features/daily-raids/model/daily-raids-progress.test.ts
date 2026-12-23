import { describe, expect, it } from "vitest"
import { upgradeIdSchema } from "@workspace/game-domain"

import {
  projectResourceProgress,
  resourceMilestoneTargets,
  goalIdsByResource,
  projectCombinedProgress,
  resourceProgress,
  totalResourceProgress,
} from "./daily-raids-progress"
import type { DailyRaidsCalculationViewModel } from "./daily-raids.domain"

const up = upgradeIdSchema.parse

describe("totalResourceProgress", () => {
  const progress = new Map([
    ["g1:matA", { owned: 30, target: 100 }],
    ["g2:matA", { owned: 10, target: 40 }],
    ["g1:matB", { owned: 0, target: 5 }],
    // One unit, 80 shards to its last star: g3 lacks 30 for its steps, g4 another 30 for its own.
    ["g3:unitX", { owned: 20, target: 50 }],
    ["g4:unitX", { owned: 20, target: 50 }],
    ["g5:matDone", { owned: 0, target: 0 }],
  ])
  const inventory = [
    { id: up("matA"), count: 55 },
    { id: up("matC"), count: 9 },
  ]
  const totals = totalResourceProgress(progress, inventory, new Set(["unitX"]))

  it("sums an upgrade's targets over goals and reports the inventory it is held in", () => {
    expect(totals.get("matA")).toEqual({ owned: 55, target: 140 })
  })

  it("holds an upgrade the inventory lacks at 0, not at a goal's allocation", () => {
    expect(totals.get("matB")).toEqual({ owned: 0, target: 5 })
  })

  it("counts a unit's held shards once and adds what each of its goals still lacks", () => {
    expect(totals.get("unitX")).toEqual({ owned: 20, target: 80 })
  })

  it("leaves out resources with no target and inventory no goal wants", () => {
    expect(totals.has("matDone")).toBe(false)
    expect(totals.has("matC")).toBe(false)
  })

  it("does not cap what is held at the target", () => {
    const over = totalResourceProgress(
      new Map([["g1:matA", { owned: 10, target: 10 }]]),
      [{ id: up("matA"), count: 120 }],
      new Set()
    )
    expect(over.get("matA")).toEqual({ owned: 120, target: 10 })
  })
})

describe("projectCombinedProgress", () => {
  // Yazaghor (priority 1) needs 8 Hypermaterial Shifters and Ahriman 24 (three Diamond rank-ups);
  // the 8 held go to Yazaghor, and 6 raids a day drop 4.284.
  const shifter = up("upgArmE008")
  const goals = [
    { goalId: "ahriman", priority: 2, needs: [{ id: shifter, count: 24 }] },
    { goalId: "yazaghor", priority: 1, needs: [{ id: shifter, count: 8 }] },
  ]
  const project = (held: number) => {
    const inventory = [{ id: shifter, count: held }]
    const initial = resourceProgress(goals, inventory, new Map())
    const plan = [1, 2, 3].map(
      (dayNumber) =>
        ({
          day: dayNumber,
          entries: [
            { goalId: "ahriman", resourceId: shifter, itemsFarmed: 4.284 },
          ],
        }) as unknown as DailyRaidsCalculationViewModel["today"]
    )
    const byDay = projectCombinedProgress(
      plan,
      totalResourceProgress(initial, inventory, new Set()),
      goalIdsByResource(goals, initial),
      initial
    )
    return [1, 2, 3].map((dayNumber) => byDay.get(dayNumber)?.get(shifter))
  }

  it("starts at Raids' total and adds each earlier day's drops", () => {
    expect(project(8)).toEqual([
      { owned: 8, target: 32, goalIds: ["ahriman"] },
      { owned: 12, target: 32, goalIds: ["ahriman"] },
      { owned: 16, target: 32, goalIds: ["ahriman"] },
    ])
  })

  it("drops a goal once stock and drops cover it and every goal above it", () => {
    expect(project(2).map((progress) => progress?.goalIds)).toEqual([
      ["yazaghor", "ahriman"],
      ["yazaghor", "ahriman"],
      ["ahriman"],
    ])
  })
})

describe("goalIdsByResource", () => {
  it("lists every goal a total counts in priority order, covered ones too", () => {
    const goals = [
      { goalId: "low", priority: 2, needs: [{ id: up("matA"), count: 5 }] },
      {
        goalId: "high",
        priority: 1,
        needs: [],
        stages: [
          { target: "G1", needs: [{ id: up("matA"), count: 2 }] },
          { target: "D1", needs: [{ id: up("matA"), count: 3 }] },
        ],
      },
    ]
    const progress = resourceProgress(
      goals,
      [{ id: up("matA"), count: 5 }],
      new Map()
    )
    expect(goalIdsByResource(goals, progress).get("matA")).toEqual([
      "high",
      "low",
    ])
  })
})

describe("resourceMilestoneTargets", () => {
  it("lists a resource's cumulative target per milestone that needs it", () => {
    const milestones = resourceMilestoneTargets([
      {
        goalId: "g1",
        priority: 1,
        needs: [],
        stages: [
          {
            target: "G1",
            needs: [
              { id: up("wing"), count: 20 },
              { id: up("wing"), count: 8 },
              { id: up("only"), count: 3 },
            ],
          },
          { target: "G3", needs: [{ id: up("other"), count: 2 }] },
          { target: "D3", needs: [{ id: up("wing"), count: 36 }] },
        ],
      },
      { goalId: "g2", priority: 2, needs: [{ id: up("wing"), count: 9 }] },
    ])
    expect(milestones.get("g1:wing")).toEqual([28, 64])
    // A resource only one milestone needs, and a goal without stages, keep the final target.
    expect(milestones.has("g1:only")).toBe(false)
    expect(milestones.has("g2:wing")).toBe(false)
  })
})

const day = (
  dayNumber: number,
  itemsFarmed: number
): DailyRaidsCalculationViewModel["today"] =>
  ({
    day: dayNumber,
    entries: [{ goalId: "g1", resourceId: up("wing"), itemsFarmed }],
  }) as unknown as DailyRaidsCalculationViewModel["today"]

describe("projectResourceProgress", () => {
  it("counts toward the next milestone, then the following one once it is reached", () => {
    const byDay = projectResourceProgress(
      [day(1, 27), day(2, 10), day(3, 0)],
      new Map([["g1:wing", { owned: 1, target: 64 }]]),
      new Map([["g1:wing", [28, 64]]])
    )
    expect(byDay.get(1)?.get("g1:wing")).toEqual({ owned: 1, target: 28 })
    expect(byDay.get(2)?.get("g1:wing")).toEqual({ owned: 28, target: 64 })
    expect(byDay.get(3)?.get("g1:wing")).toEqual({ owned: 38, target: 64 })
  })

  it("keeps the final target without milestones", () => {
    const byDay = projectResourceProgress(
      [day(1, 0)],
      new Map([["g1:wing", { owned: 1, target: 64 }]])
    )
    expect(byDay.get(1)?.get("g1:wing")).toEqual({ owned: 1, target: 64 })
  })
})
