import type { Rarity, UpgradeId } from "@workspace/game-domain"

import {
  allocatePlanInventory,
  calculateGoalFarmingStages,
  calculateGoalResourceNeed,
  createCraftedInventoryPool,
} from "@/entities/goal-farming"
import type { EstimateResourceId, GoalNeed } from "@/entities/goal-farming"

import { createCraftedNeedTracker, goalUpgradeNeeds } from "./plan-item-needs"
import type { GoalUpgradeNeed } from "./use-plan-insights.domain"

/** One upgrade material a goal needs, as the goal's materials list shows it. */
export type GoalMaterial = {
  id: UpgradeId
  label: string
  rarity: Rarity
  crafted: boolean
  need: number
  /** Pieces of the stock that go to this goal; never more than `need`. */
  held: number
  missing: number
  /** Owned pieces that goals ranked ahead take, while this goal is still short; 0 otherwise. */
  takenAhead: number
}

type InventoryUpgrades = readonly { upgradeId: string; amount: number }[]

/** A goal's upgrade needs with their names (`nameOf`, in the player's language) and what the stock
 *  gives them. An id the catalog doesn't know is left out. */
export function toGoalMaterials(
  needs: readonly GoalUpgradeNeed[],
  upgradesById: ReadonlyMap<
    UpgradeId,
    { label: string; rarity: Rarity; crafted: boolean }
  >,
  inventoryUpgrades: InventoryUpgrades,
  nameOf: (id: UpgradeId, catalogLabel: string) => string
): GoalMaterial[] {
  const owned = new Map<string, number>()
  for (const { upgradeId, amount } of inventoryUpgrades)
    owned.set(upgradeId, (owned.get(upgradeId) ?? 0) + amount)
  return needs.flatMap(({ id, need, short }) => {
    const upgrade = upgradesById.get(id)
    if (!upgrade) return []
    const held = need - short
    return [
      {
        id,
        label: nameOf(id, upgrade.label),
        rarity: upgrade.rarity,
        crafted: upgrade.crafted,
        need,
        held,
        missing: short,
        takenAhead: short > 0 ? Math.max(0, (owned.get(id) ?? 0) - held) : 0,
      },
    ]
  })
}

/**
 * The upgrade needs of a goal outside the plan (a Paused one), worked out as the plan would if it were
 * the only goal: nothing is covered by another goal, and the whole stock counts toward it.
 */
export function standaloneUpgradeNeeds(
  params: Omit<
    Parameters<typeof calculateGoalResourceNeed>[0],
    "craftedInventory"
  >,
  inventoryUpgrades: InventoryUpgrades
): GoalUpgradeNeed[] {
  const { goalId } = params.detail
  const craftedInventory = createCraftedInventoryPool(
    inventoryUpgrades,
    params.upgradesById,
    { trackDemand: true }
  )
  const crafted = createCraftedNeedTracker(craftedInventory)
  crafted.begin()
  const needParams = { ...params, craftedInventory }
  const stages = calculateGoalFarmingStages(needParams)
  const needs =
    stages?.flatMap((stage) => stage.needs) ??
    calculateGoalResourceNeed(needParams)?.upgrades ??
    []
  crafted.end(goalId, true)

  const goal: GoalNeed = {
    goalId,
    priority: 1,
    needs,
    stages: stages ?? undefined,
  }
  const inventory = inventoryUpgrades.map((entry) => ({
    id: entry.upgradeId as EstimateResourceId,
    count: entry.amount,
  }))
  return goalUpgradeNeeds(
    goal,
    allocatePlanInventory([goal], inventory).get(goalId),
    crafted.byGoalId().get(goalId) ?? [],
    params.upgradesById
  )
}
