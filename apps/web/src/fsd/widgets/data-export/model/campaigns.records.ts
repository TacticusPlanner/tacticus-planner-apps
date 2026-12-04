import { campaignDescriptor } from "@workspace/game-catalog"
import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"
import type { CampaignId } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import {
  buildEffectiveCampaignEventProgress,
  campaignEventTrackKey,
} from "@/entities/player-data-override"
import type {
  BattleProgressOverride,
  CampaignEventProgressOverride,
} from "@/entities/player-data-override"
import { eventTrackMedalStats, trackMedalStats } from "@/features/daily-raids"

import type { ExportNames } from "./export-names"

/** Standard, Mirror, Elite and Elite Mirror are the storyline tiers; events are Standard or Extremis. */
type ExportCampaignType =
  | "Standard"
  | "Mirror"
  | "Elite"
  | "EliteMirror"
  | "EventStandard"
  | "EventExtremis"

export type ExportCampaign = {
  campaignId: string
  name: string
  type: ExportCampaignType
  battlesCompleted: number
  battlesTotal: number
  /** Battles completed against battles total, 0–100, rounded. */
  percent: number
  /** Null while the player's saved medal progress is not available. */
  medals: number | null
  maxMedals: number | null
  /** Event campaigns only. */
  challengesCompleted: number | null
  challengesTotal: number | null
}

export type ExportCampaignProgress = {
  campaigns: ExportCampaign[]
  eventCampaigns: ExportCampaign[]
}

export type CampaignInputs = {
  definitions: readonly CampaignDefinitionStorageModel[]
  battles: readonly CampaignBattleStorageModel[]
  progress: PlayerDataChunkDto<"campaign-progress"> | null
  eventProgress: PlayerDataChunkDto<"campaign-events-progress"> | null
  /** Saved manual event progress; empty when none or not loaded. */
  eventOverrides: readonly CampaignEventProgressOverride[]
  /** Saved per-battle medals; null when not loaded, which leaves medals empty. */
  battleOverrides: readonly BattleProgressOverride[] | null
}

const percentOf = (done: number, total: number) =>
  total > 0 ? Math.round((done / total) * 100) : 0

function storylineType(groupId: CampaignId, type: string): ExportCampaignType {
  const descriptor = campaignDescriptor(groupId, type)
  if (!descriptor) return "Standard"
  const elite = descriptor.difficultyToken === "elite"
  if (descriptor.isMirror) return elite ? "EliteMirror" : "Mirror"
  return elite ? "Elite" : "Standard"
}

function battlesByGroup(battles: readonly CampaignBattleStorageModel[]) {
  const byGroup = new Map<string, CampaignBattleStorageModel[]>()
  for (const battle of battles) {
    const group = byGroup.get(battle.campaignGroupId) ?? []
    group.push(battle)
    byGroup.set(battle.campaignGroupId, group)
  }
  return byGroup
}

function storylineCampaigns(
  inputs: CampaignInputs,
  byGroup: ReadonlyMap<string, CampaignBattleStorageModel[]>,
  names: ExportNames
): ExportCampaign[] {
  const frontier = new Map(
    (inputs.progress ?? []).map((entry) => [
      `${entry.tacticusCampaignId}|${entry.type}`,
      entry.highestCompletedBattleIndex,
    ])
  )
  return inputs.definitions
    .filter((definition) => definition.releaseType !== "event")
    .flatMap((definition): ExportCampaign[] => {
      const type = definition.types[0] ?? "Standard"
      const index = frontier.get(`${definition.groupId}|${type}`)
      if (index === undefined) return []
      const battles = (byGroup.get(definition.groupId) ?? []).filter(
        (battle) => battle.type === type && !battle.challenge
      )
      // The synced index is the frontier battle: every regular battle before it is cleared, the
      // same rule the medal count uses.
      const completed = battles.filter(
        (battle) => battle.battleIndex < index
      ).length
      const medals = inputs.battleOverrides
        ? trackMedalStats(battles, index, inputs.battleOverrides)
        : null
      return [
        {
          campaignId: definition.groupId,
          name: names.campaign(definition.groupId, type),
          type: storylineType(definition.groupId, type),
          battlesCompleted: completed,
          battlesTotal: battles.length,
          percent: percentOf(completed, battles.length),
          medals: medals?.medals ?? null,
          maxMedals: medals?.maxMedals ?? null,
          challengesCompleted: null,
          challengesTotal: null,
        },
      ]
    })
}

function eventCampaigns(
  inputs: CampaignInputs,
  byGroup: ReadonlyMap<string, CampaignBattleStorageModel[]>,
  names: ExportNames
): ExportCampaign[] {
  const effective = buildEffectiveCampaignEventProgress(
    inputs.eventProgress ?? [],
    inputs.eventOverrides
  )
  return inputs.definitions
    .filter((definition) => definition.releaseType === "event")
    .flatMap((definition) =>
      (["Standard", "Extremis"] as const).flatMap((type): ExportCampaign[] => {
        const progress = effective.get(
          campaignEventTrackKey(definition.groupId, type)
        )
        if (!progress) return []
        const groupBattles = (byGroup.get(definition.groupId) ?? []).filter(
          (battle) => battle.type === type
        )
        const regular = groupBattles.filter((battle) => !battle.challenge)
        const challengeIds = new Set<string>(
          groupBattles
            .filter((battle) => battle.challenge)
            .map((battle) => battle.id)
        )
        const completed = Math.min(
          progress.completedBattleCount,
          regular.length
        )
        const medals = inputs.battleOverrides
          ? eventTrackMedalStats(
              groupBattles,
              definition.groupId,
              type,
              progress,
              inputs.battleOverrides
            )
          : null
        return [
          {
            campaignId: definition.groupId,
            name: names.campaign(definition.groupId, type),
            type: type === "Standard" ? "EventStandard" : "EventExtremis",
            battlesCompleted: completed,
            battlesTotal: regular.length,
            percent: percentOf(completed, regular.length),
            medals: medals?.medals ?? null,
            maxMedals: medals?.maxMedals ?? null,
            challengesCompleted: progress.completedChallengeBattlesIds.filter(
              (id) => challengeIds.has(id)
            ).length,
            challengesTotal: challengeIds.size,
          },
        ]
      })
    )
}

/** The Campaign progress section: one row per campaign (and per event tier) with progress. */
export function buildCampaignProgress(
  inputs: CampaignInputs,
  names: ExportNames
): ExportCampaignProgress {
  const byGroup = battlesByGroup(inputs.battles)
  return {
    campaigns: storylineCampaigns(inputs, byGroup, names),
    eventCampaigns: eventCampaigns(inputs, byGroup, names),
  }
}
