import { describe, expect, it } from "vitest"

import type { UpgradeId } from "@workspace/game-domain"

import type { GoalInventoryAllocation } from "../model/estimate.domain"
import { scarcestByGoal } from "./scarcest-resource"

const plating = "plating" as UpgradeId
const upgradesById = new Map([
  [plating, { id: plating, label: "Plating", rarity: "Epic" as const }],
])
const raid = (remainingBefore: number, energySpent = 60) => ({
  goalId: "g",
  resourceId: plating,
  energySpent,
  remainingBefore,
})
const allocation = (...stages: number[]) =>
  new Map<string, GoalInventoryAllocation>([
    [
      "g",
      {
        goalId: "g",
        stages: stages.map((count, index) => ({
          target: `${index}`,
          needs: [],
          remaining: [{ id: plating, count }],
        })),
      },
    ],
  ])

describe("scarcestByGoal", () => {
  it("counts what every stage of a goal lacks, not only the largest", () => {
    // Every step: 8, then 12, then 20, one after the other.
    const raids = [raid(8), raid(3), raid(12), raid(20)]
    const missing = (stages: number[]) =>
      scarcestByGoal(raids, upgradesById, allocation(...stages)).get("g")
        ?.missing
    expect(missing([8, 12, 20])).toBe(40)
    expect(missing([20])).toBe(20)
  })
})
