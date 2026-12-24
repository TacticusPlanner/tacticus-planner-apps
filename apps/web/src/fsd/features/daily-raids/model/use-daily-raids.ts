import { useDeferredValue, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import { unitIdSchema } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"

import { activeProjectMembers } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"
import { dailyGoalTargetLabel } from "./goal-target-label"
import {
  onslaughtProgressQueries,
  useEligibleCampaignBattles,
} from "@/entities/player-data-override"
import {
  usePlanningSettings,
  useRaidLocationRules,
  useStoredPlanRaidSettings,
  withLocationRules,
  withShardLocationRules,
} from "@/entities/planning-setting"
import {
  mapCampaignBattleStorageToDomain,
  mapCharacterStorageToDomain,
  useUpgradesById,
} from "@/entities/rank-lookup"
import {
  hreShardReasons as toHreShardReasons,
  toOnslaughtRunsPerDay,
} from "@/entities/goal-farming"
import { useHreShardSources } from "@/entities/hre-mission"
import { projectRaidPools, useProjects } from "@/entities/project"
import { readyData, useCampaignDisplay } from "@/shared/lib"
import {
  toById,
  toByUnitId,
  useCatalogDataset,
  usePlayerChunk,
} from "@/shared/local-data"

import { buildResourceByBattle } from "./daily-raid-battle-resources"
import type { EventFarmOrder } from "./home-screen-event-farm"
import type { HseRaidRule } from "./home-screen-event-rules"
import { useBattleMaps } from "./use-battle-maps"
import { calculateDailyRaids } from "./daily-raids-calc"
import {
  buildAttemptsLeftByBattle,
  buildBattleAttemptIndex,
  buildTodaysAttempts,
  calculateRealEnergyUsedToday,
} from "./daily-raids-energy"
import { buildRaidsFilterBattles } from "./raids-filters/campaign-type"
import { useRaidsFilters } from "./raids-filters/use-raids-filters"
import { useScopedGoalPlan } from "./use-scoped-goal-plan"
import { buildLocationsByBattleId } from "./daily-raid-locations"
import { buildCheaperThanElite } from "./cheaper-than-elite"
import { buildResourceSources } from "./plan-cell-alternatives"
import type {
  DailyRaidResourceLabels,
  DailyRaidsCalculationViewModel,
  DailyRaidsViewModel,
} from "./daily-raids.domain"
import type { MissionRaidPlan, MissionRaidsRequest } from "./mission-raids"
import { missionTodayNodes } from "./mission-today-nodes"
import { planHookMissionRaids } from "./plan-hook-mission-raids"
import type { TodayQuickFilterOptions } from "./today-quick-filters/today-quick-filters"

/**
 * Today, Bonus Raids and Raids Plan: one run over every Active goal in global order
 * (`useGlobalGoalPlan`), sharing inventory, energy and attempt caps once. `projectId` optionally
 * narrows the run to that project's goals (still in global order); without it the run covers the
 * whole account.
 *
 * `options.homeScreenEventRule` (the Dailies > HSE tab, and the HRE tab while an HSE runs)
 * additionally returns `eventFarm`: the schedule-wide, energy-capped list of point-earning locations
 * that feed the goals (see `planEventFarm`), unless `options.eventFarm` is false, and with
 * `missionRaids` ranks the HRE suggestions by its points among equal energy costs. It changes
 * nothing else in the result; Today, Bonus Raids, Home and the Plan never pass it.
 *
 * `options.missionRaids` (the Dailies > HRE tab only) additionally returns `missionRaids`: where to
 * raid to finish the current HRE mission's campaign objective with the least energy, after Today's
 * remaining plan (see `planMissionRaids`). It is returned with or without goals.
 */
export function useDailyRaids(
  projectId?: string,
  options?: {
    homeScreenEventRule?: HseRaidRule
    eventFarm?: boolean
    /** The HSE farm list's order (`planEventFarm`); points per energy by default. */
    eventFarmOrder?: EventFarmOrder
    missionRaids?: MissionRaidsRequest
    /** The raid settings with this visit's chips (`useTodayQuickFilters`); the account's by default. */
    quickFilters?: TodayQuickFilterOptions
  }
): DailyRaidsViewModel {
  const homeScreenEventRule = options?.homeScreenEventRule
  const missionRequest = options?.missionRaids
  const { raid: accountRaidSettings } = useStoredPlanRaidSettings()
  const { fewerRaids, combineGoals, raidableOnly } =
    options?.quickFilters ?? accountRaidSettings
  // The raid order chip plans every goal its way for this visit, the projects' own orders included.
  const orderSwitched = combineGoals !== accountRaidSettings.combineGoals
  const eventFarmOrder = options?.eventFarmOrder ?? "points"
  const { t } = useTranslation([
    "dailies",
    "characters",
    "upgrades",
    "progression",
  ])
  const {
    campaignName: campaignDisplayName,
    difficultyLabel: campaignDifficultyLabel,
    shortLabel: campaignShortLabel,
  } = useCampaignDisplay()
  const isAuthenticated = useIsAuthenticated()
  const globalPlan = useScopedGoalPlan(projectId)
  const {
    projects,
    loading: projectsLoading,
    failed: projectsFailed,
  } = useProjects()
  // A run for one project farms its goals in that project's order, also those in another project.
  const orderingProjects = useMemo(
    () =>
      projectId
        ? projects.toSorted(
            (a, b) =>
              Number(b.projectId === projectId) -
              Number(a.projectId === projectId)
          )
        : projects,
    [projects, projectId]
  )

  const charactersRead = useCatalogDataset("characters", toById)
  const mowsRead = useCatalogDataset("mows", toById)
  const upgradesRead = useUpgradesById()
  const battlesRead = useCatalogDataset("campaign-battles")
  const campaignDefinitionsRead = useCatalogDataset("campaign-definitions")
  const ascensionCostsRead = useCatalogDataset("ascension-costs", toById)
  const unlockShardCostsRead = useCatalogDataset("unlock-shard-costs", toById)
  const onslaughtRewardsRead = useCatalogDataset("onslaught-rewards")
  const onslaughtRunsPerDayRead = useCatalogDataset(
    "global-values",
    toOnslaughtRunsPerDay
  )
  const shopsRead = useCatalogDataset("shops")
  // Resolved once (not per render): the Raids Filters' enemy traits and the event points read it.
  const npcsRead = useCatalogDataset("npcs", toById)
  const inventoryUpgradesRead = usePlayerChunk("inventory-upgrades")
  // Whole chunks by unit id: a goal's unit is looked up in them, so a goal change reads nothing.
  const playerCharactersRead = usePlayerChunk("characters", toByUnitId)
  const playerMowsRead = usePlayerChunk("mows", toByUnitId)
  const inventoryShardsRead = usePlayerChunk("inventory-shards", toByUnitId)
  const catalogCharactersById = readyData(charactersRead)
  const mowsById = readyData(mowsRead)
  const catalogUpgradesById = readyData(upgradesRead)
  const battles = readyData(battlesRead)
  const campaignDefinitions = readyData(campaignDefinitionsRead)
  // The account's raid locations matrix, carried by the farm locations themselves.
  const locationRules = useRaidLocationRules(battles, campaignDefinitions)
  const upgradesById = useMemo(
    () =>
      catalogUpgradesById &&
      withLocationRules(catalogUpgradesById, locationRules),
    [catalogUpgradesById, locationRules]
  )
  const charactersById = useMemo(
    () =>
      catalogCharactersById &&
      withShardLocationRules(catalogCharactersById, locationRules),
    [catalogCharactersById, locationRules]
  )
  const {
    farmableBattles,
    availableBattles,
    manualBattleIds,
    liveProgress,
    todaysBattleAttempts,
    ready: eligibilityReady,
    isError: eligibilityError,
  } = useEligibleCampaignBattles(battles, campaignDefinitions, { raidableOnly })
  const ascensionCostsById = readyData(ascensionCostsRead)
  const unlockShardCostsById = readyData(unlockShardCostsRead)
  const onslaughtRewards = readyData(onslaughtRewardsRead)
  const onslaughtRunsPerDay = readyData(onslaughtRunsPerDayRead)
  const shops = readyData(shopsRead)
  const npcsById = readyData(npcsRead)
  const onslaughtProgressQuery = useQuery({
    ...onslaughtProgressQueries.current(),
    enabled: isAuthenticated,
  })
  const inventoryUpgrades = readyData(inventoryUpgradesRead)
  const playerCharacterById = readyData(playerCharactersRead)
  const playerMowById = readyData(playerMowsRead)
  const inventoryShardById = readyData(inventoryShardsRead)
  const localReadFailed = [
    charactersRead,
    mowsRead,
    upgradesRead,
    battlesRead,
    campaignDefinitionsRead,
    ascensionCostsRead,
    unlockShardCostsRead,
    onslaughtRewardsRead,
    onslaughtRunsPerDayRead,
    shopsRead,
    npcsRead,
    inventoryUpgradesRead,
    playerCharactersRead,
    playerMowsRead,
    inventoryShardsRead,
  ].some((read) => read.status === "error")
  const { settings, loading: settingsLoading } = usePlanningSettings()
  const [raidsFilters] = useRaidsFilters()
  // Every catalog battle (not only the eligible ones) as the Raids Filters matcher reads it.
  const filterBattlesById = useMemo(
    () =>
      buildRaidsFilterBattles(
        battles ?? [],
        campaignDefinitions ?? [],
        npcsById
      ),
    [battles, campaignDefinitions, npcsById]
  )

  const { eventPointsByBattleId, enemyStatsByBattleId } = useBattleMaps({
    homeScreenEventRule,
    enemyStats: !!missionRequest?.manual,
    battles,
    campaignDefinitions,
    npcsById,
  })

  // Full catalog, unfiltered by eligibility — the source for real-attempt/energy/location-label
  // lookups (buildBattleAttemptIndex and friends below), which must reflect a real synced attempt
  // even at a battle the eligibility filter currently excludes (campaign-progress/campaign-events-
  // progress are independent signals from live-progress.battleAttempts and can momentarily disagree).
  const allBattlesById = useMemo(
    () =>
      new Map(
        (battles ?? []).map((battle) => [
          battle.id,
          mapCampaignBattleStorageToDomain(battle),
        ])
      ),
    [battles]
  )
  // Eligibility-restricted — only this map feeds the scheduling/estimate engine (calculateDailyRaids).
  // With "Raidable only" on, the battles that must be played manually are not in it, so
  // the plan swaps in raidable nodes for the same materials (or reports them blocked when none is left).
  const battlesById = useMemo(
    () =>
      new Map(
        farmableBattles.map((battle) => [
          battle.id,
          mapCampaignBattleStorageToDomain(battle),
        ])
      ),
    [farmableBattles]
  )
  // The active campaign event's reached nodes: whether Today offers "CE nodes only".
  const activeEventBattleIds = useMemo(() => {
    const activeId = liveProgress?.activeCampaignEventId
    return new Set(
      activeId
        ? availableBattles
            .filter((battle) => battle.campaignGroupId === activeId)
            .map((battle) => battle.id)
        : []
    )
  }, [availableBattles, liveProgress])
  // The current HRE mission's rules for Today's run, the base of its raid suggestions.
  const missionToday = useMemo(
    () =>
      missionTodayNodes(
        missionRequest,
        availableBattles,
        new Set(
          (campaignDefinitions ?? [])
            .filter((definition) => definition.releaseType === "event")
            .map((definition) => definition.groupId)
        )
      ),
    [missionRequest, availableBattles, campaignDefinitions]
  )
  const locationsByBattleId = useMemo(
    () =>
      buildLocationsByBattleId(
        allBattlesById,
        {
          campaignName: campaignDisplayName,
          difficultyLabel: campaignDifficultyLabel,
          shortLabel: campaignShortLabel,
        },
        manualBattleIds
      ),
    [
      allBattlesById,
      manualBattleIds,
      campaignDisplayName,
      campaignDifficultyLabel,
      campaignShortLabel,
    ]
  )
  // Game-data display names resolve through the id-keyed `upgrades`/`characters` namespaces — the
  // same convention Character Lookup uses — so one material can't read as two different names in two
  // places, with the catalog's own label as the fallback. Handed to both the plan path and the
  // catalog index below; giving it to only one would split the very names they share.
  const labelResource = useMemo<DailyRaidResourceLabels>(
    () => ({
      upgrade: (id, catalogLabel) =>
        t(`upgrades:${id}`, { defaultValue: catalogLabel }),
      shards: (unitId, characterName) =>
        t("dailies:resource.shards", {
          unit: t(`characters:${unitId}`, { defaultValue: characterName }),
        }),
    }),
    [t]
  )
  // Account-wide node → drop index for Today's Attempts, which lists nodes this project's plan
  // never mentions (tacticus-planner-apps#121). `charactersById` is keyed by unit id, so its values
  // already carry the `id` the shard icon needs.
  const resourceByBattleId = useMemo(
    () =>
      buildResourceByBattle(
        upgradesById?.values() ?? [],
        charactersById?.values() ?? [],
        labelResource
      ),
    [upgradesById, charactersById, labelResource]
  )
  const sourcesByResource = useMemo(
    () =>
      buildResourceSources({
        upgrades: upgradesById?.values() ?? [],
        characters: charactersById?.values() ?? [],
        shops: shops ?? [],
        knownBattleIds: new Set(allBattlesById.keys()),
      }),
    [upgradesById, charactersById, shops, allBattlesById]
  )
  const farmableBattleIds = useMemo(
    () => new Set(battlesById.keys()),
    [battlesById]
  )
  // Manual battles included even while "Raidable only" is on: they are reached, not locked.
  const eligibleBattleIds = useMemo(
    () => new Set(availableBattles.map((battle) => battle.id)),
    [availableBattles]
  )
  const cheaperThanElite = useMemo(
    () =>
      buildCheaperThanElite({
        upgrades: upgradesById?.values() ?? [],
        characters: charactersById?.values() ?? [],
        battlesById,
      }),
    [upgradesById, charactersById, battlesById]
  )
  const battleAttemptIndex = useMemo(
    () => buildBattleAttemptIndex(allBattlesById),
    [allBattlesById]
  )
  const realEnergyUsedToday = useMemo(
    () =>
      calculateRealEnergyUsedToday(
        todaysBattleAttempts,
        battleAttemptIndex,
        allBattlesById
      ),
    [todaysBattleAttempts, battleAttemptIndex, allBattlesById]
  )
  const attemptsLeftByBattle = useMemo(
    () => buildAttemptsLeftByBattle(todaysBattleAttempts, battleAttemptIndex),
    [todaysBattleAttempts, battleAttemptIndex]
  )
  const todaysAttempts = useMemo(
    () => buildTodaysAttempts(todaysBattleAttempts, battleAttemptIndex),
    [todaysBattleAttempts, battleAttemptIndex]
  )

  const failed =
    globalPlan.isError ||
    projectsFailed ||
    onslaughtProgressQuery.isError ||
    eligibilityError ||
    localReadFailed
  const planLoading = globalPlan.loading
  const goalEntries = globalPlan.entries
  const onslaughtReady = onslaughtProgressQuery.isSuccess
  const onslaughtProgress = onslaughtProgressQuery.data
  const dailyEnergy = settings.dailyEnergy
  const hreSources = useHreShardSources()
  const hreShardReasons = useMemo(
    () => toHreShardReasons(hreSources.values()),
    [hreSources]
  )
  const eventFarmOff = options?.eventFarm === false
  // False on the first render after mounting, true from a lower-priority render React schedules right
  // after it: the page paints its loading state first and the engine (hundreds of ms on a large
  // roster) runs after that paint, not in the frame of the tap that opened the page (INP).
  const painted = useDeferredValue(true, false)
  // The engine runs once per change of its inputs, never on a mere re-render (a keystroke in the
  // page above). It sits above the early returns, so every state calls the same Hooks.
  const computed = useMemo((): DailyRaidsViewModel | null => {
    const ready =
      painted &&
      !failed &&
      !planLoading &&
      charactersById &&
      mowsById &&
      upgradesById &&
      battles &&
      campaignDefinitions &&
      eligibilityReady &&
      ascensionCostsById &&
      unlockShardCostsById &&
      // `[]` is a catalog still syncing (or evicted), not a loaded dataset — rendering with it would
      // plan without Onslaught and, before this gate, threw on the first reward lookup.
      onslaughtRewards &&
      onslaughtRewards.length > 0 &&
      onslaughtRunsPerDay !== undefined &&
      shops &&
      npcsById &&
      onslaughtReady &&
      inventoryUpgrades &&
      playerCharacterById &&
      playerMowById &&
      inventoryShardById &&
      !settingsLoading &&
      !projectsLoading
    if (!ready) return null
    const planMission = (
      calculation: DailyRaidsCalculationViewModel | null
    ): MissionRaidPlan | undefined =>
      missionRequest
        ? planHookMissionRaids({
            request: missionRequest,
            calculation,
            availableBattles,
            campaignDefinitions,
            attemptsLeftByBattle,
            dailyEnergy,
            realEnergyUsedToday,
            filterBattlesById,
            raidsFilters,
            eventPointsByBattleId,
            enemyStatsByBattleId,
            combineGoals,
            farmableBattleIds,
          })
        : undefined
    const details = activeProjectMembers(goalEntries).map(
      // The goals list carries every goal in full, so no goal's detail is read separately.
      (member) => member.goal
    )
    if (details.length === 0) {
      return {
        status: "no-goals",
        missionRaids: planMission(null),
        locationsByBattleId,
        hasActiveEventBattles: activeEventBattleIds.size > 0,
        sourcesByResource,
        eligibleBattleIds,
        attemptsLeftByBattle,
      }
    }

    const farm = eventFarmOff ? undefined : eventPointsByBattleId
    const result = calculateDailyRaids({
      members: goalEntries,
      details,
      playerCharacterById,
      playerMowById,
      inventoryShardById,
      inventoryUpgrades,
      upgradesById,
      battlesById,
      charactersById,
      mowsById,
      ascensionCostsById,
      unlockShardCostsById,
      onslaughtProgress,
      onslaughtRewards,
      onslaughtRunsPerDay,
      shops,
      getCharacter: (id) => {
        const record = charactersById.get(id)
        return record ? mapCharacterStorageToDomain(record) : undefined
      },
      labelResource,
      getUnitLabel: (detail) => {
        if (detail.entityType === "Character") {
          return t(`characters:${detail.entityId}`, {
            defaultValue:
              charactersById.get(detail.entityId as UnitId)?.name ??
              detail.entityId,
          })
        }
        return mowsById.get(detail.entityId)?.name ?? detail.entityId
      },
      getTargetLabel: (detail) => dailyGoalTargetLabel(t, detail),
      dailyEnergy,
      raidsFilters,
      filterBattlesById,
      raidSettings: { fewerRaids, combineGoals },
      projectPools: {
        poolByGoalId: projectRaidPools(
          details,
          orderSwitched ? [] : orderingProjects
        ),
        projects,
      },
      attemptsLeftByBattle,
      energyUsedToday: realEnergyUsedToday,
      eventFarm: farm
        ? {
            pointsByBattleId: farm,
            attemptsLeftByBattle,
            // Not bound to today's energy: the player may refill, so only attempts and need cap it.
            energyBudget: Infinity,
            order: eventFarmOrder,
          }
        : undefined,
      missionGoalNodes: !!missionRequest,
      missionToday,
      hreShardReasons,
    })
    return result
      ? {
          ...result,
          missionRaids: planMission(result),
          locationsByBattleId,
          hasActiveEventBattles: activeEventBattleIds.size > 0,
          resourceByBattleId,
          sourcesByResource,
          eligibleBattleIds,
          cheaperThanElite,
          realEnergyUsedToday,
          attemptsLeftByBattle,
          todaysAttempts,
        }
      : {
          status: "no-farmable",
          missionRaids: planMission(null),
          locationsByBattleId,
          hasActiveEventBattles: activeEventBattleIds.size > 0,
          sourcesByResource,
          eligibleBattleIds,
          attemptsLeftByBattle,
        }
  }, [
    activeEventBattleIds,
    ascensionCostsById,
    attemptsLeftByBattle,
    availableBattles,
    battles,
    battlesById,
    campaignDefinitions,
    charactersById,
    cheaperThanElite,
    combineGoals,
    dailyEnergy,
    eligibilityReady,
    eligibleBattleIds,
    enemyStatsByBattleId,
    eventFarmOff,
    eventFarmOrder,
    eventPointsByBattleId,
    failed,
    farmableBattleIds,
    sourcesByResource,
    fewerRaids,
    filterBattlesById,
    goalEntries,
    hreShardReasons,
    inventoryShardById,
    inventoryUpgrades,
    labelResource,
    locationsByBattleId,
    missionRequest,
    missionToday,
    mowsById,
    npcsById,
    onslaughtProgress,
    onslaughtReady,
    onslaughtRewards,
    onslaughtRunsPerDay,
    painted,
    orderingProjects,
    orderSwitched,
    planLoading,
    projects,
    projectsLoading,
    playerCharacterById,
    playerMowById,
    raidsFilters,
    realEnergyUsedToday,
    resourceByBattleId,
    settingsLoading,
    shops,
    t,
    todaysAttempts,
    unlockShardCostsById,
    upgradesById,
  ])
  if (failed) return ERROR_STATE
  return computed ?? LOADING_STATE
}

const ERROR_STATE: DailyRaidsViewModel = { status: "error" }
const LOADING_STATE: DailyRaidsViewModel = { status: "loading" }

export function playerUnitIds(
  details: readonly Pick<GoalDetail, "entityId" | "entityType">[]
) {
  const characterIds = new Set<UnitId>()
  const mowIds = new Set<UnitId>()
  for (const detail of details) {
    const parsed = unitIdSchema.safeParse(detail.entityId)
    if (!parsed.success) continue
    if (detail.entityType === "Character") characterIds.add(parsed.data)
    if (detail.entityType === "Mow") mowIds.add(parsed.data)
  }
  return {
    characterIds: [...characterIds],
    mowIds: [...mowIds],
  }
}
