import { useTranslation } from "react-i18next"
import {
  abilityBadgeIcon,
  allianceOrbIcon,
  goldIcon,
  orbIcon,
  raidTicketIcon,
  xpBookIcon,
} from "@workspace/game-catalog"
import type { GameIcon, QuestCrateStorageModel } from "@workspace/game-catalog"
import { rarityOrder } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

import { numberFormat } from "@/shared/lib"
import { foldResourceChips } from "@/shared/ui"
import type { ResourceChip } from "@/shared/ui"

type CrateReward = QuestCrateStorageModel["rewards"][number]
type RewardType = CrateReward["type"]

/**
 * A crate reward's game icon; ability badges and orbs take the featured hero's alliance art (orbs
 * fall back to the plain orb until the alliance is known).
 */
export function questRewardIcon(
  reward: CrateReward,
  alliance: string | null
): GameIcon | undefined {
  const rarity = reward.rarity ?? "Common"
  switch (reward.type) {
    case "Coins":
      return goldIcon()
    case "RaidTicket":
      return raidTicketIcon()
    case "XpBook":
      return xpBookIcon(rarity)
    case "AbilityBadge":
      return alliance ? abilityBadgeIcon(rarity, alliance) : undefined
    case "AscensionOrb":
      return alliance ? allianceOrbIcon(rarity, alliance) : orbIcon(rarity)
  }
}

const rarityIndex = (rarity: string | null | undefined) =>
  rarity ? rarityOrder.indexOf(rarity as Rarity) : -1

/**
 * The rewards still to earn as resource chips, the Goals page's grouping: one chip per reward type in
 * first-seen order, and a type that comes in two or more rarities (XP books, badges, orbs) folds
 * into one chip with the summed range, listing each rarity in a popover.
 */
export function useQuestRewardChips(
  rewards: readonly CrateReward[],
  alliance: string | null
): ResourceChip<RewardType>[] {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const number = numberFormat(i18n.language)
  const rarity = (value: string | null | undefined) =>
    value ? t(`progression:rarities.${value as Rarity}`) : ""
  const range = (min: number, max: number) =>
    min === max
      ? number.format(min)
      : t("quest:rewards.range", {
          min: number.format(min),
          max: number.format(max),
        })
  const byType = new Map<RewardType, CrateReward[]>()
  for (const reward of rewards) {
    byType.set(reward.type, [...(byType.get(reward.type) ?? []), reward])
  }
  return [...byType].flatMap(([type, list]) => {
    const parts = list
      .toSorted((a, b) => rarityIndex(a.rarity) - rarityIndex(b.rarity))
      .map((reward): ResourceChip<RewardType> => ({
        key: `${type}-${reward.rarity ?? ""}-${reward.maxRarity ?? ""}`,
        kind: type,
        icon: questRewardIcon(reward, alliance),
        name:
          type === "AbilityBadge" && reward.maxRarity
            ? t("quest:rewards.reward.AbilityBadgeRange", {
                rarity: rarity(reward.rarity),
                maxRarity: rarity(reward.maxRarity),
              })
            : t(`quest:rewards.reward.${type}`, {
                rarity: rarity(reward.rarity),
              }),
        text: range(reward.min, reward.max),
      }))
    const min = list.reduce((sum, reward) => sum + reward.min, 0)
    const max = list.reduce((sum, reward) => sum + reward.max, 0)
    return foldResourceChips(parts, {
      key: type,
      kind: type,
      name: t(`quest:rewards.total.${type}`),
      text: range(min, max),
    })
  })
}
