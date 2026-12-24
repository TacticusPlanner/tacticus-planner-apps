import type { Rarity, UpgradeId } from "@workspace/game-domain"

import {
  allocatePlanInventory,
  calculateGoalFarmingStages,
  calculateGoalResourceNeed,
  createCraftedInventoryPool,
  createUnitCoverage,
} from "@/entities/goal-farming"
import type {
  EstimateResourceId,
  GoalNeed,
  UnitCoverage,
} from "@/entities/goal-farming"

import { createCraftedNeedTracker, goalUpgradeNeeds } from "./plan-item-needs"
import { goalUpgradeCoverage } from "./plan-upgrade-coverage"
import type { GoalUpgradeCoverage } from "./plan-upgrade-coverage"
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

/** What working out one goal's upgrades takes, before any stock or other goal's claims. */
export type GoalNeedParams = Omit<
  Parameters<typeof calculateGoalResourceNeed>[0],
  | "ascensionCoverage"
  | "coveredAbilityTransitions"
  | "coveredRankSlots"
  | "craftedInventory"
>

/**
 * One goal's upgrade needs once the goals ranked `ahead` of it (in priority order) took their share of
 * the stock, and how much of its upgrades those of the same unit already cover: the figures the plan
 * gives the goal in that position (`computePlanInsights`' `upgradeNeedsByGoalId`), for a goal whose
 * target or position isn't saved yet.
 */
export function upgradeNeedsBehind(
  ahead: readonly GoalNeedParams[],
  goal: GoalNeedParams,
  inventoryUpgrades: InventoryUpgrades
): { needs: GoalUpgradeNeed[]; coverage: GoalUpgradeCoverage | undefined } {
  const { goalId } = goal.detail
  const craftedInventory = createCraftedInventoryPool(
    inventoryUpgrades,
    goal.upgradesById,
    { trackDemand: true }
  )
  const crafted = createCraftedNeedTracker(craftedInventory)
  const claimsByUnit = new Map<string, UnitCoverage>()
  const claimsOf = (unitId: string) => {
    const claims = claimsByUnit.get(unitId) ?? createUnitCoverage()
    claimsByUnit.set(unitId, claims)
    return claims
  }
  // Called in priority order: each goal claims its share of the crafted stock and of its unit's slots.
  const workOut = (params: GoalNeedParams, index: number): GoalNeed => {
    const claims = claimsOf(params.detail.entityId)
    const needParams = {
      ...params,
      coveredAbilityTransitions: claims,
      coveredRankSlots: claims.rankSlots,
      ascensionCoverage: claims,
      craftedInventory,
    }
    crafted.begin()
    const stages = calculateGoalFarmingStages(needParams)
    const needs =
      stages?.flatMap((stage) => stage.needs) ??
      calculateGoalResourceNeed(needParams)?.upgrades ??
      []
    crafted.end(params.detail.goalId, true)
    return {
      goalId: params.detail.goalId,
      priority: index,
      needs,
      stages: stages ?? undefined,
    }
  }
  const goalsAhead = ahead.map(workOut)
  // Read before the goal claims its own share.
  const coverage = goalUpgradeCoverage(goal, claimsOf(goal.detail.entityId))
  const own = workOut(goal, ahead.length)

  const inventory = inventoryUpgrades.map((entry) => ({
    id: entry.upgradeId as EstimateResourceId,
    count: entry.amount,
  }))
  return {
    needs: goalUpgradeNeeds(
      own,
      allocatePlanInventory([...goalsAhead, own], inventory).get(goalId),
      crafted.byGoalId().get(goalId) ?? [],
      goal.upgradesById
    ),
    coverage,
  }
}

/**
 * The upgrade needs of a goal outside the plan (a Paused one), worked out as the plan would if it were
 * the only goal: nothing is covered by another goal, and the whole stock counts toward it.
 */
export const standaloneUpgradeNeeds = (
  params: GoalNeedParams,
  inventoryUpgrades: InventoryUpgrades
): GoalUpgradeNeed[] => upgradeNeedsBehind([], params, inventoryUpgrades).needs
