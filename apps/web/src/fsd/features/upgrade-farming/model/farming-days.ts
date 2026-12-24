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
  estimatePlanSchedule,
  scarcestResource,
} from "@/entities/goal-farming"
import type {
  CraftedInventoryPool,
  EstimateOutcome,
  EstimateResourceId,
  EstimateUpgrade,
  FarmingCharacter,
  FarmingUpgrade,
  GoalNeed,
  ScarcestResource,
  UnitCoverage,
  UpgradeNeed,
} from "@/entities/goal-farming"
import { compareCodeUnits, localToday } from "@/shared/lib"

import { chainShardSources, hasReachableShardNode } from "./shard-sources"
import type { ChainShardSources } from "./shard-sources"

type PlayerCharacter = PlayerDataChunkDto<"characters">[number]
type InventoryShard = PlayerDataChunkDto<"inventory-shards">[number]
type EstimateParams = Parameters<typeof estimatePlanSchedule>[0]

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

/** One chain's share of several farmed together, in order. */
export interface ChainFarming {
  /** The farming day its last need is met, with every earlier chain served first; 0 when stock
   *  covers it. */
  days: number
  /** ISO `yyyy-mm-dd` of that day, today being day 1. */
  date: string
  /** Campaign energy spent on it. */
  energy: number
  /** The resource most of that energy goes to, and how many are still missing; null without raids. */
  scarcest: ScarcestResource | null
}

/** The memoized estimate, plus:
 *  - `together`: the chains farmed in order from one stock and one day's energy, so nothing is
 *    counted twice. A chain blocked behind the earlier ones is null; the others keep their figures.
 *    A unit's later chain starts where its earlier one ended.
 *  - `missingOnslaughtAlliances`: alliances with an ascension that Onslaught would farm (Mythic
 *    shards, or regular ones no reachable campaign node drops) but no saved Onslaught sector, so the
 *    wizard can ask the player to set one. The set grows as the search estimates chains.
 *  - `leftOutUnitIds`: the units it blocked only because the planning settings ("Raidable only", raid
 *    locations) leave out every reached battle that drops a material they need. Grows as the search estimates chains.
 *  - `shardSources`: the sources a unit's estimate counted, for the goals created from it. */
export type FarmingDaysEstimator = ((
  request: UpgradeChainRequest
) => FarmingDays) & {
  together: (
    requests: readonly UpgradeChainRequest[]
  ) => (ChainFarming | null)[]
  missingOnslaughtAlliances: ReadonlySet<string>
  leftOutUnitIds: ReadonlySet<string>
  shardSources: (unitId: string) => ChainShardSources | undefined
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
   *  goals page's default when no source is saved), and a unit no reachable campaign node drops
   *  shards for draws on its regular-shard offers. */
  shops?: readonly GameCatalogShop[]
  playerCharacterById: ReadonlyMap<string, PlayerCharacter>
  inventoryShardById: ReadonlyMap<string, InventoryShard>
  inventoryUpgrades: readonly { upgradeId: string; amount: number }[]
  dailyEnergy: number
  /** The account's "Fewer raids" planning setting. */
  fewerRaids?: boolean
  /** The account's saved Onslaught sectors, the rewards table and the game's runs per day: an
   *  Ascension's regular shards count them beside the campaign, and they are the only source of
   *  Mythic shards the estimate farms. Without all three, a chain that still needs Mythic shards is
   *  blocked rather than estimated as if it had them. */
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
 * the first step of its starting rarity. `sources` are the shard sources the estimate counted
 * (`FarmingDaysEstimator.shardSources`), saved on the goals so their dates agree with it.
 */
export function upgradeChainGoalSpecs(
  request: UpgradeChainRequest,
  unlockProgression: Progression = firstProgression,
  sources?: ChainShardSources
): CombinedGoalSpec[] {
  const { from } = request
  const specs: CombinedGoalSpec[] = []
  let unlockIndex: number | null = null
  let ascensionIndex: number | null = null

  if (!from) {
    specs.push({
      goalType: "Unlock",
      config: sources?.unlock ? { acquisitionSources: sources.unlock } : {},
      dependsOnIndex: [],
    })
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
        ...(sources?.ascension
          ? { acquisitionSources: sources.ascension }
          : {}),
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
  chain: number,
  specs: readonly CombinedGoalSpec[]
): GoalDetail[] {
  return specs.map((spec, index) => ({
    // Unique across the chains farmed together: the shared stock keeps each goal's draws by id.
    goalId: `${chain}:chain-${index}`,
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
      acquisitionSources: spec.config.acquisitionSources ?? null,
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
 *  Applied slots and shards carry over only while they still describe that starting point; behind an
 *  earlier chain of the unit (`continues`) the synced shards stay, since the shared coverage takes off
 *  what that chain drew. */
function chainStartRecord(
  from: LegendaryEventRosterUnit | undefined,
  synced: PlayerCharacter | undefined,
  continues: boolean
): PlayerCharacter | undefined {
  if (!from) return undefined
  const sameRank = synced?.rank === from.rank
  const keepsShards =
    continues || synced?.progressionIndex === from.progressionIndex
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
    shards: keepsShards ? (synced?.shards ?? 0) : 0,
    mythicShards: keepsShards ? (synced?.mythicShards ?? 0) : 0,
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
 * A synchronous, memoized "how many farming days" estimate for one wizard upgrade chain farmed on
 * its own, and for several farmed together: only the chains' goals, the account's current inventory
 * and daily energy. Reuses the
 * goal-farming engine exactly as the goals page's Insights does (`computePlanInsights`), trimmed
 * to the per-goal estimate: needs, acquisition (`chainShardSources` for shards, every Mythic-material
 * shop offer), then one `estimatePlan` run over the chain in order.
 */
export function createFarmingDaysEstimator(
  inputs: FarmingDaysInputs
): FarmingDaysEstimator {
  const cache = new Map<string, FarmingDays>()
  const togetherCache = new Map<string, (ChainFarming | null)[]>()
  const shared = sharedEstimateInputs(inputs)
  const missingOnslaughtAlliances = new Set<string>()
  const leftOutUnitIds = new Set<string>()
  // Per unit, not per chain: the search estimates many chains of one unit.
  const sourcesByUnit = new Map<string, ChainShardSources>()
  const shardSources = (unitId: string) => {
    const known = sourcesByUnit.get(unitId)
    const character = inputs.charactersById.get(unitId)
    if (known || !character) return known
    const sources = chainShardSources(character, inputs)
    sourcesByUnit.set(unitId, sources)
    return sources
  }
  const plan = (requests: readonly UpgradeChainRequest[]) =>
    estimateChains(
      inputs,
      shared,
      requests.map((request) => ({
        request,
        sources: shardSources(request.unitId),
      })),
      {
        onMissingOnslaught: (alliance) =>
          missingOnslaughtAlliances.add(alliance),
        onLeftOut: (unitId) => leftOutUnitIds.add(unitId),
      }
    )
  const estimate = (request: UpgradeChainRequest) => {
    const key = requestKey(request)
    if (cache.has(key)) return cache.get(key) ?? null
    const farming = plan([request])[0]
    const result = farming ? { days: farming.days, date: farming.date } : null
    cache.set(key, result)
    return result
  }
  const together = (requests: readonly UpgradeChainRequest[]) => {
    const key = requests.map(requestKey).join(";")
    const known = togetherCache.get(key)
    if (known) return known
    const result = plan(requests)
    togetherCache.set(key, result)
    return result
  }
  return Object.assign(estimate, {
    together,
    missingOnslaughtAlliances,
    leftOutUnitIds,
    shardSources,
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

/** One chain's goals for the shared plan run; `blocked` when a need has no farmable source at all. */
interface ChainNeeds {
  goals: GoalNeed[]
  blocked: boolean
}

function estimateChains(
  inputs: FarmingDaysInputs,
  shared: SharedEstimateInputs,
  chains: readonly {
    request: UpgradeChainRequest
    sources: ChainShardSources | undefined
  }[],
  {
    onMissingOnslaught,
    onLeftOut,
  }: {
    onMissingOnslaught: (alliance: string) => void
    onLeftOut: (unitId: string) => void
  }
): (ChainFarming | null)[] {
  const referenceDate = inputs.referenceDate ?? localToday()
  const today = referenceDate.toISOString().slice(0, 10)
  // One stock for every chain: what an earlier one takes is gone for the later ones.
  const craftedInventory = createCraftedInventoryPool(
    inputs.inventoryUpgrades,
    inputs.upgradesById
  )
  const coverageByUnit = new Map<string, UnitCoverage>()
  const shardEntries = new Map<EstimateResourceId, EstimateUpgrade>()
  let priority = 0
  const needs = chains.map(({ request, sources }, chain) => {
    const known = coverageByUnit.get(request.unitId)
    const coverage = known ?? createUnitCoverage()
    coverageByUnit.set(request.unitId, coverage)
    const { blocked, goals } = chainNeeds({
      inputs,
      request,
      chain,
      continues: known !== undefined,
      sources,
      coverage,
      craftedInventory,
      shardEntries,
      referenceDate,
      onMissingOnslaught,
    })
    return {
      blocked,
      goals: goals.map((goal) => ({
        ...goal,
        priority: priority++,
      })),
    }
  })

  const goals = needs.flatMap((chain) => (chain.blocked ? [] : chain.goals))
  const upgradesById = shared.upgradesWith(shardEntries)
  const schedule =
    goals.length === 0
      ? null
      : estimatePlanSchedule({
          goals,
          upgradesById,
          battlesById: inputs.battlesById,
          dailyEnergy: inputs.dailyEnergy,
          fewerRaids: inputs.fewerRaids,
          inventory: shared.inventory,
          referenceDate,
        })
  if (schedule) {
    needs.forEach((chain, index) => {
      const unitId = chains[index]?.request.unitId
      const outcomes = chain.goals.flatMap(
        (goal) => schedule.outcomes.get(goal.goalId) ?? []
      )
      if (
        unitId !== undefined &&
        blockedByPlanningSettings(
          outcomes,
          upgradesById,
          inputs.leftOutBattlesById
        )
      )
        onLeftOut(unitId)
    })
  }
  const farmChain = (chain: ChainNeeds): ChainFarming | null => {
    if (chain.blocked) return null
    const farming: ChainFarming = {
      days: 0,
      date: today,
      energy: 0,
      scarcest: null,
    }
    if (!schedule || chain.goals.length === 0) return farming
    for (const goal of chain.goals) {
      const outcome = schedule.outcomes.get(goal.goalId)
      if (!outcome || outcome.status === "Blocked") return null
      if (outcome.days > farming.days) farming.days = outcome.days
      if (outcome.date > farming.date) farming.date = outcome.date
      farming.energy += outcome.energyTotal
    }
    const goalIds = new Set(chain.goals.map((goal) => goal.goalId))
    farming.scarcest = scarcestResource(
      schedule.days.flatMap((day) =>
        day.entries.filter((entry) => goalIds.has(entry.goalId))
      ),
      inputs.upgradesById
    )
    return farming
  }
  // A unit's later chain builds on its earlier one: never ready before it, nor without it.
  const latestByUnit = new Map<string, ChainFarming | null>()
  return chains.map(({ request: { unitId } }, index) => {
    const earlier = latestByUnit.get(unitId)
    const chain = needs[index]
    let farming = chain && earlier !== null ? farmChain(chain) : null
    if (farming && earlier && earlier.days > farming.days) {
      farming = { ...farming, days: earlier.days, date: earlier.date }
    }
    latestByUnit.set(unitId, farming)
    return farming
  })
}

function chainNeeds({
  inputs,
  request,
  chain,
  continues,
  sources,
  coverage,
  craftedInventory,
  shardEntries,
  referenceDate,
  onMissingOnslaught,
}: {
  inputs: FarmingDaysInputs
  request: UpgradeChainRequest
  /** Its place among the chains farmed together. */
  chain: number
  /** An earlier one of them is the same unit's. */
  continues: boolean
  sources: ChainShardSources | undefined
  coverage: UnitCoverage
  craftedInventory: CraftedInventoryPool
  /** Every chain's character shards as farmable resources, added to here. */
  shardEntries: Map<EstimateResourceId, EstimateUpgrade>
  referenceDate: Date
  onMissingOnslaught: (alliance: string) => void
}): ChainNeeds {
  const characterView = inputs.charactersById.get(request.unitId)
  if (!characterView) return { goals: [], blocked: true }

  const unlockProgression = firstOfRarity(characterView.initialRarity)
  const details = previewDetails(
    request.unitId,
    chain,
    upgradeChainGoalSpecs(request, unlockProgression, sources)
  )
  const playerCharacter = chainStartRecord(
    request.from,
    inputs.playerCharacterById.get(request.unitId),
    continues
  )
  const playerCharacterById = new Map([[request.unitId, playerCharacter]])
  const hasNode = hasReachableShardNode(characterView, inputs.battlesById)
  const hasOnslaught =
    !!inputs.onslaughtProgress &&
    !!progressForAlliance(inputs.onslaughtProgress, characterView.alliance)
  const goals: GoalNeed[] = []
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

    const acquisition = computeGoalAcquisition({
      detail,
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
    const { mythicShards } = need
    if (
      detail.goalType === "Ascension" &&
      (mythicShards > 0 || (need.shards > 0 && !hasNode)) &&
      !hasOnslaught
    ) {
      onMissingOnslaught(characterView.alliance)
    }
    // Missing Mythic shards farm only through Onslaught (the goals page's Mythic route).
    if (mythicShards > 0 && !acquisition.mythicShardNeed) {
      blocked = true
      return
    }
    const { flatSuppliers } = acquisition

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

  return { goals, blocked }
}

/**
 * Whether the chain has materials without a farm location, and every one of them drops at a battle the
 * planning settings leave out ("Raidable only" or the raid locations matrix): with those settings off,
 * no farm location would be missing.
 */
function blockedByPlanningSettings(
  outcomes: readonly EstimateOutcome[],
  upgradesById: ReadonlyMap<EstimateResourceId, EstimateUpgrade>,
  leftOut: EstimateParams["battlesById"] | undefined
): boolean {
  const missing = outcomes
    .flatMap((outcome) =>
      outcome.status === "Blocked" ? (outcome.blockers ?? []) : []
    )
    .filter(
      (blocker) =>
        blocker.reason === "NoFarmLocation" ||
        blocker.reason === "LocationRules"
    )
  return (
    missing.length > 0 &&
    missing.every(
      (blocker) =>
        blocker.reason === "LocationRules" ||
        upgradesById
          .get(blocker.resourceId)
          ?.farmLocations.some(
            (location) =>
              (leftOut?.get(location.battleId)?.energyCost ?? 0) > 0 &&
              dropRate(location) > 0
          )
    )
  )
}

/** Where an unowned unit starts ascending once unlocked: the first ladder step of its starting
 *  rarity (`startingProgression`, without its throw on an unknown rarity). */
function firstOfRarity(rarity: string | undefined): Progression {
  return (
    progressionOrder.find((value) => progressionRarity(value) === rarity) ??
    firstProgression
  )
}
