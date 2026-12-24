import { useMemo, useState } from "react"

import type {
  CharacterStorageModel,
  ShopShardOffer,
  UnlockShardCostStorageModel,
} from "@workspace/game-catalog"
import type { FarmLocation } from "@/shared/lib"

import type { estimateGoal } from "@/entities/goal-farming"
import { dropRate, estimateRemainingShardEnergy } from "@/entities/goal-farming"
import type { GoalAcquisitionPlan } from "./acquisition-plan"

/** The id of `locations`' lowest expected-energy-per-shard node (`battle.energyCost / dropRate`,
 *  the same per-item economics `GoalShardLocationsField`'s own per-location figure uses), or
 *  `undefined` when none price out (missing battle data, or a location with a zero drop rate) or the
 *  planning settings leave them all out: a default never picks a node the player ruled out. */
function cheapestLocationId(
  locations: readonly FarmLocation[],
  battlesById: Parameters<typeof estimateGoal>[0]["battlesById"]
): string | undefined {
  let bestId: string | undefined
  let bestEnergy = Number.POSITIVE_INFINITY
  for (const location of locations) {
    if (location.excluded) continue
    const battle = battlesById.get(location.battleId)
    const rate = dropRate(location)
    if (!battle || battle.energyCost <= 0 || rate <= 0) continue
    const energyPerShard = battle.energyCost / rate
    if (energyPerShard < bestEnergy) {
      bestEnergy = energyPerShard
      bestId = location.battleId
    }
  }
  return bestId
}

/** The default campaign-node selection for a fresh (never manually touched) entity: the lowest
 *  expected-energy-per-shard node of each type present, so an estimate is visible without the user
 *  picking anything first — mirrors the campaign-only default this control replaces (spec: *Default
 *  selection preserves campaign-only estimates*). */
function defaultLocationIds(
  regularShardLocations: readonly FarmLocation[],
  mythicShardLocations: readonly FarmLocation[],
  battlesById: Parameters<typeof estimateGoal>[0]["battlesById"]
): string[] {
  return [
    cheapestLocationId(regularShardLocations, battlesById),
    cheapestLocationId(mythicShardLocations, battlesById),
  ].filter((id): id is string => id != null)
}

/** A previously-saved selection to seed the control from (Edit goal dialog — spec: *Goal created
 *  before this control existed* / round-trip through edit). Absent means "fresh goal", which uses
 *  the campaign-only lowest-energy default instead of an empty selection. */
export type AcquisitionSourceSeed = {
  campaignEnabled: boolean
  regularBattleIds: string[]
  mythicBattleIds: string[]
  onslaughtEnabled: boolean
  shopOfferIds: string[]
}

/**
 * The Unlock/Ascension acquisition-source selection (plan: Campaigns/Onslaught/Shops picker,
 * tacticus-planner-apps#103) — which top-level groups are selected, which of the unit's campaign
 * shard-farm nodes are checked (split by type, mythic-vs-regular filtering unchanged from before this
 * control existed), and which of the unit's resolved shop offers (`shopOffers`, from
 * `useUnitShopShardSupply`) are checked. Replaces `useShardLocationSelection` — every campaign-node
 * concern it owned (default selection, per-type split, the Unlock "energy for remaining shards" line)
 * is preserved verbatim; Onslaught/Shops are new. Derives one canonical `GoalAcquisitionPlan` (D4) that
 * both the picker UI and the farming estimate read from.
 */
export function useAcquisitionSourceSelection(params: {
  entityType: "Character" | "Mow"
  entityId: string | undefined
  charactersById: ReadonlyMap<string, CharacterStorageModel> | undefined
  unlockShardCostsById:
    ReadonlyMap<string, UnlockShardCostStorageModel> | undefined
  lockedShards: number | undefined
  battlesById: Parameters<typeof estimateGoal>[0]["battlesById"]
  dailyEnergy: number
  /** The unit's resolved shop shard offers (any subset may currently be selected) — `undefined`
   *  while still loading. A selection made before this resolves is preserved (spec: *selection
   *  retained during data load*), since selection state is plain ids, not offer objects. */
  shopOffers?: readonly ShopShardOffer[]
  /** Seeds the initial selection from a previously-saved goal (edit sheet). Omit for a fresh goal. */
  seed?: AcquisitionSourceSeed | null
  /** Whether the Onslaught group starts selected when there's no seed and no explicit toggle yet.
   *  Create passes `true` for a Character (matching V1, where new ascension goals farmed both
   *  campaigns and Onslaught); the edit sheet leaves it off so a goal predating the picker isn't
   *  silently switched to Onslaught farming. Read live, so switching the entity type follows it. */
  defaultOnslaughtEnabled?: boolean
  /** Whether a unit no campaign node drops regular shards for (e.g. Kariyan, Guild War shop only)
   *  starts with the Shops group selected and its regular offers checked, when there's no seed and
   *  no explicit toggle yet — otherwise its goal reads "No accessible farming location" until the
   *  user finds the Shops group (UserJot REQ-291). Create passes `true`; the edit sheet leaves it
   *  off so a saved goal's sources are never switched behind the user's back. */
  defaultShopsWhenNoCampaign?: boolean
}) {
  const defaultOnslaughtEnabled = params.defaultOnslaughtEnabled ?? false
  const characterView =
    params.entityType === "Character" && params.entityId
      ? params.charactersById?.get(params.entityId)
      : undefined

  const regularShardLocations = useMemo(
    (): FarmLocation[] =>
      characterView?.shardLocations.filter((location) => !location.isMythic) ??
      [],
    [characterView]
  )
  const mythicShardLocations = useMemo(
    (): FarmLocation[] =>
      characterView?.shardLocations.filter((location) => location.isMythic) ??
      [],
    [characterView]
  )

  // `null` means "no explicit user edit yet for this entity" — `shardLocationIds` below then reads
  // the live default instead, unless a seed was given (edit sheet), in which case that becomes the
  // starting selection. Reset back to `null` by `reset()` (entity switch, "create another").
  const [manualSelection, setManualSelection] = useState<string[] | null>(() =>
    params.seed
      ? [...params.seed.regularBattleIds, ...params.seed.mythicBattleIds]
      : null
  )
  const [campaignEnabled, setCampaignEnabled] = useState(
    () => params.seed?.campaignEnabled ?? true
  )
  // `null` means "not toggled yet" — falls back to `defaultOnslaughtEnabled`.
  const [onslaughtChoice, setOnslaughtEnabled] = useState<boolean | null>(
    () => params.seed?.onslaughtEnabled ?? null
  )
  const onslaughtEnabled = onslaughtChoice ?? defaultOnslaughtEnabled
  // `null` means "not toggled yet" — falls back to `defaultShopsEnabled` below.
  const [shopsChoice, setShopsEnabled] = useState<boolean | null>(() =>
    params.seed ? params.seed.shopOfferIds.length > 0 : null
  )
  const [manualShopOfferIds, setManualShopOfferIds] = useState<string[] | null>(
    () => params.seed?.shopOfferIds ?? null
  )

  const defaultShardLocationIds = useMemo(
    () =>
      defaultLocationIds(
        regularShardLocations,
        mythicShardLocations,
        params.battlesById
      ),
    [regularShardLocations, mythicShardLocations, params.battlesById]
  )
  const shardLocationIds = manualSelection ?? defaultShardLocationIds

  // The offers a fresh goal starts with: every regular-shard offer, but only for a unit that has no
  // regular campaign node its settings allow (`defaultShopsWhenNoCampaign`). Mythic offers stay unchecked, as
  // the picker shows them only when the range needs mythic shards. Read live, so it follows the
  // shops dataset finishing its load and an entity switch.
  const defaultShopOfferIds = useMemo(
    () =>
      params.defaultShopsWhenNoCampaign &&
      regularShardLocations.every((location) => location.excluded)
        ? (params.shopOffers ?? [])
            .filter((offer) => !offer.isMythic)
            .map((offer) => offer.offerId)
        : [],
    [
      params.defaultShopsWhenNoCampaign,
      regularShardLocations,
      params.shopOffers,
    ]
  )
  const defaultShopsEnabled = defaultShopOfferIds.length > 0
  const shopsEnabled = shopsChoice ?? defaultShopsEnabled

  const toggleShardLocation = (battleId: string, enabled: boolean) => {
    setManualSelection((current) => {
      const base = current ?? defaultShardLocationIds
      return enabled
        ? [...base, battleId]
        : base.filter((id) => id !== battleId)
    })
  }

  const selectedShopOfferIds = useMemo(
    () => manualShopOfferIds ?? defaultShopOfferIds,
    [manualShopOfferIds, defaultShopOfferIds]
  )
  const toggleShopOffer = (offerId: string, enabled: boolean) => {
    // Checking an offer implies the Shops group itself — otherwise a checked offer with the
    // group still off is silently excluded from the plan with no visual cue why (the group
    // starts unselected, unlike Campaigns, which defaults to enabled).
    if (enabled) setShopsEnabled(true)
    setManualShopOfferIds((current) => {
      const base = current ?? defaultShopOfferIds
      return enabled ? [...base, offerId] : base.filter((id) => id !== offerId)
    })
  }

  /** Replaces the current selection with `seed`'s (or the fresh-goal default when `null`) —
   *  imperative, for a caller-driven re-seed rather than a lazy initial value (edit sheet: re-seed
   *  from the goal's saved config each time the user enters edit mode, since the hook instance
   *  there is long-lived across `view`/`edit` toggles rather than remounted per goal). */
  const reseed = (nextSeed: AcquisitionSourceSeed | null) => {
    setManualSelection(
      nextSeed
        ? [...nextSeed.regularBattleIds, ...nextSeed.mythicBattleIds]
        : null
    )
    setCampaignEnabled(nextSeed?.campaignEnabled ?? true)
    setOnslaughtEnabled(nextSeed?.onslaughtEnabled ?? null)
    setShopsEnabled(nextSeed ? nextSeed.shopOfferIds.length > 0 : null)
    setManualShopOfferIds(nextSeed?.shopOfferIds ?? null)
  }

  const reset = () => reseed(null)

  const selectedRegularShardLocationIds = useMemo(() => {
    const regularIds = new Set<string>(
      regularShardLocations.map((location) => location.battleId)
    )
    return shardLocationIds.filter((id) => regularIds.has(id))
  }, [shardLocationIds, regularShardLocations])
  const selectedMythicShardLocationIds = useMemo(() => {
    const mythicIds = new Set<string>(
      mythicShardLocations.map((location) => location.battleId)
    )
    return shardLocationIds.filter((id) => mythicIds.has(id))
  }, [shardLocationIds, mythicShardLocations])

  const selectedShopOffers = useMemo(
    () =>
      (params.shopOffers ?? []).filter((offer) =>
        selectedShopOfferIds.includes(offer.offerId)
      ),
    [params.shopOffers, selectedShopOfferIds]
  )

  // The plan a null seed resolves to (cheapest-node Campaigns, plus Onslaught when
  // `defaultOnslaughtEnabled` and Shops when `defaultShopsWhenNoCampaign` applies, no manual edits) — exposed so a caller can tell "untouched since seeding" apart from "user made an empty
  // selection" without re-deriving the same default-node logic itself (the Edit goal dialog's
  // dirty check).
  const defaultRegularShardLocationIds = useMemo(() => {
    const regularIds = new Set<string>(
      regularShardLocations.map((location) => location.battleId)
    )
    return defaultShardLocationIds.filter((id) => regularIds.has(id))
  }, [defaultShardLocationIds, regularShardLocations])
  const defaultMythicShardLocationIds = useMemo(() => {
    const mythicIds = new Set<string>(
      mythicShardLocations.map((location) => location.battleId)
    )
    return defaultShardLocationIds.filter((id) => mythicIds.has(id))
  }, [defaultShardLocationIds, mythicShardLocations])
  const defaultPlan: GoalAcquisitionPlan = useMemo(
    () => ({
      campaign: {
        enabled: true,
        regularBattleIds: defaultRegularShardLocationIds,
        mythicBattleIds: defaultMythicShardLocationIds,
      },
      onslaught: { enabled: defaultOnslaughtEnabled },
      shops: {
        enabled: defaultShopsEnabled,
        offers: (params.shopOffers ?? []).filter((offer) =>
          defaultShopOfferIds.includes(offer.offerId)
        ),
      },
    }),
    [
      defaultRegularShardLocationIds,
      defaultMythicShardLocationIds,
      defaultOnslaughtEnabled,
      defaultShopsEnabled,
      defaultShopOfferIds,
      params.shopOffers,
    ]
  )

  const plan: GoalAcquisitionPlan = useMemo(
    () => ({
      campaign: {
        enabled: campaignEnabled,
        regularBattleIds: selectedRegularShardLocationIds,
        mythicBattleIds: selectedMythicShardLocationIds,
      },
      onslaught: { enabled: onslaughtEnabled },
      shops: { enabled: shopsEnabled, offers: selectedShopOffers },
    }),
    [
      campaignEnabled,
      selectedRegularShardLocationIds,
      selectedMythicShardLocationIds,
      onslaughtEnabled,
      shopsEnabled,
      selectedShopOffers,
    ]
  )

  // "X out of Y shards required to unlock at R" + the energy to farm the remainder from the
  // selected shard locations (plan: Unlock resources-needed format) — Character only, and only once
  // the catalog's per-rarity unlock-shard table has loaded. Regular shards only, matching
  // `unlockResourceNeed`'s always-zero mythicShards for Unlock. Unaffected by campaign/Onslaught/Shops
  // group toggles — it's a campaign-only farming-time figure, unchanged from before this control.
  const unlockRequirement = useMemo(() => {
    if (params.entityType !== "Character" || !params.entityId) return null
    const rarity = characterView?.initialRarity
    const totalShards = rarity
      ? params.unlockShardCostsById?.get(rarity)?.shards
      : 0
    if (!rarity || totalShards === undefined || totalShards === 0) return null

    const ownedShards = params.lockedShards ?? 0
    const remainingShards = Math.max(0, totalShards - ownedShards)
    const energyEstimate =
      selectedRegularShardLocationIds.length > 0
        ? estimateRemainingShardEnergy({
            entityId: params.entityId,
            remainingShards,
            shardLocations: regularShardLocations,
            battlesById: params.battlesById,
            farmingLocationIds: selectedRegularShardLocationIds,
            dailyEnergy: params.dailyEnergy,
          })
        : null

    return { ownedShards, totalShards, rarity, energyEstimate }
  }, [
    params.entityType,
    params.entityId,
    characterView,
    params.unlockShardCostsById,
    params.lockedShards,
    params.battlesById,
    regularShardLocations,
    selectedRegularShardLocationIds,
    params.dailyEnergy,
  ])

  return {
    // Campaign node selection (ported from useShardLocationSelection).
    shardLocationIds,
    toggleShardLocation,
    regularShardLocations,
    mythicShardLocations,
    selectedRegularShardLocationIds,
    selectedMythicShardLocationIds,
    unlockRequirement,
    // Group enable/disable.
    campaignEnabled,
    setCampaignEnabled,
    onslaughtEnabled,
    setOnslaughtEnabled,
    shopsEnabled,
    setShopsEnabled,
    // Shop offer selection.
    selectedShopOfferIds,
    toggleShopOffer,
    // Canonical plan + reset/reseed.
    plan,
    defaultPlan,
    reset,
    reseed,
  }
}
