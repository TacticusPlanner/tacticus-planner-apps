import type {
  AscensionCostStorageModel,
  CharacterStorageModel,
  GameCatalogShop,
  OnslaughtRewardStorageModel,
  UnlockShardCostStorageModel,
} from "@workspace/game-catalog"
import {
  firstProgression,
  progressionIndex,
  progressionOrder,
  progressionRarity,
  rankIndex,
} from "@workspace/game-domain"
import type {
  Progression,
  Rank,
  UnitId,
  UpgradeId,
} from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import type { CombinedGoalSpec, GoalDetail } from "@/entities/goal"
import type { LegendaryEventRosterUnit } from "@/entities/legendary-event"
import { progressForAlliance } from "@/entities/player-data-override"
import type { OnslaughtProgress } from "@/entities/player-data-override"
import {
  calculateGoalFarmingStages,
  calculateGoalResourceNeed,
  computeGoalAcquisition,
  createCraftedInventoryPool,
  createUnitCoverage,
  dropRate,
  estimatePlan,
} from "@/entities/goal-farming"
import type {
  EstimateOutcome,
  EstimateResourceId,
  EstimateUpgrade,
  FarmingCharacter,
  FarmingUpgrade,
  GoalNeed,
  UpgradeNeed,
} from "@/entities/goal-farming"
import { compareCodeUnits, localToday } from "@/shared/lib"

type PlayerCharacter = PlayerDataChunkDto<"characters">[number]
type InventoryShard = PlayerDataChunkDto<"inventory-shards">[number]
type EstimateParams = Parameters<typeof estimatePlan>[0]

export interface UpgradeChainRequest {
  /** Character snowprint id. */
  unitId: string
  /** The unit's synced roster record; undefined when not owned (the chain then starts with Unlock). */
  from: LegendaryEventRosterUnit | undefined
  /** Target progression (Ascension goal end), when the chain ascends. */
  progressionEnd?: Progression
  /** Target rank (Rank goal end, 0 applied upgrades), when the chain ranks up. */
  rankEnd?: Rank
}

/** `null` means the chain is blocked (a need with no farmable source) or cannot be estimated. */
type FarmingDays = { days: number; date: string } | null

/** The memoized estimate, plus the alliances whose chains it blocked because they needed Mythic
 *  shards and the account has no saved Onslaught sector for that alliance (so the wizard can ask
 *  the player to set one), and the units it blocked only because "Raidable only" leaves out every
 *  reached battle that drops a material they need. Both sets grow as the search estimates chains. */
export type FarmingDaysEstimator = ((
  request: UpgradeChainRequest
) => FarmingDays) & {
  missingOnslaughtAlliances: ReadonlySet<string>
  manualOnlyUnitIds: ReadonlySet<string>
}

/** The catalog and account inputs the estimator costs a chain against. */
export interface FarmingDaysInputs {
  charactersById: ReadonlyMap<string, CharacterStorageModel>
  getCharacter: (unitId: UnitId) => FarmingCharacter | undefined
  upgradesById: ReadonlyMap<UpgradeId, FarmingUpgrade>
  /** Only the account's eligible (farmable) campaign nodes. */
  battlesById: EstimateParams["battlesById"]
  /** The reached battles "Raidable only" leaves out of `battlesById`; none while it is off. */
  leftOutBattlesById?: EstimateParams["battlesById"]
  ascensionCostsById: ReadonlyMap<string, AscensionCostStorageModel>
  unlockShardCostsById: ReadonlyMap<string, UnlockShardCostStorageModel>
  /** Daily-shop dataset: a Rank goal's Mythic materials draw on every available offer (the
   *  goals page's default when no source is saved). */
  shops?: readonly GameCatalogShop[]
  playerCharacterById: ReadonlyMap<string, PlayerCharacter>
  inventoryShardById: ReadonlyMap<string, InventoryShard>
  inventoryUpgrades: readonly { upgradeId: string; amount: number }[]
  dailyEnergy: number
  /** The account's saved Onslaught sectors, the rewards table and the game's runs per day: the
   *  only source of Mythic shards the estimate farms. Without all three, a chain that still needs
   *  Mythic shards is blocked rather than estimated as if it had them. */
  onslaughtProgress?: OnslaughtProgress
  onslaughtRewards?: readonly OnslaughtRewardStorageModel[]
  onslaughtRunsPerDay?: number
  referenceDate?: Date
}

/**
 * The goals a wizard upgrade chain creates, in the shape `createCombinedGoals` sends: Unlock when
 * the unit is not owned, Ascension when `progressionEnd` is above the start, Rank when `rankEnd` is
 * above the current rank. Each spec depends on the earlier ones of the chain (mirrors the goals
 * page's `buildCombinedGoalSpecs`). `unlockProgression` is where an unowned unit starts ascending:
 * the first step of its starting rarity.
 */
export function upgradeChainGoalSpecs(
  request: UpgradeChainRequest,
  unlockProgression: Progression = firstProgression
): CombinedGoalSpec[] {
  const { from } = request
  const specs: CombinedGoalSpec[] = []
  let unlockIndex: number | null = null
  let ascensionIndex: number | null = null

  if (!from) {
    specs.push({ goalType: "Unlock", config: {}, dependsOnIndex: [] })
    unlockIndex = 0
  }

  const progressionStart = from?.progressionIndex ?? unlockProgression
  if (
    request.progressionEnd &&
    progressionIndex(request.progressionEnd) >
      progressionIndex(progressionStart)
  ) {
    specs.push({
      goalType: "Ascension",
      config: {
        progression: { start: progressionStart, end: request.progressionEnd },
      },
      dependsOnIndex: unlockIndex === null ? [] : [unlockIndex],
    })
    ascensionIndex = specs.length - 1
  }

  const rankStart = from ? rankIndex(from.rank) : 0
  if (request.rankEnd && rankIndex(request.rankEnd) > rankStart) {
    specs.push({
      goalType: "Rank",
      config: {
        farmingStrategy: "TotalUpgrades",
        rank: {
          start: rankStart,
          startPointFive: false,
          startAppliedUpgrades: 0,
          end: rankIndex(request.rankEnd),
          endPointFive: false,
          endAppliedUpgrades: 0,
        },
      },
      dependsOnIndex: [unlockIndex, ascensionIndex].filter(
        (index): index is number => index !== null
      ),
    })
  }

  return specs
}

/** Placeholder details for the chain's specs — just enough shape for the goal-farming need
 *  calculations (trimmed from the goals page's `buildPreviewGoalDetails`). */
function previewDetails(
  unitId: string,
  specs: readonly CombinedGoalSpec[]
): GoalDetail[] {
  return specs.map((spec, index) => ({
    goalId: `chain-${index}`,
    entityType: "Character",
    entityId: unitId,
    goalType: spec.goalType,
    status: "Paused",
    globalPriority: null,
    notes: null,
    createdAt: "",
    updatedAt: "",
    config: {
      rank: spec.config.rank ?? null,
      progression: spec.config.progression ?? null,
      ability: null,
      farmingStrategy: spec.config.farmingStrategy ?? "TotalUpgrades",
      acquisitionSources: null,
      farmingLocationIds: null,
      upgrade: null,
    },
    snapshot: null,
    events: [],
    dependsOn: [],
    linkedGoalIds: [],
    projectIds: [],
    revision: 0,
  }))
}

/** The synced record the need calculations read, with the chain's starting rank and progression.
 *  Applied slots and shards carry over only while they still describe that starting point. */
function chainStartRecord(
  from: LegendaryEventRosterUnit | undefined,
  synced: PlayerCharacter | undefined
): PlayerCharacter | undefined {
  if (!from) return undefined
  const sameRank = synced?.rank === from.rank
  const sameProgression = synced?.progressionIndex === from.progressionIndex
  return {
    xp: 0,
    xpLevel: 1,
    abilities: [],
    equippedItems: [],
    ...synced,
    unitId: from.unitId,
    rank: from.rank,
    progressionIndex: from.progressionIndex,
    appliedUpgradeSlots:
      from.appliedUpgradeSlots ?? (sameRank ? synced.appliedUpgradeSlots : []),
    shards: sameProgression ? synced.shards : 0,
    mythicShards: sameProgression ? synced.mythicShards : 0,
  }
}

function requestKey(request: UpgradeChainRequest) {
  const { from } = request
  return [
    request.unitId,
    from?.rank ?? "-",
    from?.progressionIndex ?? "-",
    from?.appliedUpgradeSlots?.join(".") ?? "-",
    request.progressionEnd ?? "-",
    request.rankEnd ?? "-",
  ].join("|")
}

/**
 * A synchronous, memoized "how many farming days" estimate for one wizard upgrade chain, farmed on
 * its own: only the chain's goals, the account's current inventory and daily energy. Reuses the
 * goal-farming engine exactly as the goals page's Insights does (`computePlanInsights`), trimmed
 * to the per-goal estimate: needs, default acquisition (campaign shards, every Mythic-material shop
 * offer), then one `estimatePlan` run over the chain in order.
 */
export function createFarmingDaysEstimator(
  inputs: FarmingDaysInputs
): FarmingDaysEstimator {
  const cache = new Map<string, FarmingDays>()
  const shared = sharedEstimateInputs(inputs)
  const missingOnslaughtAlliances = new Set<string>()
  const manualOnlyUnitIds = new Set<string>()
  const estimate = (request: UpgradeChainRequest) => {
    const key = requestKey(request)
    if (cache.has(key)) return cache.get(key) ?? null
    const result = estimateChain(inputs, shared, request, {
      onMissingOnslaught: (alliance) => missingOnslaughtAlliances.add(alliance),
      onManualOnly: () => manualOnlyUnitIds.add(request.unitId),
    })
    cache.set(key, result)
    return result
  }
  return Object.assign(estimate, {
    missingOnslaughtAlliances,
    manualOnlyUnitIds,
  })
}

interface SharedEstimateInputs {
  /** The upgrades map with a chain's shard entries added; the base map when there are none. */
  upgradesWith: (
    shardEntries: ReadonlyMap<EstimateResourceId, EstimateUpgrade>
  ) => ReadonlyMap<EstimateResourceId, EstimateUpgrade>
  inventory: { id: EstimateResourceId; count: number }[]
}

/** Inputs every chain estimate shares, built once per estimator instead of once per chain. */
function sharedEstimateInputs(inputs: FarmingDaysInputs): SharedEstimateInputs {
  const base = new Map<EstimateResourceId, EstimateUpgrade>(inputs.upgradesById)
  const withShards = new Map<
    string,
    ReadonlyMap<EstimateResourceId, EstimateUpgrade>
  >()
  return {
    upgradesWith: (shardEntries) => {
      if (shardEntries.size === 0) return base
      const key = [...shardEntries.keys()].toSorted(compareCodeUnits).join("|")
      const cached = withShards.get(key)
      if (cached) return cached
      const map = new Map([...base, ...shardEntries])
      withShards.set(key, map)
      return map
    },
    inventory: inputs.inventoryUpgrades.map((entry) => ({
      id: entry.upgradeId as EstimateResourceId,
      count: entry.amount,
    })),
  }
}

function estimateChain(
  inputs: FarmingDaysInputs,
  shared: SharedEstimateInputs,
  request: UpgradeChainRequest,
  {
    onMissingOnslaught,
    onManualOnly,
  }: {
    onMissingOnslaught: (alliance: string) => void
    onManualOnly: () => void
  }
): FarmingDays {
  const characterView = inputs.charactersById.get(request.unitId)
  if (!characterView) return null
  const referenceDate = inputs.referenceDate ?? localToday()
  const today = referenceDate.toISOString().slice(0, 10)

  const unlockProgression = firstOfRarity(characterView.initialRarity)
  const details = previewDetails(
    request.unitId,
    upgradeChainGoalSpecs(request, unlockProgression)
  )
  if (details.length === 0) return { days: 0, date: today }

  const playerCharacter = chainStartRecord(
    request.from,
    inputs.playerCharacterById.get(request.unitId)
  )
  const playerCharacterById = new Map([[request.unitId, playerCharacter]])
  const coverage = createUnitCoverage()
  const craftedInventory = createCraftedInventoryPool(
    inputs.inventoryUpgrades,
    inputs.upgradesById
  )
  const goals: GoalNeed[] = []
  const shardEntries = new Map<EstimateResourceId, EstimateUpgrade>()
  // Set inside the forEach below, which TypeScript's narrowing does not follow.
  let blocked = false as boolean

  details.forEach((detail, priority) => {
    const needParams = {
      detail,
      character: inputs.getCharacter(request.unitId as UnitId),
      characterView,
      mow: undefined,
      playerCharacter,
      playerMow: undefined,
      inventoryShard: request.from
        ? undefined
        : inputs.inventoryShardById.get(request.unitId),
      upgradesById: inputs.upgradesById,
      ascensionCostsById: inputs.ascensionCostsById,
      unlockShardCostsById: inputs.unlockShardCostsById,
      coveredAbilityTransitions: coverage,
      coveredRankSlots: coverage.rankSlots,
      ascensionCoverage: coverage,
      craftedInventory,
    }
    const stages = calculateGoalFarmingStages(needParams)
    const need =
      stages === null
        ? calculateGoalResourceNeed(needParams)
        : {
            upgrades: stages.flatMap((stage) => stage.needs),
            shardId: null,
            shards: 0,
            mythicShards: 0,
          }
    if (!need) return

    // Missing Mythic shards farm only through Onslaught (the goals page's Mythic route): the
    // Ascension goal takes an Onslaught source for them, while regular shards stay campaign-only.
    const { mythicShards } = need
    const acquisition = computeGoalAcquisition({
      detail:
        mythicShards > 0
          ? {
              ...detail,
              config: { ...detail.config, acquisitionSources: onslaughtOnly },
            }
          : detail,
      need,
      mowsById: new Map(),
      charactersById: inputs.charactersById,
      playerCharacterById,
      playerMowById: new Map(),
      upgradesById: inputs.upgradesById,
      onslaughtProgress: inputs.onslaughtProgress,
      onslaughtRewards: inputs.onslaughtRewards,
      onslaughtRunsPerDay: inputs.onslaughtRunsPerDay,
      shops: inputs.shops,
      referenceDate,
    })
    if (mythicShards > 0 && !acquisition.mythicShardNeed) {
      const alliance = characterView.alliance
      const progress =
        inputs.onslaughtProgress &&
        progressForAlliance(inputs.onslaughtProgress, alliance)
      if (!progress) onMissingOnslaught(alliance)
      blocked = true
      return
    }
    const flatSuppliers = acquisition.flatSuppliers.filter(
      (supplier) => supplier.key !== REGULAR_ONSLAUGHT_KEY
    )

    const needs: UpgradeNeed[] = [...need.upgrades]
    if (acquisition.mythicShardNeed) needs.push(acquisition.mythicShardNeed)
    if (need.shardId && need.shards > 0) {
      needs.push({ id: need.shardId, count: need.shards })
      shardEntries.set(need.shardId, {
        id: need.shardId,
        farmLocations: characterView.shardLocations,
      })
    }
    if (needs.length === 0 && stages === null) return
    goals.push({
      goalId: detail.goalId,
      priority,
      needs,
      stages: stages ?? undefined,
      flatSuppliers: flatSuppliers.length > 0 ? flatSuppliers : undefined,
    })
  })

  if (blocked) return null
  if (goals.length === 0) return { days: 0, date: today }

  const upgradesById = shared.upgradesWith(shardEntries)
  const outcomes = estimatePlan({
    goals,
    upgradesById,
    battlesById: inputs.battlesById,
    dailyEnergy: inputs.dailyEnergy,
    inventory: shared.inventory,
    referenceDate,
  })

  if (
    blockedByLeftOutBattles(
      [...outcomes.values()],
      upgradesById,
      inputs.leftOutBattlesById
    )
  )
    onManualOnly()

  let days = 0
  let date = today
  for (const goal of goals) {
    const outcome = outcomes.get(goal.goalId)
    if (!outcome || outcome.status === "Blocked") return null
    if (outcome.days > days) days = outcome.days
    if (outcome.date > date) date = outcome.date
  }
  return { days, date }
}

/**
 * Whether the chain has materials without a farm location, and a battle "Raidable only" left out
 * drops every one of them: with the setting off, no farm location would be missing.
 */
function blockedByLeftOutBattles(
  outcomes: readonly EstimateOutcome[],
  upgradesById: ReadonlyMap<EstimateResourceId, EstimateUpgrade>,
  leftOut: EstimateParams["battlesById"] | undefined
): boolean {
  if (!leftOut || leftOut.size === 0) return false
  const missing = outcomes
    .flatMap((outcome) =>
      outcome.status === "Blocked" ? (outcome.blockers ?? []) : []
    )
    .filter((blocker) => blocker.reason === "NoFarmLocation")
  return (
    missing.length > 0 &&
    missing.every((blocker) =>
      upgradesById
        .get(blocker.resourceId)
        ?.farmLocations.some(
          (location) =>
            (leftOut.get(location.battleId)?.energyCost ?? 0) > 0 &&
            dropRate(location) > 0
        )
    )
  )
}

/** The acquisition sources a chain's Ascension takes when it still needs Mythic shards. */
const onslaughtOnly = [{ kind: "Onslaught" as const, ids: [] }]
/** `projectOnslaughtSupply`'s key for regular shards, which the estimate keeps campaign-only. */
const REGULAR_ONSLAUGHT_KEY = "onslaught:regular"

/** Where an unowned unit starts ascending once unlocked: the first ladder step of its starting
 *  rarity (`startingProgression`, without its throw on an unknown rarity). */
function firstOfRarity(rarity: string | undefined): Progression {
  return (
    progressionOrder.find((value) => progressionRarity(value) === rarity) ??
    firstProgression
  )
}
