import { describe, expect, it } from "vitest"
import type { CharacterStorageModel } from "@workspace/game-catalog"
import {
  Rank,
  rankIndex,
  unitIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"

import type { GoalDetail } from "@/entities/goal"
import type { UpgradeWithFarmLocations } from "@/entities/rank-lookup"

import { standaloneUpgradeNeeds, toGoalMaterials } from "./goal-materials"

const baseId = upgradeIdSchema.parse("base")
const craftedId = upgradeIdSchema.parse("crafted")

const base: UpgradeWithFarmLocations = {
  id: baseId,
  label: "Base",
  rarity: "Common",
  stat: "health",
  crafted: false,
  recipe: [],
  farmLocations: [],
}
const nameOf = (_id: string, label: string) => `t:${label}`
const upgradesById = new Map([
  [baseId, base],
  [
    craftedId,
    {
      ...base,
      id: craftedId,
      label: "Crafted",
      rarity: "Rare" as const,
      crafted: true,
      recipe: [{ material: baseId, count: 4 }],
    },
  ],
])

describe("toGoalMaterials", () => {
  it("shows the goal's share of the stock and what goals ranked ahead take", () => {
    const [material] = toGoalMaterials(
      [{ id: baseId, need: 10, short: 7 }],
      upgradesById,
      [{ upgradeId: baseId, amount: 8 }],
      nameOf
    )

    expect(material).toEqual({
      id: baseId,
      label: "t:Base",
      rarity: "Common",
      crafted: false,
      need: 10,
      held: 3,
      missing: 7,
      takenAhead: 5,
    })
  })

  it("mentions no stock taken ahead when the goal is covered", () => {
    const [material] = toGoalMaterials(
      [{ id: baseId, need: 2, short: 0 }],
      upgradesById,
      [{ upgradeId: baseId, amount: 50 }],
      nameOf
    )

    expect(material).toMatchObject({ held: 2, missing: 0, takenAhead: 0 })
  })

  it("leaves out an upgrade the catalog doesn't know", () => {
    expect(
      toGoalMaterials(
        [{ id: upgradeIdSchema.parse("gone"), need: 1, short: 1 }],
        upgradesById,
        [],
        nameOf
      )
    ).toEqual([])
  })
})

describe("standaloneUpgradeNeeds", () => {
  const entityId = unitIdSchema.parse("hero1")
  const detail = {
    goalId: "paused",
    entityType: "Character",
    entityId,
    goalType: "Rank",
    status: "Paused",
    config: {
      rank: {
        start: rankIndex(Rank.Stone1),
        startPointFive: false,
        startAppliedUpgrades: 0,
        end: rankIndex(Rank.Stone2),
        endPointFive: false,
        endAppliedUpgrades: 0,
      },
      farmingStrategy: "TotalUpgrades",
    },
    dependsOn: [],
  } as unknown as GoalDetail

  it("counts the whole stock toward the goal, crafted items before their base materials", () => {
    const needs = standaloneUpgradeNeeds(
      {
        detail,
        character: {
          id: entityId,
          name: "Hero One",
          rankUpUpgrades: [
            { rank: Rank.Stone1, upgradeIds: [craftedId, craftedId, baseId] },
          ],
        },
        characterView: {
          id: "hero1",
          initialRarity: "Common",
          shardLocations: [],
        } as unknown as CharacterStorageModel,
        mow: undefined,
        playerCharacter: undefined,
        playerMow: undefined,
        inventoryShard: undefined,
        upgradesById,
        ascensionCostsById: new Map(),
        unlockShardCostsById: new Map(),
      },
      [
        { upgradeId: craftedId, amount: 1 },
        { upgradeId: baseId, amount: 2 },
      ]
    )

    // One crafted item is owned, so one is left to craft (4 base) beside the slot's own base material.
    expect(needs).toEqual([
      { id: baseId, need: 5, short: 3 },
      { id: craftedId, need: 2, short: 1 },
    ])
  })
})
