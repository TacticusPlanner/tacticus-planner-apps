import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import type { UnitId } from "@workspace/game-domain"

import {
  useEligibleCampaignBattles,
  onslaughtProgressQueries,
} from "@/entities/player-data-override"
import { toOnslaughtRunsPerDay } from "@/entities/goal-farming"
import type { FarmingCharacter } from "@/entities/goal-farming"
import {
  mapCampaignBattleStorageToDomain,
  mapCharacterStorageToDomain,
  mapUpgradeStorageToDomain,
} from "@/entities/rank-lookup"
import {
  usePlanningSettings,
  useRaidLocationRules,
  useStoredPlanRaidSettings,
  withLocationRules,
  withShardLocationRules,
} from "@/entities/planning-setting"
import { combineReadStates } from "@/shared/lib"
import { toById, useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { createFarmingDaysEstimator } from "./farming-days"
import type { FarmingDaysEstimator } from "./farming-days"

export type UpgradeFarmingDaysState =
  | { status: "loading" }
  | { status: "unavailable" }
  /** A local read failed; the wizard presents it like `unavailable`. */
  | { status: "error"; retry: () => void }
  | {
      status: "ready"
      estimate: FarmingDaysEstimator
    }

/**
 * The farming-days estimator (Legendary Event plan wizard, Quest prep list), built once its inputs
 * load: the static catalog (characters, upgrades, the account's eligible campaign nodes, ascension
 * and unlock costs, shops — trimmed from the goals page's `useGoalCatalog`), the synced roster,
 * inventory shards and upgrades, the planning settings' daily energy, and the Onslaught progress,
 * rewards and cadence that farm missing Mythic shards (a failed or signed-out Onslaught read leaves
 * those chains blocked rather than holding the estimator). `unavailable` when the catalog holds no
 * characters, upgrades or reached nodes to estimate against.
 */
export function useUpgradeFarmingDays(): UpgradeFarmingDaysState {
  const charactersRead = useCatalogDataset("characters", toById)
  const upgradesRead = useCatalogDataset("upgrades")
  const campaignBattlesRead = useCatalogDataset("campaign-battles")
  const campaignDefinitionsRead = useCatalogDataset("campaign-definitions")
  const ascensionCostsRead = useCatalogDataset("ascension-costs", toById)
  const unlockShardCostsRead = useCatalogDataset("unlock-shard-costs", toById)
  const shopsRead = useCatalogDataset("shops")
  const onslaughtRewardsRead = useCatalogDataset("onslaught-rewards")
  const onslaughtRunsPerDayRead = useCatalogDataset(
    "global-values",
    toOnslaughtRunsPerDay
  )
  const isAuthenticated = useIsAuthenticated()
  const onslaughtProgressQuery = useQuery({
    ...onslaughtProgressQueries.current(),
    enabled: isAuthenticated,
  })
  const onslaughtProgress = onslaughtProgressQuery.data
  const onslaughtRewards =
    onslaughtRewardsRead.status === "ready"
      ? onslaughtRewardsRead.data
      : undefined
  const onslaughtRunsPerDay =
    onslaughtRunsPerDayRead.status === "ready"
      ? onslaughtRunsPerDayRead.data
      : undefined
  // Optional inputs: wait for them while they load, then estimate with whatever arrived.
  const onslaughtLoading =
    (isAuthenticated && onslaughtProgressQuery.isPending) ||
    onslaughtRewardsRead.status === "loading" ||
    onslaughtRunsPerDayRead.status === "loading"
  const playerCharactersRead = usePlayerChunk("characters")
  const inventoryShardsRead = usePlayerChunk("inventory-shards")
  const inventoryUpgradesRead = usePlayerChunk("inventory-upgrades")
  const { settings, loading: settingsLoading } = usePlanningSettings()
  const campaignBattles =
    campaignBattlesRead.status === "ready"
      ? campaignBattlesRead.data
      : undefined
  const campaignDefinitions =
    campaignDefinitionsRead.status === "ready"
      ? campaignDefinitionsRead.data
      : undefined
  const locationRules = useRaidLocationRules(
    campaignBattles,
    campaignDefinitions
  )
  const { raid: raidSettings } = useStoredPlanRaidSettings()
  const { farmableBattles, availableBattles } = useEligibleCampaignBattles(
    campaignBattles,
    campaignDefinitions
  )

  const read = combineReadStates(
    charactersRead,
    upgradesRead,
    campaignBattlesRead,
    campaignDefinitionsRead,
    ascensionCostsRead,
    unlockShardCostsRead,
    shopsRead,
    playerCharactersRead,
    inventoryShardsRead,
    inventoryUpgradesRead
  )
  // The tuple is new every render, so the memo below keys on each read's own data instead.
  const data = read.status === "ready" ? read.data : undefined
  const [
    catalogCharactersById,
    upgrades,
    ,
    ,
    ascensionCostsById,
    unlockShardCostsById,
    shops,
    playerCharacters,
    inventoryShards,
    inventoryUpgrades,
  ] = data ?? []
  const charactersById = useMemo(
    () =>
      catalogCharactersById &&
      withShardLocationRules(catalogCharactersById, locationRules),
    [catalogCharactersById, locationRules]
  )
  const loading =
    read.status === "loading" || settingsLoading || onslaughtLoading

  // Memoized whole, so `ready` hands out one estimator (and its cache) until an input changes.
  const state = useMemo((): UpgradeFarmingDaysState => {
    if (
      loading ||
      !charactersById ||
      !upgrades ||
      !ascensionCostsById ||
      !unlockShardCostsById ||
      !shops
    ) {
      return { status: "loading" }
    }
    if (
      charactersById.size === 0 ||
      upgrades.length === 0 ||
      availableBattles.length === 0
    ) {
      return { status: "unavailable" }
    }
    const characterCache = new Map<string, FarmingCharacter | undefined>()
    const getCharacter = (unitId: UnitId) => {
      if (!characterCache.has(unitId)) {
        const record = charactersById.get(unitId)
        characterCache.set(
          unitId,
          record ? mapCharacterStorageToDomain(record) : undefined
        )
      }
      return characterCache.get(unitId)
    }
    const farmable = new Set(farmableBattles.map((battle) => battle.id))
    const estimate = createFarmingDaysEstimator({
      charactersById,
      getCharacter,
      upgradesById: withLocationRules(
        new Map(
          upgrades.map((upgrade) => [
            upgrade.id,
            mapUpgradeStorageToDomain(upgrade),
          ])
        ),
        locationRules
      ),
      battlesById: new Map(
        farmableBattles.map((battle) => [
          battle.id,
          mapCampaignBattleStorageToDomain(battle),
        ])
      ),
      leftOutBattlesById: new Map(
        availableBattles
          .filter((battle) => !farmable.has(battle.id))
          .map((battle) => [
            battle.id,
            mapCampaignBattleStorageToDomain(battle),
          ])
      ),
      ascensionCostsById,
      unlockShardCostsById,
      shops,
      playerCharacterById: new Map(
        (playerCharacters ?? []).map((unit) => [unit.unitId, unit])
      ),
      inventoryShardById: new Map(
        (inventoryShards ?? []).map((shard) => [shard.unitId, shard])
      ),
      inventoryUpgrades: inventoryUpgrades ?? [],
      dailyEnergy: settings.dailyEnergy,
      fewerRaids: raidSettings.fewerRaids,
      onslaughtProgress,
      onslaughtRewards,
      onslaughtRunsPerDay,
    })
    return { status: "ready", estimate }
  }, [
    loading,
    charactersById,
    upgrades,
    farmableBattles,
    availableBattles,
    ascensionCostsById,
    unlockShardCostsById,
    shops,
    playerCharacters,
    inventoryShards,
    inventoryUpgrades,
    settings.dailyEnergy,
    locationRules,
    raidSettings,
    onslaughtProgress,
    onslaughtRewards,
    onslaughtRunsPerDay,
  ])
  return read.status === "error"
    ? { status: "error", retry: read.retry }
    : state
}
