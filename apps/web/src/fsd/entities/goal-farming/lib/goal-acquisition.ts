import type {
  CharacterStorageModel,
  GameCatalogShop,
  MowStorageModel,
  OnslaughtRewardStorageModel,
  ShopRewardOffer,
} from "@workspace/game-catalog"
import {
  isUncraftableMythicUpgrade,
  resolveMythicMaterialShopOffers,
  resolveUnitShardShopOffers,
} from "@workspace/game-catalog"
import { progressionStarsIndex } from "@workspace/game-domain"
import type { Progression, Rarity, UpgradeId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import type {
  AcquisitionSource,
  GoalDetail,
} from "@/entities/goal/@x/goal-farming"
import {
  onslaughtReward,
  progressForAlliance,
} from "@/entities/player-data-override/@x/goal-farming"
import type { OnslaughtProgress } from "@/entities/player-data-override/@x/goal-farming"

import {
  effectiveStartProgression,
  progressionRarityOf,
  regularOnslaughtYield,
} from "./onslaught-yield"
import { NO_CAMPAIGN_NODES } from "./estimate-blocked"
import { projectOnslaughtSupply, projectShopSupply } from "./shop-supply"
import { shardResourceId } from "../model/estimate.domain"
import type {
  FlatSupplier,
  ShardResourceId,
  UpgradeNeed,
} from "../model/estimate.domain"

type PlayerCharacter = PlayerDataChunkDto<"characters">[number]
type PlayerMow = PlayerDataChunkDto<"mows">[number]

export function isMowDetail(detail: GoalDetail) {
  return detail.entityType === "Mow"
}

/** A unit the player hasn't unlocked yet, and the plan's Unlock goal that will unlock it.
 *  `goalId` is undefined when nothing in the plan says when that happens. */
export type PendingUnlock = { goalId: string | undefined }

/** The plan's Unlock goal of each unit that has one, for `pendingUnlockOf`. */
export function unlockGoalIdsByUnit(
  details: Iterable<Pick<GoalDetail, "goalId" | "goalType" | "entityId">>
): ReadonlyMap<string, string> {
  const goalIds = new Map<string, string>()
  for (const { goalId, goalType, entityId } of details) {
    if (goalType === "Unlock") goalIds.set(entityId, goalId)
  }
  return goalIds
}

/** Whether `detail`'s unit is still locked, and what unlocks it; null once it is in the roster. A
 *  Machine of War's Unlock goal isn't costed (`unlockResourceNeed`), so it gives no unlock day. */
export function pendingUnlockOf(
  detail: GoalDetail,
  params: {
    playerCharacterById: ReadonlyMap<string, PlayerCharacter | undefined>
    playerMowById: ReadonlyMap<string, PlayerMow | undefined>
    unlockGoalIdByUnit: ReadonlyMap<string, string>
  }
): PendingUnlock | null {
  if (isMowDetail(detail)) {
    return params.playerMowById.get(detail.entityId)
      ? null
      : { goalId: undefined }
  }
  return params.playerCharacterById.get(detail.entityId)
    ? null
    : { goalId: params.unlockGoalIdByUnit.get(detail.entityId) }
}

/** Goal kinds whose Mythic upgrade-material needs can draw on shop offers
 *  (add-mythic-material-shop-sources). */
function takesMythicMaterialSources(detail: GoalDetail) {
  return (
    (detail.goalType === "Rank" && !isMowDetail(detail)) ||
    detail.goalType === "Upgrade" ||
    (detail.goalType === "Ability" && isMowDetail(detail))
  )
}

/** The served upgrades by id, as far as telling a shop-only Mythic material apart needs. */
export type MythicMaterialCatalog = ReadonlyMap<
  UpgradeId,
  Parameters<typeof isUncraftableMythicUpgrade>[0]
>

/** The needed ids that are a shop-only (uncraftable) Mythic upgrade material. */
export function neededMythicMaterialIds(
  needIds: readonly string[],
  upgradesById: MythicMaterialCatalog
) {
  return [...new Set(needIds)].filter((id) => {
    const upgrade = upgradesById.get(id as UpgradeId)
    return upgrade !== undefined && isUncraftableMythicUpgrade(upgrade)
  })
}

/** The roster's stars by unit id, for shop lock resolution (the Crusade shop's Mythic-material offers
 *  are gated on owning a blue-star unit). */
export function rosterStarsByUnitId(
  units: Iterable<{ unitId: string; progressionIndex: string } | undefined>
) {
  const starsByUnitId: Record<string, number> = {}
  for (const unit of units) {
    if (unit)
      starsByUnitId[unit.unitId] = progressionStarsIndex(
        unit.progressionIndex as Progression
      )
  }
  return starsByUnitId
}

/**
 * The Mythic-material shop offers a goal uses: every available offer of each needed material when the
 * goal has no saved selection (`acquisitionSources` null — the default, never persisted), otherwise only
 * the offers its `Shop` entry names (an empty entry opts out).
 */
export function selectMythicMaterialOffers(
  acquisitionSources: readonly AcquisitionSource[] | null,
  offers: readonly ShopRewardOffer[]
) {
  if (!acquisitionSources) return [...offers]
  const ids =
    acquisitionSources.find((source) => source.kind === "Shop")?.ids ?? []
  return offers.filter((offer) => ids.includes(offer.offerId))
}

// No reward row for the player's sector/tier → Onslaught supplies nothing, so it costs no tokens
// here and contributes no flat supply below (spec: *A selected Onslaught source supplies its per-run
// shard yield*, missing-row scenario).
function tokensFor(
  shards: number,
  reward: { min: number; max: number } | undefined
) {
  if (!reward || shards <= 0) return 0
  return Math.ceil(shards / ((reward.min + reward.max) / 2))
}

/**
 * A goal's selected acquisition sources (tacticus-planner-apps#103), resolved into the flat
 * suppliers (Onslaught/Shop) and Campaign gating `estimatePlan`'s shared day-loop needs, plus the
 * Onslaught-token delta this goal contributes. Shared by every estimate consumer that needs to
 * fold a goal's persisted `acquisitionSources` into its farming demand — Insights
 * (`plan-insights-calc.ts`) and Today/Raids Plan (`daily-raids-calc.ts`) — so a shop/Onslaught
 * source reduces the derived campaign demand identically everywhere (spec: *Shared estimate
 * consumers use the same derived demand*). Lives in this feature (rather than under either
 * consumer's own `pages/` slice) since FSD forbids one page importing another page's internals.
 */
export function computeGoalAcquisition(params: {
  detail: GoalDetail
  /** `upgrades` are the goal's farmable base-material needs; only Mythic-material ones matter here. */
  need: {
    /** The farmable regular-shard resource, when the unit has campaign shard nodes (Characters only;
     *  `ResourceNeed.shardId`). */
    shardId?: ShardResourceId | null
    shards: number
    /** `shards` split by the rarity they are farmed at (`ResourceNeed.shardsByRarity`); without it
     *  every shard is farmed at the goal's effective start rarity. */
    shardsByRarity?: Partial<Record<Rarity, number>>
    mythicShards: number
    upgrades?: readonly { id: string }[]
  }
  upgradesById: MythicMaterialCatalog
  mowsById: ReadonlyMap<string, MowStorageModel>
  charactersById: ReadonlyMap<string, CharacterStorageModel>
  playerCharacterById: ReadonlyMap<string, PlayerCharacter | undefined>
  playerMowById: ReadonlyMap<string, PlayerMow | undefined>
  /** Set while the goal's unit is locked (`pendingUnlockOf`), null once it is owned. Onslaught needs
   *  the unit deployed, so it supplies a locked one only after its Unlock goal, or not at all when no
   *  goal gives an unlock day. */
  pendingUnlock: PendingUnlock | null
  onslaughtProgress?: OnslaughtProgress
  onslaughtRewards?: readonly OnslaughtRewardStorageModel[]
  /** The game's Onslaught runs per day; without it (global-values not served) no Onslaught supply
   *  enters the estimate, as without the rewards table. */
  onslaughtRunsPerDay?: number
  shops?: readonly GameCatalogShop[]
  referenceDate: Date
}): {
  /** The nodes the goal may farm (`GoalNeed.farmingLocationIds`): its Campaign source's for an Unlock
   *  or Ascension goal (`NO_CAMPAIGN_NODES` with that source off), else its own pinned nodes. */
  farmingLocationIds: readonly string[] | undefined
  campaignShardsEnabled: boolean
  flatSuppliers: FlatSupplier[]
  /** The selected shop offers behind `flatSuppliers` (same `offerId` as each supplier's key), so a
   *  consumer can show their cost and shop without re-resolving. */
  shopOffers: ShopRewardOffer[]
  onslaughtTokensDelta: number
  /** The goal's Mythic shard demand for the shared day-loop, set only when a Mythic Onslaught
   *  supplier covers it (spec: *Onslaught tokens are shared across goals in priority order*) — a
   *  consumer adds it to the goal's needs beside the regular shard need. Without Onslaught, Mythic
   *  shards stay count-only here, as before. */
  mythicShardNeed?: UpgradeNeed
  /** The goal's regular shard demand for the shared day-loop: a Character's `shardId` need, or a
   *  Machine of War's shards when a selected source (Onslaught, a shop offer) supplies them. A MoW
   *  has no campaign shard nodes, so without such a source its shards stay count-only. */
  shardNeed?: UpgradeNeed
} {
  const { detail, need, pendingUnlock } = params

  // Unlock/Ascension's selected acquisition sources (tacticus-planner-apps#103) — `null`/absent (a
  // goal predating this control, or any other goal type) reads as unrestricted campaign, no
  // Onslaught, no shop, matching the picker's own fromGoalConfig default.
  const acquisitionSources =
    detail.goalType === "Unlock" || detail.goalType === "Ascension"
      ? detail.config.acquisitionSources
      : null
  const campaignSource = acquisitionSources?.find(
    (source) => source.kind === "Campaign"
  )
  const onslaughtSource = acquisitionSources?.find(
    (source) => source.kind === "Onslaught"
  )
  const shopSource = acquisitionSources?.find(
    (source) => source.kind === "Shop"
  )
  const campaignShardsEnabled = acquisitionSources ? !!campaignSource : true
  const flatSuppliers: FlatSupplier[] = []
  const shopOffers: ShopRewardOffer[] = []
  let onslaughtTokensDelta = 0
  let mythicShardNeed: UpgradeNeed | undefined

  // An alliance the player never saved supplies nothing (no silent Stone 1 yield).
  const onslaughtEntity = isMowDetail(detail)
    ? params.mowsById.get(detail.entityId)
    : params.charactersById.get(detail.entityId)
  const allianceProgress =
    onslaughtSource && params.onslaughtProgress
      ? progressForAlliance(
          params.onslaughtProgress,
          onslaughtEntity?.alliance ?? "Imperial"
        )
      : undefined

  if (
    detail.goalType === "Ascension" &&
    detail.config.progression &&
    allianceProgress &&
    (!pendingUnlock || pendingUnlock.goalId !== undefined)
  ) {
    const currentProgression = isMowDetail(detail)
      ? params.playerMowById.get(detail.entityId)?.progressionIndex
      : params.playerCharacterById.get(detail.entityId)?.progressionIndex
    // Each run pays the row of the rarity the unit has when it runs, so the remaining shards are
    // priced per farming rarity; a chained goal starts from its own start, not the roster (apps#946).
    const regularYield = regularOnslaughtYield({
      shards: need.shards,
      shardsByRarity: need.shardsByRarity,
      fallbackRarity: progressionRarityOf(
        effectiveStartProgression(
          detail.config.progression.start,
          currentProgression
        )
      ),
      rewardFor: (key) =>
        onslaughtReward(
          params.onslaughtRewards ?? [],
          allianceProgress.sector,
          allianceProgress.tier,
          key
        ),
    })
    const mythicReward = onslaughtReward(
      params.onslaughtRewards ?? [],
      allianceProgress.sector,
      allianceProgress.tier,
      "Mythic"
    )
    onslaughtTokensDelta += regularYield?.tokens ?? 0
    onslaughtTokensDelta += tokensFor(need.mythicShards, mythicReward)
    if (regularYield && params.onslaughtRunsPerDay !== undefined) {
      flatSuppliers.push(
        projectOnslaughtSupply({
          entityId: detail.entityId,
          isMythic: false,
          avgShardsPerRun: regularYield.avgShardsPerRun,
          runsPerDay: params.onslaughtRunsPerDay,
          afterGoalId: pendingUnlock?.goalId,
        })
      )
    }
    // Mythic shards enter the day-loop only through Onslaught, so their runs come out of the same
    // shared token pool as the regular ones (campaign Mythic nodes stay outside this consumer's
    // farm-location set).
    if (
      need.mythicShards > 0 &&
      mythicReward &&
      params.onslaughtRunsPerDay !== undefined
    ) {
      const supplier = projectOnslaughtSupply({
        entityId: detail.entityId,
        isMythic: true,
        avgShardsPerRun: (mythicReward.min + mythicReward.max) / 2,
        runsPerDay: params.onslaughtRunsPerDay,
        afterGoalId: pendingUnlock?.goalId,
      })
      flatSuppliers.push(supplier)
      mythicShardNeed = { id: supplier.resourceId, count: need.mythicShards }
    }
  }

  if (shopSource && params.shops && params.shops.length > 0) {
    const offers = resolveUnitShardShopOffers(params.shops, detail.entityId)
    for (const offer of offers) {
      // A selected mythic Shop offer feeds the day-loop only when Onslaught already put the goal's
      // mythic shard demand there (`mythicShardNeed`); otherwise mythic shards stay count-only.
      if (offer.isMythic && !mythicShardNeed) continue
      if (!shopSource.ids.includes(offer.offerId)) continue
      flatSuppliers.push(projectShopSupply(offer, params.referenceDate))
      shopOffers.push(offer)
    }
  }

  if (
    takesMythicMaterialSources(detail) &&
    params.shops &&
    params.shops.length > 0
  ) {
    const materialIds = neededMythicMaterialIds(
      (need.upgrades ?? []).map((upgrade) => upgrade.id),
      params.upgradesById
    )
    if (materialIds.length > 0) {
      const offers = resolveMythicMaterialShopOffers(
        params.shops,
        materialIds,
        {
          lockContext: {
            starsByUnitId: rosterStarsByUnitId([
              ...params.playerCharacterById.values(),
              ...params.playerMowById.values(),
            ]),
          },
          now: params.referenceDate.getTime(),
        }
      )
      for (const offer of selectMythicMaterialOffers(
        detail.config.acquisitionSources,
        offers
      )) {
        flatSuppliers.push(projectShopSupply(offer, params.referenceDate))
        shopOffers.push(offer)
      }
    }
  }

  return {
    farmingLocationIds: acquisitionSources
      ? (campaignSource?.ids ?? NO_CAMPAIGN_NODES)
      : (detail.config.farmingLocationIds ?? undefined),
    campaignShardsEnabled,
    flatSuppliers,
    shopOffers,
    onslaughtTokensDelta,
    mythicShardNeed,
    shardNeed: regularShardNeed(detail, need, flatSuppliers),
  }
}

/** See `computeGoalAcquisition`'s `shardNeed`. */
function regularShardNeed(
  detail: GoalDetail,
  need: { shardId?: ShardResourceId | null; shards: number },
  flatSuppliers: readonly FlatSupplier[]
): UpgradeNeed | undefined {
  if (need.shardId) {
    return need.shards > 0 || flatSuppliers.length > 0
      ? { id: need.shardId, count: need.shards }
      : undefined
  }
  if (!isMowDetail(detail) || need.shards <= 0) return undefined
  const id = shardResourceId(detail.entityId)
  return flatSuppliers.some((supplier) => supplier.resourceId === id)
    ? { id, count: need.shards }
    : undefined
}
