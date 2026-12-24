import type { BattleId } from "@workspace/game-domain"

import type {
  Battle,
  EstimateBlocker,
  EstimateOutcome,
  EstimateResourceId,
  EstimateUpgrade,
  FarmNode,
  FarmNodeFilter,
  FilteredOutNeed,
  GoalCheckpointEstimate,
  GoalNeed,
  RaidBreakdownEntry,
  RaidDaySchedule,
  OnslaughtScheduleEntry,
  RaidPlanSchedule,
  ShopScheduleEntry,
  UpgradeNeed,
} from "../model/estimate.domain"
import { blocked, partiallyBlocked } from "./estimate-blocked"
import {
  allocatePlanInventory,
  applyFlatSuppliers,
  classifyNeed,
  formatDate,
  inclusiveCompletionDate,
  shopSpendField,
  spendDay,
} from "./estimate"
import { onslaughtTokensFromSupply } from "./shop-supply"
import { localToday, required } from "@/shared/lib"

const MAX_DAYS = 1000
const UNUSED_ENERGY_THRESHOLD = 60

export type EstimatePlanParams = {
  goals: GoalNeed[]
  upgradesById: ReadonlyMap<EstimateResourceId, EstimateUpgrade>
  battlesById: ReadonlyMap<BattleId, Battle>
  dailyEnergy: number
  inventory: UpgradeNeed[]
  referenceDate?: Date
  /** Restricts the farm nodes picked per material (Raids Filters). Only Today and Bonus Raids pass
   *  it; every other caller of this engine stays unfiltered. */
  nodeFilter?: FarmNodeFilter
  /** The player's real attempts left today per node: caps day 1's raids at each node to what is
   *  left (later days start fresh). Without it every node starts today fresh. */
  attemptsLeftByBattle?: ReadonlyMap<BattleId, number>
  /** Real energy already spent today (synced attempts): day 1 only spends what is left of
   *  `dailyEnergy` (later days start with the full budget). Paired with `attemptsLeftByBattle`, so
   *  a need whose nodes were raided out today moves to the next day instead of being "farmed" again
   *  at an exhausted node. */
  energyUsedToday?: number
  /** "Fewer raids" (planning setting, or Raids' chip): among nodes tied on least energy per item, keep
   *  only the costliest per battle. */
  fewerRaids?: boolean
  /** Nodes a material is farmed at when any of them drops it (cheapest among them), instead of at
   *  a cheaper other node. Only the HRE mission's run passes it (its cheap nodes). */
  preferredBattleIds?: ReadonlySet<BattleId>
  /** Raid order "Combined" (planning setting, or Raids' chip; V1's "By total materials" farm order):
   *  spend each day's energy on one pool of every goal's remaining need (all stages),
   *  longest-to-finish first, as if every goal were one, instead of goal by goal in priority order. */
  combineGoals?: boolean
  /** Goals whose project has its own raid order, whatever the account's is: the key of the pool a goal
   *  is farmed in, or null for a goal farmed on its own. A goal without an entry follows
   *  `combineGoals`. */
  poolByGoalId?: RaidPools
}

/** Pool key per goal; null for a goal that is farmed on its own. */
export type RaidPools = ReadonlyMap<string, string | null>

/** The pool of every goal that follows a Combined account. */
const ACCOUNT_POOL = "account"

/** The pool `goalId` is farmed in; null when it is farmed on its own. */
export function raidPoolOf(
  goalId: string,
  {
    combineGoals,
    poolByGoalId,
  }: Pick<EstimatePlanParams, "combineGoals" | "poolByGoalId">
): string | null {
  const own = poolByGoalId?.get(goalId)
  return own === undefined ? (combineGoals ? ACCOUNT_POOL : null) : own
}

/** Who spends the day's energy next: one goal on its own, or a pool of goals. */
type RaidTurn = { pooled: boolean; goals: GoalNeed[] }

/**
 * The day's turns at the energy: `goals` in priority order, with each pool taking its turn, as one
 * block, where its highest-priority goal that still farms (`isFarming`) stands. A goal that only waits
 * for Onslaught or shop supply doesn't pull its pool ahead; a pool of only such goals goes last.
 */
function raidTurns(
  goals: readonly GoalNeed[],
  order: Pick<EstimatePlanParams, "combineGoals" | "poolByGoalId">,
  isFarming: (goalId: string) => boolean
): RaidTurn[] {
  const turns: RaidTurn[] = []
  const pools = new Map<string, RaidTurn>()
  for (const goal of goals) {
    const pool = raidPoolOf(goal.goalId, order)
    if (pool === null) {
      turns.push({ pooled: false, goals: [goal] })
      continue
    }
    const turn = pools.get(pool) ?? { pooled: true, goals: [] }
    pools.set(pool, turn)
    turn.goals.push(goal)
    if (!turns.includes(turn) && isFarming(goal.goalId)) turns.push(turn)
  }
  return [...new Set([...turns, ...pools.values()])]
}

type StageState = {
  /** The source stage's position in the goal's stage list, and its checkpoint target. */
  index: number
  target: string
  remaining: Map<EstimateResourceId, number>
  nodesById: Map<EstimateResourceId, FarmNode[]>
}

/** A checkpoint as the day loop reaches it: the goal's energy total so far, not yet per-checkpoint. */
type ReachedCheckpoint = {
  index: number
  target: string
  days: number
  cumulativeEnergy: number
}

/** The reached checkpoints in stage order, each with its own share of the energy and its date. */
function toCheckpoints(
  reached: readonly ReachedCheckpoint[],
  referenceDate: Date
): GoalCheckpointEstimate[] {
  let energyBefore = 0
  return reached
    .toSorted((a, b) => a.index - b.index)
    .map((checkpoint) => {
      const energy = Math.max(0, checkpoint.cumulativeEnergy - energyBefore)
      energyBefore = Math.max(energyBefore, checkpoint.cumulativeEnergy)
      return {
        target: checkpoint.target,
        days: checkpoint.days,
        date: formatDate(
          checkpoint.days === 0
            ? referenceDate
            : inclusiveCompletionDate(referenceDate, checkpoint.days)
        ),
        energy,
      }
    })
}

/**
 * One pool's turn on one day (raid order Combined, for the account or a project): its pending goals'
 * remaining need, summed per resource across all their stages, is spent as one pool by `spendDay` (longest-to-finish resource first). A
 * resource is farmed at the nodes picked for the highest-priority goal that needs it; what it yields
 * is taken off the goals' stages in priority order, and each raid entry is credited to that same
 * highest-priority goal so Today keeps its per-goal grouping. Stages a day empties are dropped.
 * `fedGoalIds` names every goal that took farmed material that day, owner or not, for its first raid day.
 */
function spendPooledDay(
  goals: readonly GoalNeed[],
  stagesByGoal: ReadonlyMap<string, StageState[]>,
  energy: number,
  dailyEnergy: number,
  attemptsUsedByBattle: Map<BattleId, number>,
  attemptsLeftByBattle: ReadonlyMap<BattleId, number> | undefined
): {
  energySpent: number
  entries: RaidBreakdownEntry[]
  doneStages: { goalId: string; stage: StageState }[]
  fedGoalIds: Set<string>
} {
  const pool = new Map<EstimateResourceId, number>()
  const nodesById = new Map<EstimateResourceId, FarmNode[]>()
  const ownerById = new Map<EstimateResourceId, string>()
  for (const goal of goals) {
    for (const stage of stagesByGoal.get(goal.goalId) ?? []) {
      for (const [id, count] of stage.remaining) {
        pool.set(id, (pool.get(id) ?? 0) + count)
        if (!ownerById.has(id)) {
          ownerById.set(id, goal.goalId)
          nodesById.set(id, stage.nodesById.get(id) ?? [])
        }
      }
    }
  }
  if (energy <= 0 || pool.size === 0)
    return {
      energySpent: 0,
      entries: [],
      doneStages: [],
      fedGoalIds: new Set(),
    }

  const before = new Map(pool)
  const fedGoalIds = new Set<string>()
  const spent = spendDay(
    pool,
    nodesById,
    energy,
    dailyEnergy,
    attemptsUsedByBattle,
    attemptsLeftByBattle
  )
  for (const [id, count] of before) {
    let farmed = count - (pool.get(id) ?? 0)
    for (const goal of goals) {
      if (farmed <= 0) break
      for (const stage of stagesByGoal.get(goal.goalId) ?? []) {
        const need = stage.remaining.get(id)
        if (need === undefined || need === 0) continue
        const taken = Math.min(need, farmed)
        farmed -= taken
        fedGoalIds.add(goal.goalId)
        if (need - taken <= 0) stage.remaining.delete(id)
        else stage.remaining.set(id, need - taken)
        if (farmed <= 0) break
      }
    }
  }
  const doneStages: { goalId: string; stage: StageState }[] = []
  for (const goal of goals) {
    const stages = stagesByGoal.get(goal.goalId)
    if (!stages) continue
    const left = stages.filter((stage) => stage.remaining.size > 0)
    for (const stage of stages) {
      if (stage.remaining.size === 0)
        doneStages.push({ goalId: goal.goalId, stage })
    }
    stages.splice(0, stages.length, ...left)
  }
  return {
    doneStages,
    fedGoalIds,
    energySpent: spent.energySpent,
    entries: spent.breakdown.map((entry) => ({
      goalId: required(
        ownerById.get(entry.resourceId),
        `owner of ${entry.resourceId}`
      ),
      ...entry,
    })),
  }
}

function runPlanSchedule(
  {
    goals,
    upgradesById,
    battlesById,
    dailyEnergy,
    inventory,
    referenceDate = localToday(),
    nodeFilter,
    attemptsLeftByBattle,
    energyUsedToday = 0,
    fewerRaids = false,
    preferredBattleIds,
    combineGoals = false,
    poolByGoalId,
  }: EstimatePlanParams,
  maxDays: number
): RaidPlanSchedule & { filteredOut: FilteredOutNeed[] } {
  const ordered = goals.toSorted((a, b) => a.priority - b.priority)
  const allocations = allocatePlanInventory(ordered, inventory)
  const stagesByGoal = new Map<string, StageState[]>()
  const results = new Map<string, EstimateOutcome>()

  const filteredOut: FilteredOutNeed[] = []
  const blockersByGoal = new Map<string, EstimateBlocker[]>()
  const actionableByGoal = new Map<string, EstimateResourceId[]>()
  // Only a goal with more than one stage has checkpoints worth reporting (a farming strategy other
  // than Total upgrades over a range that spans several of its targets).
  const checkpointsByGoal = new Map<string, ReachedCheckpoint[]>()

  for (const goal of ordered) {
    const stages: StageState[] = []
    const blockers: EstimateBlocker[] = []
    const allocation = allocations.get(goal.goalId)
    const suppliedResourceIds = new Set(
      goal.flatSuppliers?.map((supplier) => supplier.resourceId)
    )
    const sourceStages = allocation?.stages ?? []
    const checkpoints: ReachedCheckpoint[] | undefined =
      sourceStages.length > 1 ? [] : undefined
    if (checkpoints) checkpointsByGoal.set(goal.goalId, checkpoints)
    // A blocked need is reported and left out of the stage; its actionable peers still schedule.
    for (const [index, sourceStage] of sourceStages.entries()) {
      const remaining = new Map<EstimateResourceId, number>()
      const nodesById = new Map<EstimateResourceId, FarmNode[]>()
      for (const need of sourceStage.remaining) {
        const { nodes, blocker, pinned } = classifyNeed(
          need,
          suppliedResourceIds.has(need.id),
          upgradesById,
          battlesById,
          goal.farmingLocationIds,
          dailyEnergy,
          nodeFilter,
          fewerRaids,
          preferredBattleIds
        )
        if (blocker) {
          blockers.push({
            resourceId: need.id,
            reason: blocker,
            remaining: need.count,
            ...(pinned ? { pinned } : {}),
          })
          if (blocker === "FilteredOut") {
            filteredOut.push({
              goalId: goal.goalId,
              resourceId: need.id,
              remaining: need.count,
              pinned: !!pinned,
            })
          }
          continue
        }
        remaining.set(need.id, need.count)
        nodesById.set(need.id, nodes)
      }
      const target = sourceStage.target
      if (remaining.size > 0)
        stages.push({ index, target, remaining, nodesById })
      // Inventory already covers this checkpoint's materials: reached before any farming.
      else checkpoints?.push({ index, target, days: 0, cumulativeEnergy: 0 })
    }

    blockersByGoal.set(goal.goalId, blockers)
    actionableByGoal.set(
      goal.goalId,
      stages.flatMap((stage) => [...stage.remaining.keys()])
    )
    if (stages.length === 0 && blockers.length > 0) {
      results.set(goal.goalId, partiallyBlocked(blockers, []))
    } else if (stages.length === 0) {
      results.set(goal.goalId, {
        status: "Estimated",
        days: 0,
        date: formatDate(referenceDate),
        energyTotal: 0,
        raidsTotal: 0,
        flatSupplyTotal: new Map(),
        flatSupplyBySupplier: new Map(),
        ...(checkpoints && {
          checkpoints: toCheckpoints(checkpoints, referenceDate),
        }),
      })
    } else {
      stagesByGoal.set(goal.goalId, stages)
    }
  }

  let days = 0
  const pending = new Set(stagesByGoal.keys())
  const energyTotalByGoal = new Map<string, number>(
    [...pending].map((id) => [id, 0])
  )
  const raidsTotalByGoal = new Map<string, number>(
    [...pending].map((id) => [id, 0])
  )
  const flatSupplyTotalByGoal = new Map<
    string,
    Map<EstimateResourceId, number>
  >()
  const flatSupplyBySupplierByGoal = new Map<string, Map<string, number>>()
  const flatSuppliersByGoal = new Map(
    ordered.map((goal) => [goal.goalId, goal.flatSuppliers])
  )
  const scheduleDays: RaidDaySchedule[] = []
  // Each day's energy budget (day 1 is what is left today), for the unused-energy count.
  const dayBudgets: number[] = []

  // The plan day each goal is first raided on, for its raid duration (first raid day → done).
  const firstRaidDayByGoal = new Map<string, number>()
  const addGoalTotals = (
    goalId: string,
    energySpent: number,
    raids: number
  ) => {
    if (raids > 0 && !firstRaidDayByGoal.has(goalId)) {
      firstRaidDayByGoal.set(goalId, days)
    }
    energyTotalByGoal.set(
      goalId,
      (energyTotalByGoal.get(goalId) ?? 0) + energySpent
    )
    raidsTotalByGoal.set(goalId, (raidsTotalByGoal.get(goalId) ?? 0) + raids)
  }
  /** Records a stage the day just finished as a reached checkpoint (staged goals only). */
  const reachCheckpoint = (
    goalId: string,
    stage: StageState,
    cumulativeEnergy: number
  ) => {
    checkpointsByGoal.get(goalId)?.push({
      index: stage.index,
      target: stage.target,
      days,
      cumulativeEnergy,
    })
  }
  const checkpointsField = (goalId: string) => {
    const reached = checkpointsByGoal.get(goalId)
    return reached ? { checkpoints: toCheckpoints(reached, referenceDate) } : {}
  }
  const firstRaidDayField = (goalId: string) => {
    const firstRaidDay = firstRaidDayByGoal.get(goalId)
    return firstRaidDay === undefined ? {} : { firstRaidDay }
  }
  const completeIfDone = (goal: GoalNeed) => {
    const stages = required(
      stagesByGoal.get(goal.goalId),
      `stages of goal ${goal.goalId}`
    )
    if (stages.length === 0) {
      const goalBlockers = blockersByGoal.get(goal.goalId) ?? []
      // Obtainable work is done; a remaining blocker means the goal never completes.
      results.set(
        goal.goalId,
        goalBlockers.length > 0
          ? partiallyBlocked(
              goalBlockers,
              actionableByGoal.get(goal.goalId) ?? []
            )
          : {
              status: "Estimated",
              days,
              date: formatDate(inclusiveCompletionDate(referenceDate, days)),
              energyTotal: energyTotalByGoal.get(goal.goalId) ?? 0,
              raidsTotal: raidsTotalByGoal.get(goal.goalId) ?? 0,
              flatSupplyTotal:
                flatSupplyTotalByGoal.get(goal.goalId) ?? new Map(),
              flatSupplyBySupplier:
                flatSupplyBySupplierByGoal.get(goal.goalId) ?? new Map(),
              onslaughtTokens: onslaughtTokensFromSupply(
                flatSupplyBySupplierByGoal.get(goal.goalId) ?? new Map(),
                goal.flatSuppliers
              ),
              ...shopSpendField(
                flatSupplyBySupplierByGoal.get(goal.goalId) ?? new Map(),
                goal.flatSuppliers
              ),
              ...checkpointsField(goal.goalId),
              ...firstRaidDayField(goal.goalId),
            }
      )
      pending.delete(goal.goalId)
    }
  }

  /** Whether the goal still has a need that energy can buy. */
  const isFarming = (goalId: string) =>
    (stagesByGoal.get(goalId) ?? []).some(({ remaining, nodesById }) =>
      [...remaining.keys()].some((id) => (nodesById.get(id) ?? []).length > 0)
    )

  while (pending.size > 0 && days < maxDays) {
    days++
    const dayBudget =
      days === 1 ? Math.max(0, dailyEnergy - energyUsedToday) : dailyEnergy
    let energy = dayBudget
    dayBudgets.push(dayBudget)
    const attemptsUsedByBattle = new Map<BattleId, number>()
    // Shop offers' daily caps and Onslaught tokens are per account: goals draw on them in priority
    // order (spec: *A shop offer's daily capacity is shared across goals in priority order*, *Onslaught
    // tokens are shared across goals in priority order*).
    const dailySupplyUsed = new Map<string, number>()
    const entries: RaidBreakdownEntry[] = []
    const shopEntries: ShopScheduleEntry[] = []
    const onslaughtEntries: OnslaughtScheduleEntry[] = []

    const pendingGoals = ordered.filter((goal) => pending.has(goal.goalId))
    for (const goal of pendingGoals) {
      const stages = required(
        stagesByGoal.get(goal.goalId),
        `stages of goal ${goal.goalId}`
      )

      // Flat suppliers (a shop offer, Onslaught) are energy-free — apply them to the goal's current
      // stage before spending the shared daily energy pool, and regardless of whether that pool is
      // already exhausted for the day (a lower-priority goal can still complete purely from its own
      // shop/Onslaught sources even with zero energy left).
      const currentStage = stages[0]
      if (currentStage) {
        const appliedToday = applyFlatSuppliers(
          currentStage.remaining,
          flatSuppliersByGoal.get(goal.goalId),
          days - 1,
          dailySupplyUsed
        )
        if (appliedToday.byResource.size > 0) {
          const goalTotals =
            flatSupplyTotalByGoal.get(goal.goalId) ??
            new Map<EstimateResourceId, number>()
          for (const [id, amount] of appliedToday.byResource) {
            goalTotals.set(id, (goalTotals.get(id) ?? 0) + amount)
          }
          flatSupplyTotalByGoal.set(goal.goalId, goalTotals)

          const goalBySupplier =
            flatSupplyBySupplierByGoal.get(goal.goalId) ??
            new Map<string, number>()
          for (const [key, amount] of appliedToday.bySupplier) {
            goalBySupplier.set(key, (goalBySupplier.get(key) ?? 0) + amount)
            if (amount <= 0) continue
            // Every flat supplier but Onslaught is a shop offer keyed by its `offerId`.
            if (!key.startsWith("onslaught:")) {
              shopEntries.push({
                goalId: goal.goalId,
                offerId: key,
                expectedAmount: amount,
              })
              continue
            }
            const shardsPerRun = flatSuppliersByGoal
              .get(goal.goalId)
              ?.find((supplier) => supplier.key === key)?.shardsPerRun
            if (shardsPerRun === undefined || shardsPerRun === 0) continue
            const existing = onslaughtEntries.find(
              (entry) => entry.goalId === goal.goalId
            )
            if (existing) {
              existing.expectedShards += amount
              existing.runs += amount / shardsPerRun
            } else {
              onslaughtEntries.push({
                goalId: goal.goalId,
                expectedShards: amount,
                runs: amount / shardsPerRun,
              })
            }
          }
          flatSupplyBySupplierByGoal.set(goal.goalId, goalBySupplier)
        }
        // Stages the free supply finished are reached without energy.
        for (
          let done = stages[0];
          done?.remaining.size === 0;
          done = stages[0]
        ) {
          stages.shift()
          reachCheckpoint(
            goal.goalId,
            done,
            energyTotalByGoal.get(goal.goalId) ?? 0
          )
        }
      }
    }

    for (const turn of raidTurns(
      pendingGoals,
      { combineGoals, poolByGoalId },
      isFarming
    )) {
      if (turn.pooled) {
        const spent = spendPooledDay(
          turn.goals,
          stagesByGoal,
          energy,
          dailyEnergy,
          attemptsUsedByBattle,
          days === 1 ? attemptsLeftByBattle : undefined
        )
        energy -= spent.energySpent
        for (const entry of spent.entries) {
          addGoalTotals(entry.goalId, entry.energySpent, entry.raidsPerformed)
        }
        // A goal fed from a resource another goal owns is raided for too, though no entry is its own.
        for (const goalId of spent.fedGoalIds) {
          if (!firstRaidDayByGoal.has(goalId))
            firstRaidDayByGoal.set(goalId, days)
        }
        // The pool spends the day as one, so a checkpoint reached today is credited all of it.
        for (const { goalId, stage } of spent.doneStages) {
          reachCheckpoint(goalId, stage, energyTotalByGoal.get(goalId) ?? 0)
        }
        entries.push(...spent.entries)
        for (const goal of turn.goals) completeIfDone(goal)
        continue
      }
      const goal = required(turn.goals[0], "the goal whose turn it is")
      const stages = required(
        stagesByGoal.get(goal.goalId),
        `stages of goal ${goal.goalId}`
      )
      let goalEnergySpent = 0
      let goalRaids = 0
      for (let stage = stages[0]; stage && energy > 0; stage = stages[0]) {
        const spent = spendDay(
          stage.remaining,
          stage.nodesById,
          energy,
          dailyEnergy,
          attemptsUsedByBattle,
          days === 1 ? attemptsLeftByBattle : undefined
        )
        energy -= spent.energySpent
        goalEnergySpent += spent.energySpent
        goalRaids += spent.raidsPerformed
        entries.push(
          ...spent.breakdown.map((entry) => ({ goalId: goal.goalId, ...entry }))
        )
        if (stage.remaining.size > 0) break
        stages.shift()
        reachCheckpoint(
          goal.goalId,
          stage,
          (energyTotalByGoal.get(goal.goalId) ?? 0) + goalEnergySpent
        )
      }
      addGoalTotals(goal.goalId, goalEnergySpent, goalRaids)
      completeIfDone(goal)
    }

    scheduleDays.push({
      day: days,
      entries,
      shopEntries,
      onslaughtEntries,
      attemptsUsedByBattle: new Map(attemptsUsedByBattle),
      energyTotal: dayBudget - energy,
      raidsTotal: entries.reduce(
        (total, entry) => total + entry.raidsPerformed,
        0
      ),
    })
  }

  for (const goalId of pending) {
    results.set(
      goalId,
      blocked("SimulationLimit", [
        ...(stagesByGoal
          .get(goalId)
          ?.flatMap((stage) => [...stage.remaining.keys()]) ?? []),
      ])
    )
  }

  const isBlocked = (goalId: string) =>
    results.get(goalId)?.status === "Blocked"
  const excludedGoalIds = ordered
    .filter((goal) => goal.excludeFromCompletion && isBlocked(goal.goalId))
    .map((goal) => goal.goalId)
  // A date needs some goal behind it: one whose goals are all excluded would only date Today.
  const completes =
    (excludedGoalIds.length === 0 || excludedGoalIds.length < ordered.length) &&
    ordered.every(
      (goal) => !(!goal.excludeFromCompletion && isBlocked(goal.goalId))
    )
  const totalEnergy = scheduleDays.reduce(
    (total, day) => total + day.energyTotal,
    0
  )
  const totalRaids = scheduleDays.reduce(
    (total, day) => total + day.raidsTotal,
    0
  )
  return {
    filteredOut,
    days: scheduleDays,
    outcomes: results,
    summary: {
      totalDays: scheduleDays.length,
      totalEnergy,
      totalRaids,
      daysWithUnusedEnergy: scheduleDays.filter(
        (day, index) =>
          (dayBudgets[index] ?? dailyEnergy) - day.energyTotal >
          UNUSED_ENERGY_THRESHOLD
      ).length,
      completionDate: completes
        ? formatDate(
            inclusiveCompletionDate(referenceDate, scheduleDays.length)
          )
        : null,
      excludedGoalIds,
    },
  }
}

export function estimatePlanSchedule(
  params: EstimatePlanParams
): RaidPlanSchedule {
  return runPlanSchedule(params, MAX_DAYS)
}

export function estimatePlan(
  params: EstimatePlanParams
): ReadonlyMap<string, EstimateOutcome> {
  return estimatePlanSchedule(params).outcomes
}

/** Today's schedule plus the needs `params.nodeFilter` removed every farm node of. */
export function estimateTodayRun(params: EstimatePlanParams): {
  today: RaidDaySchedule
  filteredOut: FilteredOutNeed[]
} {
  const run = runPlanSchedule(params, 1)
  return {
    today: run.days[0] ?? {
      day: 1,
      entries: [],
      shopEntries: [],
      onslaughtEntries: [],
      attemptsUsedByBattle: new Map<BattleId, number>(),
      energyTotal: 0,
      raidsTotal: 0,
    },
    filteredOut: run.filteredOut,
  }
}

export function estimateTodaySchedule(
  params: EstimatePlanParams
): RaidDaySchedule {
  return estimateTodayRun(params).today
}

// Keep this sentinel finite: runPlanSchedule subtracts remaining energy from the daily budget,
// which would produce NaN if the budget were Infinity.
const UNLIMITED_DAILY_ENERGY = 88_888_888

export function estimateBonusRaids(
  params: EstimatePlanParams
): RaidDaySchedule {
  const real = estimateTodaySchedule(params)
  const unlimited = estimateTodaySchedule({
    ...params,
    dailyEnergy: UNLIMITED_DAILY_ENERGY,
    energyUsedToday: 0,
  })
  const raidedResourceIds = new Set(
    real.entries.map((entry) => entry.resourceId)
  )
  return withEntries(
    unlimited,
    unlimited.entries.filter(
      (entry) => !raidedResourceIds.has(entry.resourceId)
    )
  )
}

/**
 * Every raid still open today once the daily energy limit is spent: today's schedule with unlimited
 * energy and each node capped at the player's real attempts left, so the plan's partly-raided
 * materials keep their remaining farming in goal-priority order (Bonus Raids after the limit).
 */
export function estimateRaidsLeftToday(
  params: EstimatePlanParams & {
    attemptsLeftByBattle: ReadonlyMap<BattleId, number>
  }
): RaidDaySchedule {
  return estimateTodaySchedule({
    ...params,
    dailyEnergy: UNLIMITED_DAILY_ENERGY,
    energyUsedToday: 0,
  })
}

/** `schedule` narrowed to `entries`, its attempt and energy totals recomputed from them. */
function withEntries(
  schedule: RaidDaySchedule,
  entries: RaidBreakdownEntry[]
): RaidDaySchedule {
  const attemptsUsedByBattle = new Map<BattleId, number>()
  for (const entry of entries) {
    attemptsUsedByBattle.set(
      entry.battleId,
      (attemptsUsedByBattle.get(entry.battleId) ?? 0) + entry.raidsPerformed
    )
  }
  return {
    ...schedule,
    entries,
    attemptsUsedByBattle,
    energyTotal: entries.reduce((total, entry) => total + entry.energySpent, 0),
    raidsTotal: entries.reduce(
      (total, entry) => total + entry.raidsPerformed,
      0
    ),
  }
}
