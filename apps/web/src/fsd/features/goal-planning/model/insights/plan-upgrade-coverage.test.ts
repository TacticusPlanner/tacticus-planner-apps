import { describe, expect, it } from "vitest"
import type { MowStorageModel } from "@workspace/game-catalog"
import { upgradeIdSchema } from "@workspace/game-domain"

import type { GoalDetail } from "@/entities/goal"
import { createUnitCoverage } from "@/entities/goal-farming"

import { goalUpgradeCoverage } from "./plan-upgrade-coverage"

const [first, second] = ["first", "second"].map((id) =>
  upgradeIdSchema.parse(id)
) as [
  ReturnType<typeof upgradeIdSchema.parse>,
  ReturnType<typeof upgradeIdSchema.parse>,
]
const upgradesById = new Map(
  [first, second].map((id) => [
    id,
    {
      id,
      label: id,
      rarity: "Common" as const,
      crafted: false,
      recipe: [],
      farmLocations: [],
      stat: "Damage",
    },
  ])
)
const mow = {
  id: "mow",
  primaryAbility: { recipes: [[first], [second]] },
  secondaryAbility: { recipes: [] },
} as unknown as MowStorageModel

/** A Machine of War's primary ability from level 1 to `activeEnd`: one material a level. */
const params = (activeEnd: number) => ({
  detail: {
    goalId: "goal",
    entityType: "Mow",
    entityId: "mow",
    goalType: "Ability",
    config: {
      ability: { activeStart: 1, activeEnd, passiveStart: 1, passiveEnd: 1 },
      farmingStrategy: "TotalUpgrades",
    },
  } as unknown as GoalDetail,
  character: undefined,
  characterView: undefined,
  mow,
  playerCharacter: undefined,
  playerMow: undefined,
  inventoryShard: undefined,
  upgradesById,
  ascensionCostsById: new Map(),
  unlockShardCostsById: new Map(),
})

describe("goalUpgradeCoverage", () => {
  it("reads a Machine of War's Ability goal against the levels claimed ahead", () => {
    const coverage = createUnitCoverage()
    expect(goalUpgradeCoverage(params(3), coverage)).toBeUndefined()

    coverage.primary.add(1)
    expect(goalUpgradeCoverage(params(2), coverage)).toBe("full")
    expect(goalUpgradeCoverage(params(3), coverage)).toBe("partial")
  })

  it("leaves the claims as they were", () => {
    const coverage = createUnitCoverage()
    coverage.primary.add(1)

    goalUpgradeCoverage(params(3), coverage)

    expect(coverage.primary).toEqual(new Set([1]))
    expect(coverage.mowSlots.size).toBe(0)
  })
})
