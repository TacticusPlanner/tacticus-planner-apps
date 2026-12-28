import type { OnslaughtRewardStorageModel } from "@workspace/game-catalog"
import type { Progression, Rarity } from "@workspace/game-domain"

import {
  onslaughtReward,
  progressForAlliance,
} from "@/entities/player-data-override"
import type { OnslaughtProgress } from "@/entities/player-data-override"

import {
  isMythicProgression,
  progressionRarityOf,
  regularOnslaughtRewardKey,
  regularOnslaughtYield,
} from "@/entities/goal-farming"
import type { EstimateOutcome, FlatSupplier } from "@/entities/goal-farming"

/** The Onslaught reward tier that applies to a character at `currentProgression` — Mythic once the
 *  character's *current* progression is in the Mythic tier, otherwise its current rarity's regular
 *  reward. Keyed only on current progression, never the goal target
 *  (align-acquisition-source-yield-estimates). */
export function onslaughtRewardKeyForProgression(currentProgression: string) {
  return isMythicProgression(currentProgression as Progression)
    ? ("Mythic" as const)
    : regularOnslaughtRewardKey(progressionRarityOf(currentProgression))
}

/** The average shards one Onslaught run yields for a character of `alliance` whose goal starts at
 *  `currentProgression` (the later of the unit's roster progression and the goal's start), from the
 *  player's saved Onslaught position. Below Mythic, `shardsByRarity` (the goal's remaining regular
 *  shards per farming rarity) averages the yield over the rarities the goal farms in, the same way
 *  the saved-goal estimate does (apps#946); without it, the start rarity's row is used.
 *  `progressSet` is false when the player never saved that alliance (0 shards/run, the UI prompts to
 *  set it); `available` is false when there is no position or the saved sector/tier has no reward
 *  row for that progression — shared by the create form's preview and the Edit goal dialog so both
 *  show the same yield. */
export function onslaughtShardsPerRun(params: {
  progress: OnslaughtProgress
  rewards: readonly OnslaughtRewardStorageModel[]
  alliance: string
  currentProgression: Progression
  shardsByRarity?: Partial<Record<Rarity, number>>
}): { shardsPerRun: number; available: boolean; progressSet: boolean } {
  const position = progressForAlliance(params.progress, params.alliance)
  if (!position)
    return { shardsPerRun: 0, available: false, progressSet: false }
  const rewardFor = (key: Parameters<typeof onslaughtReward>[3]) =>
    onslaughtReward(params.rewards, position.sector, position.tier, key)
  if (isMythicProgression(params.currentProgression)) {
    const reward = rewardFor("Mythic")
    return reward
      ? {
          shardsPerRun: (reward.min + reward.max) / 2,
          available: true,
          progressSet: true,
        }
      : { shardsPerRun: 0, available: false, progressSet: true }
  }
  const regular = regularOnslaughtYield({
    shards: 0,
    shardsByRarity: params.shardsByRarity,
    fallbackRarity: progressionRarityOf(params.currentProgression),
    rewardFor,
  })
  return regular
    ? {
        shardsPerRun: regular.avgShardsPerRun,
        available: true,
        progressSet: true,
      }
    : { shardsPerRun: 0, available: false, progressSet: true }
}

/** The Onslaught supplier of a character still locked, whose Unlock goal is created along with its
 *  Ascension: it starts the day after the unlock's own estimate ends, never on Day 1, as the saved
 *  goals' plan does (`FlatSupplier.afterGoalId`). Null when the unlock can't be farmed. */
export function supplyAfterUnlock(
  supplier: FlatSupplier,
  unlock: EstimateOutcome
): FlatSupplier | null {
  if (unlock.status === "Blocked") return null
  const firstDayIndex = Math.max(1, unlock.days)
  return {
    ...supplier,
    supplyOnDay: (dayIndex) =>
      dayIndex < firstDayIndex ? 0 : supplier.supplyOnDay(dayIndex),
  }
}

/** Whether the player saved an Onslaught position for `alliance` — drives the create form's and the
 *  Edit goal dialog's "Set your Onslaught progress" prompt. An alliance the API reports as unset
 *  (its Stone 1 placeholder) counts as not saved. */
export function isOnslaughtProgressSaved(
  progress: OnslaughtProgress | undefined,
  alliance: string | undefined
): boolean {
  return !!progress && !!progressForAlliance(progress, alliance ?? "Imperial")
}
