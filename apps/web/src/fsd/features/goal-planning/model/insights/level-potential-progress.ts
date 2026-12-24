import { rankAt } from "@workspace/game-domain"

import { allocateLevelXp, requiredLevelForGoal } from "@/entities/goal-farming"
import type { LevelRules, LevelXpNeed } from "@/entities/goal-farming"
import type { GoalDetail } from "@/entities/goal"

import { levelPotentialRatio } from "../attainment/level-requirement-progress"

export type LevelPotentialProgress = {
  /** Potential progress ratio of each Rank/Ability goal's level requirement, keyed by goal id — how far
   *  the account's owned XP books could take the character toward the required level *right now*. */
  ratioByGoalId: Map<string, number>
  /** Each goal's own charged XP interval (`LevelXpAllocation.chargedXp`) — the raw input a caller
   *  converts to a *needed* book-equivalent count in the user's selected XP-book rarity
   *  (show-xp-book-availability-per-goal, `ceil(chargedXp / bookXp)`). Only a goal whose character is
   *  below its required level gets an entry. */
  chargedXpByGoalId: Map<string, number>
  /** The shared owned-book pool's raw XP total at each goal's own turn in priority order
   *  (`LevelXpAllocation.poolXpAvailable`) — the raw input a caller converts to an *available*
   *  book-equivalent count in the user's selected XP-book rarity (show-xp-book-availability-per-goal,
   *  `floor(poolXpAvailable / bookXp)`). Only a goal whose character is below its required level gets
   *  an entry. */
  poolXpAvailableByGoalId: Map<string, number>
  /** Where a goal's own level interval starts when a higher-priority goal of the same unit covers the
   *  levels below (`LevelXpAllocation.chainedFromLevel`): the display reads "Lv 35 -> 38" from it. Only
   *  goals partly covered get an entry. */
  chainedFromLevelByGoalId: Map<string, number>
  /** XP each goal still lacks once the owned books are spent in priority order
   *  (`LevelXpAllocation.remainingXp`) — the Insights "still missing" XP. */
  remainingXpByGoalId: Map<string, number>
  /** XP to earn before each goal's level is reached (`LevelXpAllocation.incomeXp`). */
  incomeXpByGoalId: Map<string, number>
  /** The same for each rank on the way of a Rank goal, by its checkpoint target. */
  checkpointIncomeXpByGoalId: Map<string, ReadonlyMap<string, number>>
  /** Goals below their required level that the player levels without books: they get no other entry. */
  manualXpGoalIds: Set<string>
  /** Gold to apply each goal's needed books (`LevelXpAllocation.gold`) � V1's Rank "Gold". */
  goldByGoalId: Map<string, number>
}

/** What a character the player has not unlocked starts from, as in the goal creation preview. */
const lockedCharacter = { xpLevel: 1, xp: 0 }

/** The ranks a Rank goal can stop at on its way (`calculateGoalFarmingStages`' targets) with the level
 *  each needs; the last one needs the goal's own level. */
function rankCheckpoints(
  { goalType, config }: GoalDetail,
  requiredLevel: number,
  rules: LevelRules
): LevelXpNeed["checkpoints"] {
  const target = goalType === "Rank" ? config.rank : null
  if (!target) return undefined
  return Array.from({ length: target.end - target.start + 1 }, (_, index) => {
    const rank = target.start + index
    return {
      target: String(rank),
      requiredLevel:
        rank === target.end ? requiredLevel : rules.rankToLevel[rankAt(rank)],
    }
  })
}

/** Potential progress of each Rank/Ability goal's level requirement, keyed by that goal's id — how far
 *  the account's owned XP books could take the character toward the required level *right now*, spent in
 *  priority order through the one shared `allocateLevelXp` so overlapping Rank milestones (and an Ability
 *  goal) of one unit count the same levels and books once. Only a goal whose character is below its
 *  required level gets an entry, and none does without the level rules. A locked character starts at level
 *  1, so its goals wait for XP too. Potential is never attainment:
 *  the goal's Actual level is unchanged. */
export function buildLevelPotentialProgress(params: {
  orderedDetails: readonly GoalDetail[]
  priorityByGoalId: ReadonlyMap<string, number>
  playerCharacterById: ReadonlyMap<
    string,
    { xpLevel: number; xp: number } | undefined
  >
  inventoryXpBooks: readonly { xpBookId: string; amount: number }[] | undefined
  xpBookRarity?: string | null
  levelRules: LevelRules | undefined
}): LevelPotentialProgress {
  const { levelRules } = params
  const needs: LevelXpNeed[] = []
  for (const detail of params.orderedDetails) {
    const requiredLevel = levelRules
      ? requiredLevelForGoal(detail, levelRules)
      : null
    const priority = params.priorityByGoalId.get(detail.goalId)
    if (!levelRules || requiredLevel === null || priority === undefined)
      continue
    const unit =
      params.playerCharacterById.get(detail.entityId) ?? lockedCharacter
    needs.push({
      goalId: detail.goalId,
      unitKey: `${detail.entityType}:${detail.entityId}`,
      priority,
      currentLevel: unit.xpLevel,
      currentXp: unit.xp,
      requiredLevel,
      manual: detail.config.manualXp,
      checkpoints: rankCheckpoints(detail, requiredLevel, levelRules),
    })
  }

  const allocation = levelRules
    ? allocateLevelXp(
        needs,
        params.inventoryXpBooks,
        levelRules,
        params.xpBookRarity
      )
    : new Map<string, never>()
  const ratioByGoalId = new Map<string, number>()
  const chargedXpByGoalId = new Map<string, number>()
  const poolXpAvailableByGoalId = new Map<string, number>()
  const goldByGoalId = new Map<string, number>()
  const remainingXpByGoalId = new Map<string, number>()
  const chainedFromLevelByGoalId = new Map<string, number>()
  const incomeXpByGoalId = new Map<string, number>()
  const checkpointIncomeXpByGoalId = new Map<
    string,
    ReadonlyMap<string, number>
  >()
  const manualXpGoalIds = new Set<string>()
  for (const need of needs) {
    if (need.manual && need.currentLevel < need.requiredLevel)
      manualXpGoalIds.add(need.goalId)
    const result = allocation.get(need.goalId)
    if (!result) continue
    ratioByGoalId.set(
      need.goalId,
      levelPotentialRatio(
        result.chainedFromLevel ?? need.currentLevel,
        result.potentialLevel,
        need.requiredLevel
      )
    )
    chargedXpByGoalId.set(need.goalId, result.chargedXp)
    poolXpAvailableByGoalId.set(need.goalId, result.poolXpAvailable)
    goldByGoalId.set(need.goalId, result.gold)
    remainingXpByGoalId.set(need.goalId, result.remainingXp)
    incomeXpByGoalId.set(need.goalId, result.incomeXp)
    if (result.checkpointIncomeXp)
      checkpointIncomeXpByGoalId.set(need.goalId, result.checkpointIncomeXp)
    if (result.chainedFromLevel !== null) {
      chainedFromLevelByGoalId.set(need.goalId, result.chainedFromLevel)
    }
  }
  return {
    ratioByGoalId,
    chargedXpByGoalId,
    poolXpAvailableByGoalId,
    goldByGoalId,
    remainingXpByGoalId,
    incomeXpByGoalId,
    checkpointIncomeXpByGoalId,
    manualXpGoalIds,
    chainedFromLevelByGoalId,
  }
}
