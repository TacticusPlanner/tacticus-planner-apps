import { describe, expect, it } from "vitest"

import {
  allocateOrbInventory,
  createOrbGoalNeed,
  standaloneOrbs,
} from "./orb-potential-allocation"

describe("orb potential allocation", () => {
  it("lets the higher-priority goal claim shared alliance orbs first", () => {
    const later = createOrbGoalNeed({
      goalId: "later",
      priority: 2,
      alliance: "Xenos",
      orbsByType: { Rare: 10 },
    })!
    const first = createOrbGoalNeed({
      goalId: "first",
      priority: 1,
      alliance: "Xenos",
      orbsByType: { Rare: 10 },
    })!

    const allocations = allocateOrbInventory([later, first], {
      imperial: [],
      xenos: [{ rarity: "Rare", amount: 10 }],
      chaos: [],
    })

    expect(allocations.get("first")?.stages[0]?.remaining).toEqual([])
    expect(allocations.get("later")?.stages[0]?.remaining).toEqual([
      { id: "orb:xenos:Rare", count: 10 },
    ])
  })
  it("sets a goal outside the plan against its alliance's full stock", () => {
    const inventory = {
      imperial: [{ rarity: "Mythic" as const, amount: 99 }],
      xenos: [{ rarity: "Mythic" as const, amount: 20 }],
      chaos: [],
    }
    expect(
      standaloneOrbs({ Legendary: 5, Mythic: 25 }, inventory, "Xenos")
    ).toEqual({
      orbsByType: { Legendary: 5, Mythic: 5 },
      orbPool: {
        neededByRarity: { Legendary: 5, Mythic: 25 },
        availableByRarity: { Legendary: 0, Mythic: 20 },
      },
    })
    expect(standaloneOrbs({ Mythic: 25 }, inventory, undefined)).toBeNull()
  })
})
