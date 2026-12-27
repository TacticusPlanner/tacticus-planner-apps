import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"
import type { Rarity, UnitId } from "@workspace/game-domain"

import type { EventBattlePoints } from "@/features/daily-raids"
import {
  battleSkulls,
  bestTeamPower,
  hreRaidPoints,
} from "@/entities/hre-mission"
import type { HreCampaignScoring } from "@/entities/hre-mission"

type PointsBattle = Pick<
  CampaignBattleStorageModel,
  | "id"
  | "campaignGroupId"
  | "type"
  | "energyCost"
  | "enemyPower"
  | "slots"
  | "alliesFactions"
  | "lightningVictoryTurns"
  | "rarityCap"
>

type PointsCampaign = Pick<
  CampaignDefinitionStorageModel,
  "groupId" | "releaseType" | "coreCharacters"
>

/** A character of the roster at the power it fights with. */
export type PoweredUnit = { id: UnitId; faction: string; power: number }

/**
 * The event points one raid of each battle pays, with the skulls they count. A battle's skulls
 * compare its enemy power with the strongest team of the factions it allows, at the battle's rarity
 * cap (campaign events). The game doesn't count the characters the campaign asks for: Fall of Cadia
 * Mirror Elite 36 shows 1 skull to a player whose team with them would make it 4. A Lightning Victory
 * counts unless the player marked it missed (`missedLightning`). A battle nobody of the roster can
 * fight is left out.
 */
export function hreBattlePoints({
  scoring,
  battles,
  campaigns,
  rosterAt,
  borrowedPower,
  missedLightning,
}: {
  scoring: HreCampaignScoring
  battles: readonly PointsBattle[]
  campaigns: readonly PointsCampaign[]
  /** The roster under a rarity cap; null is no cap. */
  rosterAt: (cap: Rarity | null) => readonly PoweredUnit[]
  /** The power of a character the game lends at the cap; null when unknown. */
  borrowedPower: (characterId: UnitId, cap: Rarity) => number | null
  missedLightning: ReadonlySet<string>
}): EventBattlePoints {
  const campaignById = new Map(
    campaigns.map((campaign) => [campaign.groupId, campaign])
  )
  const pointsByBattleId = new Map<string, number>()
  const skullsByBattleId = new Map<string, number>()
  for (const battle of battles) {
    const campaign = campaignById.get(battle.campaignGroupId)
    const cap = battle.rarityCap ?? null
    const powers = new Map(
      rosterAt(cap)
        .filter((unit) =>
          battle.alliesFactions.some((faction) => faction === unit.faction)
        )
        .map((unit) => [unit.id, unit.power])
    )
    // The Standard battles of a campaign event lend the campaign's characters at the cap.
    if (
      campaign?.releaseType === "event" &&
      battle.type === "Standard" &&
      cap !== null
    ) {
      for (const id of campaign.coreCharacters) {
        powers.set(
          id,
          Math.max(powers.get(id) ?? 0, borrowedPower(id, cap) ?? 0)
        )
      }
    }
    const teamPower = bestTeamPower(battle.slots, [...powers.values()])
    if (teamPower <= 0) continue
    const skulls = battleSkulls(battle.enemyPower, teamPower)
    skullsByBattleId.set(battle.id, skulls)
    pointsByBattleId.set(
      battle.id,
      hreRaidPoints(scoring, {
        energyCost: battle.energyCost,
        enemyPower: battle.enemyPower,
        skulls,
        lightningVictory:
          battle.lightningVictoryTurns !== null &&
          !missedLightning.has(battle.id),
      })
    )
  }
  return { pointsByBattleId, skullsByBattleId }
}
