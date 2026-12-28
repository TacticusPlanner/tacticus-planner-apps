import { DOW_MAP } from "@workspace/game-catalog"
import type {
  GlobalValuesStorageModel,
  ShopRewardOffer,
} from "@workspace/game-catalog"
import type { UpgradeId } from "@workspace/game-domain"

import {
  mythicShardResourceId,
  shardResourceId,
} from "../model/estimate.domain"
import type { FlatSupplier } from "../model/estimate.domain"
import { required } from "@/shared/lib"

/**
 * A selected shop offer's flat per-day supply (spec: *A selected shop source supplies a bounded,
 * expected-value per-day amount*): `perPurchase * maxPurchasesPerDay *
 * probabilityByDay[weekday]` on each weekday the offer can appear, zero otherwise — the rotating-
 * slot probability already folded in by `resolveUnitShardShopOffers`. `referenceDate` anchors the
 * engine's 0-based day index to a real UTC weekday, the same reference date passed to `estimateGoal`/
 * `estimatePlan`.
 */
export function projectShopSupply(
  offer: ShopRewardOffer,
  referenceDate: Date
): FlatSupplier {
  // A shard offer feeds the unit's (mythic) shard resource; a Mythic-material offer's reward type is
  // the upgrade id itself (add-mythic-material-shop-sources).
  const resourceId = offer.rewardType.startsWith("mythicShards_")
    ? mythicShardResourceId(offer.rewardType.slice("mythicShards_".length))
    : offer.rewardType.startsWith("shards_")
      ? shardResourceId(offer.rewardType.slice("shards_".length))
      : (offer.rewardType as UpgradeId)

  return {
    key: offer.offerId,
    resourceId,
    shop: {
      perPurchase: offer.rewardQty,
      currency: offer.cost.currency,
      cost: offer.cost.amount,
    },
    supplyOnDay: (dayIndex) => {
      const weekday = required(
        DOW_MAP[(referenceDate.getUTCDay() + dayIndex) % 7],
        "the weekday"
      )
      const probability = offer.probabilityByDay[weekday] ?? 0
      if (probability <= 0) return 0
      return offer.rewardQty * offer.maxPerDay * probability
    },
  }
}

const SECONDS_PER_DAY = 86_400

/** The Onslaught run cadence (runs per day) the estimate and the creation preview both assume: the
 *  game's Onslaught token regeneration (`86400 / wavesStaminaRegenerationTime ×
 *  wavesStaminaRegenerationAmount`, 1.5 today). A module-level selector over the one-record
 *  `global-values` dataset; undefined until it is served. */
export function toOnslaughtRunsPerDay(
  records: readonly Pick<
    GlobalValuesStorageModel,
    "wavesStaminaRegenerationTime" | "wavesStaminaRegenerationAmount"
  >[]
): number | undefined {
  const values = records[0]
  if (!values) return undefined
  return (
    (SECONDS_PER_DAY / values.wavesStaminaRegenerationTime) *
    values.wavesStaminaRegenerationAmount
  )
}

/** A shop offer's expected supply (shards, or items for a Mythic material) averaged to a per-day
 *  rate — its expected purchasable amount on each weekday it can appear (`rewardQty * maxPerDay * probabilityByDay[weekday]`)
 *  summed over the week and divided by 7. Used to show every source group's yield in one
 *  comparable "shards/day" unit in the goal-creation picker
 *  (align-acquisition-source-yield-estimates); weekday-anchor-independent, unlike
 *  `projectShopSupply`'s per-day function. */
export function shopOfferPerDay(offer: ShopRewardOffer): number {
  const weekly = offer.days.reduce((total, weekday) => {
    const probability = offer.probabilityByDay[weekday] ?? 0
    if (probability <= 0) return total
    return total + offer.rewardQty * offer.maxPerDay * probability
  }, 0)
  return weekly / 7
}

/**
 * A selected Onslaught source's flat per-day shard supply (spec: *A selected Onslaught source
 * supplies its per-run shard yield*) — a constant `avgShardsPerRun * runsPerDay` every day,
 * consuming no daily energy, at the game's Onslaught run cadence (`runsPerDay`, see
 * `toOnslaughtRunsPerDay`). `afterGoalId` names the Unlock goal a locked unit waits for.
 */
export function projectOnslaughtSupply({
  entityId,
  isMythic,
  avgShardsPerRun,
  runsPerDay,
  afterGoalId,
}: {
  entityId: string
  isMythic: boolean
  avgShardsPerRun: number
  runsPerDay: number
  afterGoalId?: string
}): FlatSupplier {
  const supply = Math.max(0, avgShardsPerRun) * runsPerDay
  return {
    key: isMythic ? "onslaught:mythic" : "onslaught:regular",
    resourceId: isMythic
      ? mythicShardResourceId(entityId)
      : shardResourceId(entityId),
    supplyOnDay: () => supply,
    shardsPerRun: avgShardsPerRun,
    ...(afterGoalId === undefined ? {} : { afterGoalId }),
  }
}

/** Projected Onslaught tokens (runs) from what each Onslaught supplier supplied (V1 `oTokensTotal`:
 *  shards from Onslaught over the shards per run, rounded up); 0 when none contributed. */
export function onslaughtTokensFromSupply(
  bySupplier: ReadonlyMap<string, number>,
  suppliers: readonly FlatSupplier[] | undefined
): number {
  let tokens = 0
  for (const supplier of suppliers ?? []) {
    const supplied = bySupplier.get(supplier.key) ?? 0
    if (
      supplier.shardsPerRun !== undefined &&
      supplier.shardsPerRun > 0 &&
      supplied > 0
    ) {
      tokens += Math.ceil(supplied / supplier.shardsPerRun)
    }
  }
  return tokens
}

/** Projected shop currency spent, by currency id, from what each shop supplier supplied (expected
 *  purchases = supplied amount over amount per purchase, times the offer's cost); empty when no shop
 *  offer contributed. Unrounded — consumers round once for display. */
export function shopSpendFromSupply(
  bySupplier: ReadonlyMap<string, number>,
  suppliers: readonly FlatSupplier[] | undefined
): Map<string, number> {
  const spend = new Map<string, number>()
  for (const supplier of suppliers ?? []) {
    const supplied = bySupplier.get(supplier.key) ?? 0
    if (!supplier.shop || supplied <= 0) continue
    const amount = (supplied / supplier.shop.perPurchase) * supplier.shop.cost
    spend.set(
      supplier.shop.currency,
      (spend.get(supplier.shop.currency) ?? 0) + amount
    )
  }
  return spend
}
