import { useMemo } from "react"
import type { UnitId } from "@workspace/game-domain"

import { useGoalsById } from "@/entities/goal"
import { orEmpty, toByUnitId, usePlayerChunk } from "@/shared/local-data"
import { readyData } from "@/shared/lib"

import { useGoalCatalog } from "../shared/use-goal-catalog"
import { standaloneUpgradeNeeds, toGoalMaterials } from "./goal-materials"
import type { GoalMaterial } from "./goal-materials"
import type { usePlanInsights } from "./use-plan-insights"

export type GoalMaterialsState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready"
      /** The goal is in the plan, so goals ranked ahead take their share of the stock first. */
      inPlan: boolean
      materials: GoalMaterial[]
    }

/**
 * Every upgrade material one goal needs, base and crafted, with what the stock already covers. An
 * Active goal reads the plan run (`plan`), so its figures agree with Insights; a Paused goal is worked
 * out on its own against the whole stock.
 */
export function useGoalMaterials(
  goalId: string,
  plan: Pick<ReturnType<typeof usePlanInsights>, "result" | "loading">
): GoalMaterialsState {
  const {
    upgradesById,
    upgradesReady,
    catalogReadError,
    getCharacter,
    charactersById,
    mowsById,
    ascensionCostsById,
    unlockShardCostsById,
  } = useGoalCatalog()
  const detail = useGoalsById().goalsById.get(goalId)
  const inventoryRead = usePlayerChunk("inventory-upgrades", orEmpty)
  const inventoryUpgrades = readyData(inventoryRead)
  const charactersRead = usePlayerChunk("characters", toByUnitId)
  const mowsRead = usePlayerChunk("mows", toByUnitId)
  const playerCharacters = readyData(charactersRead)
  const playerMows = readyData(mowsRead)

  const planned = plan.result.plannedGoalIds.includes(goalId)
  const planNeeds = plan.result.upgradeNeedsByGoalId.get(goalId)
  const waitsForPlan = !planned && detail?.status === "Active"

  return useMemo((): GoalMaterialsState => {
    if (
      catalogReadError ||
      inventoryRead.status === "error" ||
      charactersRead.status === "error" ||
      mowsRead.status === "error" ||
      (waitsForPlan && !plan.loading)
    )
      return { status: "error" }
    if (waitsForPlan || !detail || !upgradesReady || !inventoryUpgrades)
      return { status: "loading" }
    if (planned) {
      return {
        status: "ready",
        inPlan: true,
        materials: toGoalMaterials(
          planNeeds ?? [],
          upgradesById,
          inventoryUpgrades
        ),
      }
    }
    if (!charactersById || !mowsById || !playerCharacters || !playerMows)
      return { status: "loading" }
    const unitId = detail.entityId as UnitId
    const needs = standaloneUpgradeNeeds(
      {
        detail,
        character: getCharacter(unitId),
        characterView: charactersById.get(unitId),
        mow: mowsById.get(unitId),
        playerCharacter: playerCharacters.get(unitId),
        playerMow: playerMows.get(unitId),
        inventoryShard: undefined,
        upgradesById,
        ascensionCostsById: ascensionCostsById ?? new Map(),
        unlockShardCostsById: unlockShardCostsById ?? new Map(),
      },
      inventoryUpgrades
    )
    return {
      status: "ready",
      inPlan: false,
      materials: toGoalMaterials(needs, upgradesById, inventoryUpgrades),
    }
  }, [
    ascensionCostsById,
    catalogReadError,
    charactersById,
    charactersRead.status,
    detail,
    getCharacter,
    inventoryRead.status,
    inventoryUpgrades,
    mowsById,
    mowsRead.status,
    plan.loading,
    planNeeds,
    planned,
    playerCharacters,
    playerMows,
    unlockShardCostsById,
    upgradesById,
    upgradesReady,
    waitsForPlan,
  ])
}
