import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"
import type {
  AscensionCostStorageModel,
  CharacterStorageModel,
  UnlockShardCostStorageModel,
} from "@workspace/game-catalog"
import type { Progression, UnitId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { onslaughtProgressQueries } from "@/entities/player-data-override"
import {
  toById,
  toByUnitId,
  useCatalogDataset,
  usePlayerChunk,
} from "@/shared/local-data"

import {
  estimateGoal,
  selectFarmNodes,
  mythicShardResourceId,
  shardResourceId,
  ascensionResourceNeed,
  effectiveStartProgression,
  isMythicProgression,
  unlockResourceNeed,
  estimateRemainingShardEnergy,
  projectOnslaughtSupply,
  projectShopSupply,
  shopOfferPerDay,
  toOnslaughtRunsPerDay,
} from "@/entities/goal-farming"
import { localToday, readyData } from "@/shared/lib"
import type { FlatSupplier } from "@/entities/goal-farming"
import type { GoalAcquisitionPlan } from "./acquisition-plan"
import {
  isOnslaughtProgressSaved,
  supplyAfterUnlock,
  onslaughtShardsPerRun as onslaughtShardsPerRunFor,
} from "./onslaught-yield"

type PlayerUnit =
  PlayerDataChunkDto<"characters">[number] | PlayerDataChunkDto<"mows">[number]

export function useProgressionPreview(params: {
  entityId?: UnitId
  entityType: "Character" | "Mow"
  character?: CharacterStorageModel
  playerEntity?: PlayerUnit
  progressionStart: Progression
  progressionEnd: Progression
  ascensionEnabled: boolean
  unlockEnabled: boolean
  /** The selected Campaigns/Onslaught/Shops sources (plan: acquisition-source picker,
   *  tacticus-planner-apps#103) — replaces the old single-select `source` and the separate
   *  regular/mythic farming-location-id params, all of which the plan now carries. */
  plan: GoalAcquisitionPlan
  ascensionCostsById?: ReadonlyMap<string, AscensionCostStorageModel>
  unlockShardCostsById?: ReadonlyMap<string, UnlockShardCostStorageModel>
  battlesById: Parameters<typeof estimateGoal>[0]["battlesById"]
  dailyEnergy: number
}) {
  const isAuthenticated = useIsAuthenticated()
  const shardsByUnitId = readyData(
    usePlayerChunk("inventory-shards", toByUnitId)
  )
  const inventoryShard = params.entityId
    ? shardsByUnitId?.get(params.entityId)
    : undefined
  const rewards = readyData(useCatalogDataset("onslaught-rewards"))
  // A MoW's alliance picks its Onslaught progress row, as `character.alliance` does for a Character.
  const mowsById = readyData(useCatalogDataset("mows", toById))
  const alliance =
    params.entityType === "Mow" && params.entityId
      ? mowsById?.get(params.entityId)?.alliance
      : params.character?.alliance
  const onslaughtRunsPerDay = readyData(
    useCatalogDataset("global-values", toOnslaughtRunsPerDay)
  )
  const { data: onslaughtProgress } = useQuery({
    ...onslaughtProgressQueries.current(),
    enabled: isAuthenticated,
  })

  return useMemo(() => {
    if (
      !params.entityId ||
      !params.ascensionCostsById ||
      !params.unlockShardCostsById
    )
      return null
    const ascension = params.ascensionEnabled
      ? ascensionResourceNeed({
          start: params.progressionStart,
          end: params.progressionEnd,
          entityId: params.entityId,
          isMow: params.entityType === "Mow",
          ownedShards: params.playerEntity?.shards ?? 0,
          ownedMythicShards: params.playerEntity?.mythicShards ?? 0,
          currentProgression: params.playerEntity?.progressionIndex,
          ascensionCostsById: params.ascensionCostsById,
        })
      : null
    const unlock = params.unlockEnabled
      ? unlockResourceNeed({
          initialRarity: params.character?.initialRarity,
          entityId: params.entityId,
          isMow: params.entityType === "Mow",
          owned: !!params.playerEntity,
          ownedShards: inventoryShard?.amount ?? 0,
          unlockShardCostsById: params.unlockShardCostsById,
        })
      : null
    const regularShards = (ascension?.shards ?? 0) + (unlock?.shards ?? 0)
    const mythicShards = ascension?.mythicShards ?? 0
    const shardId = shardResourceId(params.entityId)
    const mythicShardId = mythicShardResourceId(params.entityId)

    // Campaign nodes only ever drop regular shards (mythic is Onslaught/Shop-only) — a mythic-only
    // location must never be counted as a source for the regular-shard need, and vice versa.
    const regularShardLocations =
      params.character?.shardLocations.filter(
        (location) => !location.isMythic
      ) ?? []
    const mythicShardLocations =
      params.character?.shardLocations.filter(
        (location) => location.isMythic
      ) ?? []

    // The Campaigns group unselected excludes campaign farming from the goal entirely (spec) — the
    // engine sees no farm locations for either shard type in that case, rather than an "unrestricted"
    // node set.
    const campaignRegularLocations = params.plan.campaign.enabled
      ? regularShardLocations
      : []
    const campaignMythicLocations = params.plan.campaign.enabled
      ? mythicShardLocations
      : []
    const campaignFarmingLocationIds = params.plan.campaign.enabled
      ? [
          ...params.plan.campaign.regularBattleIds,
          ...params.plan.campaign.mythicBattleIds,
        ]
      : []

    const campaignUpgradesById = new Map([
      [shardId, { id: shardId, farmLocations: campaignRegularLocations }],
      [
        mythicShardId,
        { id: mythicShardId, farmLocations: campaignMythicLocations },
      ],
    ])

    // Selected shop offers each become a flat (energy-free) per-day supplier — spec: acquisition
    // sources are simulated concurrently across farming days, not as a separate estimate combined
    // afterward.
    const referenceDate = localToday()
    const flatSuppliers: FlatSupplier[] = []
    if (params.plan.shops.enabled) {
      for (const offer of params.plan.shops.offers) {
        flatSuppliers.push(projectShopSupply(offer, referenceDate))
      }
    }

    // Onslaught grants unit shards only (regular or mythic depending on the unit's rarity —
    // Characters and MoWs alike) — never ascension orbs (the onslaught-rewards dataset has no orb field), so this only
    // ever affects shard need, and the goal's orb requirement/estimate is untouched regardless.
    // The per-run yield follows the rarity the unit has on each run: from the goal's effective start
    // (the roster's progression, or the goal's own start when that is later, as for a chained goal)
    // and averaged over the rarities the remaining shards are farmed at, never the target's tier
    // (align-acquisition-source-yield-estimates, apps#946). It is always available for display once
    // progress + rewards are loaded — selecting the Onslaught group only decides whether it feeds
    // the estimate below.
    const currentProgression = effectiveStartProgression(
      params.progressionStart,
      params.playerEntity?.progressionIndex
    )
    const onslaughtCurrentIsMythic = isMythicProgression(currentProgression)
    let onslaughtShardsPerRun = 0
    if (
      params.ascensionEnabled &&
      onslaughtProgress &&
      rewards !== undefined &&
      rewards.length > 0 &&
      onslaughtRunsPerDay !== undefined
    ) {
      // No row for this sector/tier → Onslaught is unavailable for the preview (0 shards/run).
      const yieldPerRun = onslaughtShardsPerRunFor({
        progress: onslaughtProgress,
        rewards,
        alliance: alliance ?? "Imperial",
        currentProgression,
        shardsByRarity: ascension?.shardsByRarity,
      })
      onslaughtShardsPerRun = yieldPerRun.shardsPerRun
      if (params.plan.onslaught.enabled && yieldPerRun.available) {
        const onslaught = projectOnslaughtSupply({
          entityId: params.entityId,
          isMythic: onslaughtCurrentIsMythic,
          avgShardsPerRun: onslaughtShardsPerRun,
          runsPerDay: onslaughtRunsPerDay,
        })
        // A Machine of War's unlock isn't costed, so it has no day to wait for.
        const unlockEstimate =
          unlock && !params.playerEntity && params.entityType === "Character"
            ? estimateGoal({
                needs: [{ id: shardId, count: unlock.shards }],
                upgradesById: campaignUpgradesById,
                battlesById: params.battlesById,
                dailyEnergy: params.dailyEnergy,
                farmingLocationIds: campaignFarmingLocationIds,
                flatSuppliers,
                referenceDate,
              })
            : null
        const supplier = unlockEstimate
          ? supplyAfterUnlock(onslaught, unlockEstimate)
          : onslaught
        if (supplier) flatSuppliers.push(supplier)
      }
    }
    const onslaughtShardsPerDay =
      onslaughtShardsPerRun * (onslaughtRunsPerDay ?? 0)

    const suppliedResourceIds = new Set(
      flatSuppliers.map((supplier) => supplier.resourceId)
    )
    const needs: {
      id: typeof shardId | typeof mythicShardId
      count: number
    }[] = []
    if (regularShards > 0) needs.push({ id: shardId, count: regularShards })
    // A mythic need only enters the combined day-loop when some source (campaign or a flat
    // supplier) can actually cover it — otherwise it stays silently count-only, as it always has.
    if (
      mythicShards > 0 &&
      (campaignMythicLocations.length > 0 ||
        suppliedResourceIds.has(mythicShardId))
    ) {
      needs.push({ id: mythicShardId, count: mythicShards })
    }

    const combined =
      needs.length > 0
        ? estimateGoal({
            needs,
            upgradesById: campaignUpgradesById,
            battlesById: params.battlesById,
            dailyEnergy: params.dailyEnergy,
            farmingLocationIds: campaignFarmingLocationIds,
            flatSuppliers,
            referenceDate,
          })
        : null

    // Each source group's yield in one comparable "shards/day" unit
    // (align-acquisition-source-yield-estimates). Campaign is the expected daily yield of the
    // selected (or default lowest-energy) nodes at the planning daily-energy budget — a
    // deliberately simple, display-only figure that is never fed back into `combined`.
    const campaignShardsPerDay = farmNodesDailyShards(
      selectFarmNodes(
        { id: shardId, count: Math.max(regularShards, 1) },
        campaignUpgradesById,
        params.battlesById,
        campaignFarmingLocationIds
      ),
      params.dailyEnergy
    )
    const campaignMythicShardsPerDay = farmNodesDailyShards(
      selectFarmNodes(
        { id: mythicShardId, count: Math.max(mythicShards, 1) },
        campaignUpgradesById,
        params.battlesById,
        campaignFarmingLocationIds
      ),
      params.dailyEnergy
    )
    const shopShardsPerDaySelected = params.plan.shops.enabled
      ? params.plan.shops.offers.reduce(
          (total, offer) => total + shopOfferPerDay(offer),
          0
        )
      : 0

    // Per selected non-campaign source, what it actually contributed over the estimate window
    // (contribution-share basis) — surfaced in the "Resources needed" preview.
    const bySupplier =
      combined?.status === "Estimated"
        ? (combined.flatSupplyBySupplier ?? new Map<string, number>())
        : new Map<string, number>()
    const onslaughtContributed =
      (bySupplier.get("onslaught:regular") ?? 0) +
      (bySupplier.get("onslaught:mythic") ?? 0)
    const onslaughtTokens =
      params.plan.onslaught.enabled &&
      onslaughtShardsPerRun > 0 &&
      onslaughtContributed > 0
        ? Math.ceil(onslaughtContributed / onslaughtShardsPerRun)
        : 0
    const shopCurrencySpend = summariseShopCurrencySpend(
      params.plan.shops.enabled ? params.plan.shops.offers : [],
      bySupplier
    )

    // Ascension's own "energy for remaining shards" lines (plan: shard-location selector) —
    // isolated to Ascension's net need alone (not combined with Unlock's, unlike `combined` above),
    // campaign-only (they predate flat suppliers and remain a supplementary "if farmed from
    // campaign alone" figure). Same "must select at least one location" gate as before.
    const ascensionShardEnergy =
      params.ascensionEnabled &&
      params.character &&
      params.plan.campaign.enabled &&
      params.plan.campaign.regularBattleIds.length > 0
        ? estimateRemainingShardEnergy({
            entityId: params.entityId,
            remainingShards: ascension?.shards ?? 0,
            shardLocations: regularShardLocations,
            battlesById: params.battlesById,
            farmingLocationIds: params.plan.campaign.regularBattleIds,
            dailyEnergy: params.dailyEnergy,
          })
        : null
    const ascensionMythicShardEnergy =
      params.ascensionEnabled &&
      params.character &&
      params.plan.campaign.enabled &&
      params.plan.campaign.mythicBattleIds.length > 0
        ? estimateRemainingShardEnergy({
            entityId: params.entityId,
            remainingShards: ascension?.mythicShards ?? 0,
            shardLocations: mythicShardLocations,
            battlesById: params.battlesById,
            farmingLocationIds: params.plan.campaign.mythicBattleIds,
            dailyEnergy: params.dailyEnergy,
          })
        : null

    return {
      regularShards,
      mythicShards,
      orbsByType: ascension?.orbsByType ?? {},
      combined,
      combinedDays: combined?.status === "Estimated" ? combined.days : 0,
      ascensionShardEnergy,
      ascensionMythicShardEnergy,
      // Whether the *Ascension goal itself* (not the combined Unlock+Ascension `regularShards`/
      // `mythicShards` above) needs each shard type — drives which of the two shard-location groups
      // the Ascension card offers (plan: don't recommend a mythic-only node like a Mythic-tier
      // Extremis node for a below-Mythic range, and vice versa).
      ascensionNeedsRegularShards: (ascension?.shards ?? 0) > 0,
      ascensionNeedsMythicShards: (ascension?.mythicShards ?? 0) > 0,
      onslaughtShardsPerRun,
      onslaughtShardsPerDay,
      onslaughtCurrentIsMythic,
      // Per alliance: an alliance the player never saved shows the "set your progress" prompt
      // rather than a Stone 1 placeholder yield.
      onslaughtProgressSaved: isOnslaughtProgressSaved(
        onslaughtProgress,
        alliance
      ),
      campaignShardsPerDay,
      campaignMythicShardsPerDay,
      shopShardsPerDaySelected,
      onslaughtTokens,
      shopCurrencySpend,
    }
  }, [
    params,
    alliance,
    inventoryShard?.amount,
    onslaughtProgress,
    rewards,
    onslaughtRunsPerDay,
  ])
}

/** One day's expected shard yield from a set of farm nodes at `dailyEnergy` — cheapest node first,
 *  each capped by its daily-attempts limit and then by what the day's energy affords. Mirrors the
 *  day-loop's `spendDay` without a "remaining need" cap: this is daily capacity, not demand. */
export function farmNodesDailyShards(
  nodes: readonly {
    energyCost: number
    dropRate: number
    dailyAttempts: number
  }[],
  dailyEnergy: number
): number {
  let energy = dailyEnergy
  let shards = 0
  for (const node of nodes.toSorted((a, b) => a.energyCost - b.energyCost)) {
    if (node.energyCost <= 0 || energy < node.energyCost) continue
    const affordable = Math.floor(energy / node.energyCost)
    const raids =
      node.dailyAttempts > 0
        ? Math.min(affordable, node.dailyAttempts)
        : affordable
    shards += raids * node.dropRate
    energy -= raids * node.energyCost
  }
  return shards
}

/** Aggregates each selected shop offer's contributed shards into a currency spend, grouped by
 *  currency: `ceil(contributed / rewardQty) * cost.amount`. Offers that contributed nothing (or
 *  aren't in `bySupplier`) drop out. */
export function summariseShopCurrencySpend(
  offers: readonly {
    offerId: string
    rewardQty: number
    cost: { currency: string; amount: number }
  }[],
  bySupplier: ReadonlyMap<string, number>
): { currency: string; amount: number }[] {
  const byCurrency = new Map<string, number>()
  for (const offer of offers) {
    const contributed = bySupplier.get(offer.offerId) ?? 0
    if (contributed <= 0 || offer.rewardQty <= 0) continue
    const spend = Math.ceil(contributed / offer.rewardQty) * offer.cost.amount
    byCurrency.set(
      offer.cost.currency,
      (byCurrency.get(offer.cost.currency) ?? 0) + spend
    )
  }
  return [...byCurrency].map(([currency, amount]) => ({
    currency,
    amount,
  }))
}
