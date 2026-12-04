import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import type { AcquisitionSource, GoalDetail } from "@/entities/goal"
import { onslaughtProgressQueries } from "@/entities/player-data-override"
import {
  toByUnitId,
  useCatalogDataset,
  usePlayerChunk,
} from "@/shared/local-data"
import type { estimateGoal } from "@/entities/goal-farming"
import {
  ascensionResourceNeed,
  effectiveStartProgression,
  isMythicProgression,
  toOnslaughtRunsPerDay,
  useUnitShopShardSupply,
} from "@/entities/goal-farming"
import { readyData } from "@/shared/lib"

import {
  acquisitionSourceSeed,
  acquisitionSourcesFromPlan,
} from "../goal-creation-form/acquisition-plan"
import {
  isOnslaughtProgressSaved,
  onslaughtShardsPerRun,
} from "../goal-creation-form/onslaught-yield"
import { useAcquisitionSourceSelection } from "../goal-creation-form/use-acquisition-source-selection"
import type { useGoalCatalog } from "../shared/use-goal-catalog"

type CharactersById = ReturnType<typeof useGoalCatalog>["charactersById"]
type MowsById = ReturnType<typeof useGoalCatalog>["mowsById"]
type UnlockShardCostsById = ReturnType<
  typeof useGoalCatalog
>["unlockShardCostsById"]
type AscensionCostsById = ReturnType<
  typeof useGoalCatalog
>["ascensionCostsById"]
type BattlesById = Parameters<typeof estimateGoal>[0]["battlesById"]

/**
 * Unlock/Ascension's acquisition-source picker wiring (Campaigns/Onslaught/Shops), seeded once from the
 * goal's saved config when the form mounts (the form mounts only after the goal and catalog loaded).
 * Returns the picker's live selection, the sources it would save (`null` for kinds without the picker)
 * and the baseline those are compared against.
 */
export function useGoalEditAcquisition({
  detail,
  charactersById,
  mowsById,
  unlockShardCostsById,
  ascensionCostsById,
  battlesById,
  dailyEnergy,
}: {
  detail: GoalDetail
  charactersById: CharactersById
  mowsById: MowsById
  unlockShardCostsById: UnlockShardCostsById
  ascensionCostsById?: AscensionCostsById
  battlesById: BattlesById
  dailyEnergy: number
}) {
  const isUnlock = detail.goalType === "Unlock"
  const isAscension = detail.goalType === "Ascension"
  const usesAcquisitionSources = isUnlock || isAscension
  const characterView =
    detail.entityType === "Character"
      ? charactersById?.get(detail.entityId)
      : undefined
  const regularShardLocations = useMemo(
    () => characterView?.shardLocations.filter((l) => !l.isMythic) ?? [],
    [characterView]
  )
  const mythicShardLocations = useMemo(
    () => characterView?.shardLocations.filter((l) => l.isMythic) ?? [],
    [characterView]
  )
  const { offers: shopOffers } = useUnitShopShardSupply(detail.entityId)
  // A goal predating the picker has no persisted `acquisitionSources`: that seeds as "untouched, use
  // the live default" (`null`), not as an explicit empty selection, or every campaign node renders
  // unchecked and the dialog reports a change the user never made.
  const persisted = detail.config.acquisitionSources ?? []
  const hasPersistedSources = persisted.length > 0
  const seed =
    usesAcquisitionSources && hasPersistedSources
      ? acquisitionSourceSeed(
          persisted,
          regularShardLocations,
          mythicShardLocations
        )
      : null
  const selection = useAcquisitionSourceSelection({
    entityType: detail.entityType,
    entityId: detail.entityId,
    charactersById,
    unlockShardCostsById,
    lockedShards: undefined,
    battlesById,
    dailyEnergy,
    shopOffers,
    seed,
  })

  const onslaught = useEditOnslaughtYield({
    detail,
    alliance:
      detail.entityType === "Mow"
        ? mowsById?.get(detail.entityId)?.alliance
        : characterView?.alliance,
    ascensionCostsById,
    enabled: isAscension,
  })

  const baselineSources: AcquisitionSource[] | null = usesAcquisitionSources
    ? hasPersistedSources
      ? persisted
      : acquisitionSourcesFromPlan(selection.defaultPlan, { isUnlock })
    : null
  const sources: AcquisitionSource[] | null = usesAcquisitionSources
    ? acquisitionSourcesFromPlan(selection.plan, { isUnlock })
    : null

  return {
    isAscension,
    usesAcquisitionSources,
    selection,
    shopOffers,
    baselineSources,
    sources,
    onslaught,
  }
}

/** The Onslaught group's yield note for the Edit goal dialog — the same per-run yield the create
 *  form shows (see `onslaughtShardsPerRun`), from the player's saved Onslaught position and the
 *  goal's effective start (the unit's roster progression, or the goal's saved start when that is
 *  later or the unit isn't in the synced roster), averaged over the rarities the goal's remaining
 *  shards are farmed at (apps#946). */
function useEditOnslaughtYield({
  detail,
  alliance,
  ascensionCostsById,
  enabled,
}: {
  detail: GoalDetail
  alliance: string | undefined
  ascensionCostsById?: AscensionCostsById
  enabled: boolean
}) {
  const isAuthenticated = useIsAuthenticated()
  const { data: onslaughtProgress } = useQuery({
    ...onslaughtProgressQueries.current(),
    enabled: isAuthenticated && enabled,
  })
  const rewardsRead = readyData(useCatalogDataset("onslaught-rewards"))
  const runsPerDay = readyData(
    useCatalogDataset("global-values", toOnslaughtRunsPerDay)
  )
  const playerCharactersById = readyData(
    usePlayerChunk("characters", toByUnitId)
  )
  const playerMowsById = readyData(usePlayerChunk("mows", toByUnitId))
  const rewards = enabled ? rewardsRead : undefined
  const playerUnit =
    enabled && isAuthenticated
      ? (detail.entityType === "Mow"
          ? playerMowsById
          : playerCharactersById
        )?.get(detail.entityId)
      : undefined

  const progression = detail.config.progression
  const currentProgression = progression
    ? effectiveStartProgression(progression.start, playerUnit?.progressionIndex)
    : playerUnit?.progressionIndex
  const need =
    progression && ascensionCostsById
      ? ascensionResourceNeed({
          start: progression.start,
          end: progression.end,
          entityId: detail.entityId,
          isMow: detail.entityType === "Mow",
          ownedShards: playerUnit?.shards ?? 0,
          ownedMythicShards: playerUnit?.mythicShards ?? 0,
          currentProgression: playerUnit?.progressionIndex,
          ascensionCostsById,
        })
      : undefined
  const shardsPerRun =
    enabled &&
    onslaughtProgress &&
    rewards !== undefined &&
    rewards.length > 0 &&
    currentProgression
      ? onslaughtShardsPerRun({
          progress: onslaughtProgress,
          rewards,
          alliance: alliance ?? "Imperial",
          currentProgression,
          shardsByRarity: need?.shardsByRarity,
        }).shardsPerRun
      : 0

  return {
    progressSaved: isOnslaughtProgressSaved(onslaughtProgress, alliance),
    shardsPerDay: shardsPerRun * (runsPerDay ?? 0),
    currentIsMythic: currentProgression
      ? isMythicProgression(currentProgression)
      : false,
  }
}
