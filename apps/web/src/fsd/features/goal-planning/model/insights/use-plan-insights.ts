import { useContext, useEffect, useEffectEvent, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import { unitIdSchema } from "@workspace/game-domain"
import {
  getInventoryShard,
  getPlayerCharacter,
  getPlayerMow,
} from "@workspace/player-data/queries"

import { useGlobalGoalPlan } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"
import { onslaughtProgressQueries } from "@/entities/player-data-override"
import { usePlanningSettings, useXpPerDay } from "@/entities/planning-setting"
import { projectRaidPools, useProjects } from "@/entities/project"
import {
  hreShardReasons,
  toOnslaughtRunsPerDay,
  useLevelRulesRead,
} from "@/entities/goal-farming"
import { useHreShardSources } from "@/entities/hre-mission"
import { GameCatalogContext } from "@/shared/game-catalog-status"
import { compareCodeUnits, readyData, useCampaignDisplay } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { computePlanInsights } from "./plan-insights-calc"
import { EMPTY_PLAN_INSIGHTS_RESULT } from "./use-plan-insights.domain"
import type { PlanInsightsResult } from "./use-plan-insights.domain"
import { useGoalCatalog } from "../shared/use-goal-catalog"
import { useCampaignGateContext } from "../unlock-paths/use-campaign-gate-context"
import {
  chunkOrUndefined,
  toAbilityMaterials,
  toOrbs,
  toXpBooks,
} from "../shared/read-data"

/** Another plan to run instead of the account's Active goals: the same goals in another order, or
 *  with goals not created yet. `key` changes whenever the added goals do. */
export interface PlanWhatIf {
  entries: readonly { goal: GoalDetail }[]
  key: string
}

type FetchState =
  | { status: "idle" }
  /** The run for `key` threw (e.g. a local read failed); `retry` starts it again. */
  | { status: "error"; key: string }
  | {
      status: "success"
      key: string
      /** The goal-id set (plus project) this result was computed for, captured separately from
       *  `key` (which also folds in priority/inventory) — see `idSetKey` below: a priority-only
       *  change (e.g. a drag reorder, which touches every in-flight member's priority at once)
       *  shouldn't blank the display while it recomputes, only a change to which goals are even
       *  being planned for should. */
      idSetKey: string
      result: PlanInsightsResult
    }

/**
 * The Insights view's aggregation across the account's Active goals in global order (plan §16 phase 7),
 * optionally scoped to a project: `scopeGoalIds` narrows what the totals, dates and bottlenecks *report*
 * to that project's goals, but the allocation and estimate always run over the one global sequence — a
 * project view shows what the global run produces for its goals, never an alternate project-only plan.
 * Paused goals keep their position but do not enter the run. Total
 * missing resources by rarity/type, a combined energy/completion estimate, farming bottlenecks, and
 * campaign/event relevance annotated with which goals (entities) benefit. Builds on the same
 * batch-fetch shape as `usePlanEstimate`, but covers every costable goal type (Rank, MoW Ability,
 * Ascension, Unlock, Shards) rather than Rank alone — Character Ability has no cost data anywhere and
 * contributes nothing. No-ops (the empty result) while no project is selected or it has no costable
 * members. `whatIf` runs another plan through the same engine and inputs (what the dates become if goals
 * are added or moved). The actual aggregation is pure and lives in `plan-insights-calc.ts` — this hook is only the batch-fetch + caching shell around it, mirroring `usePlanEstimate`.
 */
export function usePlanInsights(
  scopeGoalIds?: readonly string[] | null,
  whatIf?: PlanWhatIf
) {
  const isAuthenticated = useIsAuthenticated()
  const globalPlan = useGlobalGoalPlan()
  const {
    projects,
    loading: projectsLoading,
    failed: projectsFailed,
    retry: retryProjects,
  } = useProjects()
  const {
    upgradesById,
    battlesById,
    reachedBattlesById,
    allBattlesById,
    campaignProgressByKey,
    campaignDefinitions,
    locationRules,
    raidSettings,
    charactersById,
    mowsById,
    ascensionCostsById,
    unlockShardCostsById,
    mowUpgradeCostsByLevel,
    characterAbilityCostsByLevel,
    releaseTypeByGroupId,
    getCharacter,
    upgradesReady,
    battlesReady,
    catalogReadError,
    retryCatalogReads,
  } = useGoalCatalog()
  const { name: campaignName, fullLabel: campaignFullLabel } =
    useCampaignDisplay()
  const inventoryUpgrades = readyData(
    usePlayerChunk("inventory-upgrades", chunkOrUndefined)
  )
  const inventoryOrbs = readyData(usePlayerChunk("inventory", toOrbs))
  const inventoryXpBooks = readyData(usePlayerChunk("inventory", toXpBooks))
  const abilityInventory = readyData(
    usePlayerChunk("inventory", toAbilityMaterials)
  )
  const liveProgress = readyData(
    usePlayerChunk("live-progress", chunkOrUndefined)
  )
  const onslaughtRewardsRead = useCatalogDataset("onslaught-rewards")
  const onslaughtRewards = readyData(onslaughtRewardsRead)
  const onslaughtRunsPerDayRead = useCatalogDataset(
    "global-values",
    toOnslaughtRunsPerDay
  )
  const onslaughtRunsPerDay = readyData(onslaughtRunsPerDayRead)
  const shopsRead = useCatalogDataset("shops")
  const shops = readyData(shopsRead)
  // "Campaigns to push": who the player owns, their Power Level and the Elite threshold.
  const { ownedUnitIds, powerLevel, eliteCampaignMinPowerLevel } =
    useCampaignGateContext()
  const levelRulesRead = useLevelRulesRead()
  const levelRules = readyData(levelRulesRead)
  // While the catalog itself syncs, an empty dataset is one that hasn't arrived yet.
  const catalogStatus = useContext(GameCatalogContext)?.status
  const catalogSyncing = catalogStatus === "idle" || catalogStatus === "syncing"
  const { settings: planningSettings } = usePlanningSettings()
  const xpPerDayRead = useXpPerDay()
  const xpPerDay = readyData(xpPerDayRead)
  // A featured hero's shards come from their running or upcoming Hero Release Event.
  const hreSources = useHreShardSources()
  const hreReasons = useMemo(
    () => hreShardReasons(hreSources.values()),
    [hreSources]
  )
  const hreKey = [...hreReasons]
    .map(([id, reason]) => `${id}=${reason}`)
    .join(",")

  const [fetchState, setFetchState] = useState<FetchState>({ status: "idle" })
  const [runAttempt, setRunAttempt] = useState(0)

  const activeMembers = whatIf?.entries ?? globalPlan.entries
  // A combined project's goals are farmed as one, so the project a goal is in changes its date.
  const poolByGoalId = projectRaidPools(
    activeMembers.map((member) => member.goal),
    projects
  )
  const scopeIds = scopeGoalIds ? new Set(scopeGoalIds) : undefined
  const scopeKey = scopeGoalIds
    ? scopeGoalIds.toSorted(compareCodeUnits).join(",")
    : "all"
  const memberKey = activeMembers
    .map((member) => `${member.goal.goalId}:${member.goal.globalPriority}`)
    .join(",")
  // Goal-id set only, no priority — a reorder changes every in-flight member's priority at once,
  // which would otherwise blank the whole display on every drag while `calculationKey` recomputes.
  const idSetKey = `${scopeKey}:${activeMembers
    .map((member) => member.goal.goalId)
    .toSorted(compareCodeUnits)
    .join(",")}`
  // By content, so a sync that rewrites identical inventory does not recompute the plan; memoised on
  // the (memoised) reads so an unrelated re-render does not re-serialise the whole inventory.
  const inventoryKey = useMemo(
    () =>
      JSON.stringify({
        inventoryUpgrades,
        inventoryOrbs,
        inventoryXpBooks,
        abilityInventory,
        xpBookRarity: planningSettings.xpBookRarity,
        xpPerDay,
      }),
    [
      inventoryUpgrades,
      inventoryOrbs,
      inventoryXpBooks,
      abilityInventory,
      planningSettings.xpBookRarity,
      xpPerDay,
    ]
  )
  // Which nodes are farmable: event progress, battle overrides and the active event change it
  // without touching `campaignProgressByKey`.
  const eligibleBattlesKey = useMemo(
    () => [...battlesById.keys()].toSorted(compareCodeUnits).join(","),
    [battlesById]
  )
  // The Insights "Reached" farming cards: event progress moves it while no event is running.
  const reachedBattlesKey = useMemo(
    () =>
      [...reachedBattlesById.keys()]
        .toSorted((a, b) => a.localeCompare(b))
        .join(","),
    [reachedBattlesById]
  )
  // The Onslaught cadence too, so a catalog refresh that changes it recomputes.
  // And the "Campaigns to push" inputs, which can land after the first run.
  const progressionKey = [
    allBattlesById.size,
    campaignDefinitions?.length,
    [...campaignProgressByKey]
      .map(([key, entry]) => `${key}=${entry.highestCompletedBattleIndex}`)
      .join(","),
    ownedUnitIds?.size,
    powerLevel,
    eliteCampaignMinPowerLevel,
  ].join("|")
  // What the account's planning settings change about the run besides energy.
  const raidSettingsKey = JSON.stringify([
    raidSettings,
    [...(locationRules?.excluded ?? [])].map(([material, types]) => [
      material,
      [...types],
    ]),
    [...poolByGoalId],
  ])
  const calculationKey = `${whatIf?.key ?? ""}:${scopeKey}:${memberKey}:${inventoryKey}:${onslaughtRunsPerDay}:${progressionKey}:${eligibleBattlesKey}:${reachedBattlesKey}:${hreKey}:${raidSettingsKey}`
  // A project scope that holds none of the plan's Active goals has nothing to report.
  const hasQuery =
    isAuthenticated &&
    activeMembers.length > 0 &&
    (!scopeIds ||
      activeMembers.some((member) => scopeIds.has(member.goal.goalId)))
  const onslaughtProgressQuery = useQuery({
    ...onslaughtProgressQueries.current(),
    enabled: hasQuery,
  })
  // The goals list carries every goal in full (no per-goal read); a goal's revision marks its changes.
  const serverDataVersion = [
    ...activeMembers.map((member) => member.goal.revision),
    onslaughtProgressQuery.dataUpdatedAt,
  ].join(",")
  const serverDataReady =
    !globalPlan.loading &&
    !projectsLoading &&
    !projectsFailed &&
    onslaughtProgressQuery.isSuccess
  // A failed goals/progress or catalog read would otherwise leave `loading` true forever.
  // So does a run that threw: without this it would sit on "loading" with nothing to retry.
  // An empty dataset the run needs is as final as a failed read once the catalog has synced.
  const failedReads = [
    { read: onslaughtRewardsRead, empty: onslaughtRewards?.length === 0 },
    { read: onslaughtRunsPerDayRead, empty: onslaughtRunsPerDay === undefined },
    { read: shopsRead, empty: false },
    { read: levelRulesRead, empty: levelRules === undefined },
    { read: xpPerDayRead, empty: false },
  ].filter(
    ({ read, empty }) =>
      read.status === "error" ||
      (read.status === "ready" && empty && !catalogSyncing)
  )
  const runFailed =
    fetchState.status === "error" && fetchState.key === calculationKey
  const isError =
    hasQuery &&
    (globalPlan.isError ||
      projectsFailed ||
      onslaughtProgressQuery.isError ||
      catalogReadError ||
      failedReads.length > 0 ||
      runFailed)
  const retry = () => {
    if (runFailed) setRunAttempt((attempt) => attempt + 1)
    if (globalPlan.isError) globalPlan.retry()
    if (projectsFailed) retryProjects()
    if (onslaughtProgressQuery.isError) void onslaughtProgressQuery.refetch()
    if (catalogReadError) retryCatalogReads()
    for (const { read } of failedReads) read.retry()
  }
  // Upgrades and the eligible battles load separately and start out as empty maps, so without
  // waiting on them a run can see every crafted material as unfarmable and never redo it.
  const catalogReady =
    upgradesReady &&
    battlesReady &&
    !!charactersById &&
    !!mowsById &&
    (onslaughtRewards?.length ?? 0) > 0 &&
    onslaughtRunsPerDay !== undefined &&
    !!levelRules &&
    xpPerDayRead.status === "ready" &&
    !!shops &&
    !!ascensionCostsById &&
    !!unlockShardCostsById

  const currentOnslaughtTokens =
    liveProgress?.gameModeTokens.onslaught?.current ?? 0
  // Reads the latest inputs when it starts; restarts only when a key below changes.
  const startPlanRun = useEffectEvent(() => {
    if (!hasQuery || !catalogReady || !serverDataReady) {
      return undefined
    }

    let active = true
    const details = activeMembers.map((member) => member.goal)
    const onslaughtProgress = onslaughtProgressQuery.data

    void Promise.resolve()
      .then(async () => {
        const entityIds = [...new Set(details.map((detail) => detail.entityId))]
        const [
          playerCharacterEntries,
          playerMowEntries,
          inventoryShardEntries,
        ] = await Promise.all([
          Promise.all(
            entityIds.map(
              async (id) =>
                [id, await getPlayerCharacter(unitIdSchema.parse(id))] as const
            )
          ),
          Promise.all(
            entityIds.map(
              async (id) =>
                [id, await getPlayerMow(unitIdSchema.parse(id))] as const
            )
          ),
          Promise.all(
            entityIds.map(
              async (id) =>
                [id, await getInventoryShard(unitIdSchema.parse(id))] as const
            )
          ),
        ])

        return {
          details,
          onslaughtProgress,
          playerCharacterById: new Map(playerCharacterEntries),
          playerMowById: new Map(playerMowEntries),
          inventoryShardById: new Map(inventoryShardEntries),
        }
      })
      .then(
        ({
          details,
          playerCharacterById,
          playerMowById,
          inventoryShardById,
          onslaughtProgress,
        }) => {
          if (!active) return

          const priorityByGoalId = new Map(
            activeMembers.map((member) => [
              member.goal.goalId,
              member.goal.globalPriority ?? Number.MAX_SAFE_INTEGER,
            ])
          )

          const result = computePlanInsights({
            details,
            priorityByGoalId,
            scopeGoalIds: scopeIds,
            playerCharacterById,
            playerMowById,
            inventoryShardById,
            inventoryUpgrades: inventoryUpgrades ?? [],
            inventoryOrbs,
            inventoryXpBooks,
            abilityInventory,
            xpBookRarity: planningSettings.xpBookRarity,
            levelRules,
            xpPerDay,
            upgradesById,
            battlesById,
            insightBattles: {
              reached: reachedBattlesById,
              all: allBattlesById,
            },
            charactersById: charactersById,
            mowsById: mowsById,
            ascensionCostsById: ascensionCostsById,
            unlockShardCostsById: unlockShardCostsById,
            abilityLadders: {
              mowUpgradeCostsByLevel,
              characterAbilityCostsByLevel,
            },
            releaseTypeByGroupId,
            getCharacter,
            campaignName,
            campaignFullLabel,
            dailyEnergy: planningSettings.dailyEnergy,
            combineGoals: raidSettings.combineGoals,
            poolByGoalId,
            fewerRaids: raidSettings.fewerRaids,
            onslaughtProgress,
            hreShardReasons: hreReasons,
            currentOnslaughtTokens,
            onslaughtRewards: onslaughtRewards,
            onslaughtRunsPerDay,
            shops,
            campaignProgression: {
              allBattlesById,
              campaignProgressByKey,
              definitionsByGroupId: new Map(
                (campaignDefinitions ?? []).map((definition) => [
                  definition.groupId,
                  definition,
                ])
              ),
              ownedUnitIds,
              powerLevel,
              eliteCampaignMinPowerLevel,
            },
          })

          setFetchState({
            status: "success",
            key: calculationKey,
            idSetKey,
            result,
          })
        }
      )
      .catch(() => {
        if (!active) return
        setFetchState({ status: "error", key: calculationKey })
      })

    return () => {
      active = false
    }
  })
  useEffect(
    () => startPlanRun(),
    [
      hasQuery,
      catalogReady,
      serverDataReady,
      serverDataVersion,
      mowUpgradeCostsByLevel,
      characterAbilityCostsByLevel,
      isAuthenticated,
      calculationKey,
      runAttempt,
      planningSettings.dailyEnergy,
      currentOnslaughtTokens,
      levelRules,
    ]
  )

  const isCurrent =
    fetchState.status === "success" && fetchState.key === calculationKey
  // Same goal-id set as the last successful result, just recomputing (priority/inventory changed)
  // — keep showing it instead of blanking to empty, so a reorder doesn't flash the Progress/Done-by
  // display to nothing while `calculationKey` catches up.
  const showsSameGoalSet =
    fetchState.status === "success" && fetchState.idSetKey === idSetKey

  return {
    result:
      hasQuery && (isCurrent || showsSameGoalSet)
        ? fetchState.result
        : EMPTY_PLAN_INSIGHTS_RESULT,
    loading:
      globalPlan.loading ||
      (hasQuery && !isError && (!serverDataReady || !isCurrent)),
    isError,
    retry,
  }
}
