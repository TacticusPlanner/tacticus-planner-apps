import type { CampaignBattleStorageModel } from "@workspace/game-catalog"

/** One reward a win pays, as the battle dialog lists it. */
export interface CampaignWinReward {
  id: string
  /** The amount every win pays; absent for a reward that only has a chance to drop. */
  amount?: { min: number; max: number }
  /** The chance it drops, 0–1, for a reward that only has a chance to drop. */
  chance?: number
  /** With `amount`: the chance of one more on top of it (Elite battles list the item in both). */
  extraChance?: number
  /** Pieces per win on average: the amount's midpoint plus the chance of one (more). */
  perWin: number
  /** `perWin` for each energy the battle costs; absent for a battle that costs none. */
  perEnergy?: number
}

/** A one-time reward: for the first win with 1, 2 or 3 medals, or for an event milestone. */
export interface CampaignOneTimeReward {
  id: string
  amount: { min: number; max: number }
  medals?: number
  milestone?: "Bronze" | "Silver" | "Gold"
}

const MILESTONE_ORDER = { Bronze: 0, Silver: 1, Gold: 2 } as const

/**
 * What a battle pays: every win's rewards (the item it can drop first, gold last), each with its
 * drop rate and the pieces it gives per energy spent, then the one-time rewards for medals and
 * event milestones.
 */
export function campaignBattleRewards(
  battle: Pick<CampaignBattleStorageModel, "rewards" | "energyCost">
): { perWin: CampaignWinReward[]; oneTime: CampaignOneTimeReward[] } {
  const { guaranteed, potential, medals, milestones } = battle.rewards
  const perEnergy = (perWin: number) =>
    battle.energyCost > 0 ? perWin / battle.energyCost : undefined
  const chances = potential.map((reward) => {
    const chance = reward.effectiveRate ?? 0
    const sure = guaranteed.find((entry) => entry.id === reward.id)
    const perWin = (sure ? (sure.min + sure.max) / 2 : 0) + chance
    return sure
      ? {
          id: reward.id,
          amount: { min: sure.min, max: sure.max },
          extraChance: chance,
          perWin,
          perEnergy: perEnergy(perWin),
        }
      : { id: reward.id, chance, perWin, perEnergy: perEnergy(perWin) }
  })
  const sureOnly = guaranteed
    .filter((entry) => potential.every((reward) => reward.id !== entry.id))
    .map((entry) => {
      const perWin = (entry.min + entry.max) / 2
      return {
        id: entry.id,
        amount: { min: entry.min, max: entry.max },
        perWin,
        perEnergy: perEnergy(perWin),
      }
    })
    // Gold, which every battle pays, goes last.
    .toSorted((a, b) => Number(a.id === "gold") - Number(b.id === "gold"))
  const oneTime: CampaignOneTimeReward[] = [
    ...medals
      .toSorted((a, b) => a.medals - b.medals)
      .map((entry) => ({
        id: entry.id,
        amount: { min: entry.min, max: entry.max },
        medals: entry.medals,
      })),
    ...milestones
      .toSorted(
        (a, b) => MILESTONE_ORDER[a.milestone] - MILESTONE_ORDER[b.milestone]
      )
      .map((entry) => ({
        id: entry.id,
        amount: { min: entry.min, max: entry.max },
        milestone: entry.milestone,
      })),
  ]
  return { perWin: [...chances, ...sureOnly], oneTime }
}
