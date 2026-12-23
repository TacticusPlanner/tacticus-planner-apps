import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { UnitId } from "@workspace/game-domain"

import { useGoalsById } from "@/entities/goal"
import { useLevelRules } from "@/entities/goal-farming"
import { usePlanningSettings } from "@/entities/planning-setting"
import { orEmpty, toByUnitId, usePlayerChunk } from "@/shared/local-data"
import { readyData } from "@/shared/lib"

import { toXpBooks } from "../shared/read-data"
import { useGoalCatalog } from "../shared/use-goal-catalog"
import { standaloneUpgradeNeeds, toGoalMaterials } from "./goal-materials"
import type { GoalMaterial } from "./goal-materials"
import { buildLevelPotentialProgress } from "./level-potential-progress"
import type { GoalUpgradeCoverage } from "./plan-upgrade-coverage"
import type { usePlanInsights } from "./use-plan-insights"

export type GoalMaterialsState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready"
      /** The goal is in the plan, so goals ranked ahead take their share of the stock first. */
      inPlan: boolean
      materials: GoalMaterial[]
      /** Goals ranked ahead already cover some or all of the goal's upgrades. */
      coverage: GoalUpgradeCoverage | undefined
      /** A Paused goal's level-up needs, which the plan has no figures for. */
      level?: { chargedXp: number; poolXpAvailable: number; gold: number }
    }

/**
 * Every upgrade material one goal needs, base and crafted, with what the stock already covers. An
 * Active goal reads the plan run (`plan`), so its figures agree with Insights; a Paused goal is worked
 * out on its own against the whole stock. `retry` starts again whatever failed: the plan or a read.
 */
export function useGoalMaterials(
  goalId: string,
  plan: Pick<ReturnType<typeof usePlanInsights>, "result" | "loading" | "retry">
): { state: GoalMaterialsState; retry: () => void } {
  const { t } = useTranslation("upgrades")
  const {
    upgradesById,
    upgradesReady,
    catalogReadError,
    retryCatalogReads,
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
  const xpBooksRead = usePlayerChunk("inventory", toXpBooks)
  const inventoryXpBooks = readyData(xpBooksRead)
  const levelRules = useLevelRules()
  const { xpBookRarity } = usePlanningSettings().settings
  const playerReads = [inventoryRead, charactersRead, mowsRead, xpBooksRead]
  const readFailed = playerReads.some((read) => read.status === "error")
  const playerCharacters = readyData(charactersRead)
  const playerMows = readyData(mowsRead)

  const planned = plan.result.plannedGoalIds.includes(goalId)
  const planNeeds = plan.result.upgradeNeedsByGoalId.get(goalId)
  const coverage = plan.result.upgradeCoverageByGoalId.get(goalId)
  const waitsForPlan = !planned && detail?.status === "Active"

  const retry = () => {
    plan.retry()
    if (catalogReadError) retryCatalogReads()
    for (const read of playerReads) if (read.status === "error") read.retry()
  }

  const state = useMemo((): GoalMaterialsState => {
    if (catalogReadError || readFailed || (waitsForPlan && !plan.loading))
      return { status: "error" }
    const nameOf = (id: string, catalogLabel: string) =>
      t(id, { defaultValue: catalogLabel })
    if (waitsForPlan || !detail || !upgradesReady || !inventoryUpgrades)
      return { status: "loading" }
    if (planned) {
      return {
        status: "ready",
        inPlan: true,
        coverage,
        materials: toGoalMaterials(
          planNeeds ?? [],
          upgradesById,
          inventoryUpgrades,
          nameOf
        ),
      }
    }
    if (
      !charactersById ||
      !mowsById ||
      !playerCharacters ||
      !playerMows ||
      xpBooksRead.status === "loading"
    )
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
    const levels = buildLevelPotentialProgress({
      orderedDetails: [detail],
      priorityByGoalId: new Map([[goalId, 1]]),
      playerCharacterById: playerCharacters,
      inventoryXpBooks,
      xpBookRarity,
      levelRules,
    })
    const chargedXp = levels.chargedXpByGoalId.get(goalId)
    return {
      status: "ready",
      inPlan: false,
      coverage: undefined,
      materials: toGoalMaterials(
        needs,
        upgradesById,
        inventoryUpgrades,
        nameOf
      ),
      level:
        chargedXp === undefined
          ? undefined
          : {
              chargedXp,
              poolXpAvailable: levels.poolXpAvailableByGoalId.get(goalId) ?? 0,
              gold: levels.goldByGoalId.get(goalId) ?? 0,
            },
    }
  }, [
    ascensionCostsById,
    catalogReadError,
    charactersById,
    coverage,
    detail,
    getCharacter,
    goalId,
    inventoryUpgrades,
    inventoryXpBooks,
    levelRules,
    mowsById,
    plan.loading,
    planNeeds,
    planned,
    playerCharacters,
    playerMows,
    readFailed,
    t,
    unlockShardCostsById,
    upgradesById,
    upgradesReady,
    waitsForPlan,
    xpBookRarity,
    xpBooksRead.status,
  ])
  return { state, retry }
}
