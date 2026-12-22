// Event-campaign eligibility used by use-eligible-campaign-battles.ts and the slice index.
// Event-campaign progress maps come from
// `buildEffectiveCampaignEventProgress` (entities/player-data-override), which merges manual
// overrides over synced progress; the key builder is the entity's own, so the two cannot drift.

import type { PlayerDataChunkDto } from "@workspace/player-data"

import { campaignEventTrackKey } from "./campaign-event-progress"
import type { EffectiveCampaignEventProgress } from "./campaign-event-progress"
import { isStandingBattleFrontier, isStandingBattleReached } from "@/shared/lib"

export type CampaignEventProgressEntry = EffectiveCampaignEventProgress
export const campaignEventProgressKey = campaignEventTrackKey

export type CampaignProgressEntry = {
  highestCompletedBattleIndex: number
}

export function campaignProgressKey(campaignGroupId: string, type: string) {
  return `${campaignGroupId}:${type}`
}

export function buildCampaignProgressByKey(
  entries: readonly PlayerDataChunkDto<"campaign-progress">[number][]
): ReadonlyMap<string, CampaignProgressEntry> {
  return new Map(
    entries.map((progress) => [
      campaignProgressKey(progress.tacticusCampaignId, progress.type),
      { highestCompletedBattleIndex: progress.highestCompletedBattleIndex },
    ])
  )
}

// Whether the player has reached a standing-campaign battle, per the `campaign-progress` high-water
// mark (already synced for the Progress page) — the shared `isStandingBattleReached` rule, so Today
// and goal estimates gate the same set. The frontier is reached but not raidable; `manualBattleIds`
// marks it. `battleIndex` — not `nodeNumber` — is the field this chunk is
// keyed against (see Battle's own doc comment): zero-based, assigned independently within each
// {campaignGroupId, type} track, and covering challenge and non-challenge battles alike.
// `campaign-progress` carries no separate completed-challenge-ids list (unlike
// `campaign-events-progress`), so a challenge battle is gated by this same comparison, not treated as
// reachable in any order.
function isStandingTrackBattleReached<
  TBattle extends {
    campaignGroupId: string
    type: string
    battleIndex: number
  },
>(
  battle: TBattle,
  campaignProgressByKey: ReadonlyMap<string, CampaignProgressEntry>
): boolean {
  const progress = campaignProgressByKey.get(
    campaignProgressKey(battle.campaignGroupId, battle.type)
  )
  return isStandingBattleReached(
    battle.battleIndex,
    progress?.highestCompletedBattleIndex
  )
}

// An event campaign's two tiers: Extremis opens only once the Standard tier is cleared (the
// datamine's `eventExtremis{n}` unlock condition is `completedCampaigns: [eventStandard{n}]`).
const EVENT_STANDARD_TYPE = "Standard"
const EVENT_EXTREMIS_TYPE = "Extremis"

type EventBattle = {
  id: string
  campaignGroupId: string
  type: string
  challenge: boolean
  nodeNumber: number
}

/**
 * Each event campaign's number of regular (non-challenge) Standard nodes, from the catalog battles
 * passed in: beating all of them clears the Standard tier and opens Extremis.
 */
function standardNodeCountByGroup(
  battles: readonly EventBattle[],
  eventCampaignIds: ReadonlySet<string>
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()
  for (const battle of battles) {
    if (
      !eventCampaignIds.has(battle.campaignGroupId) ||
      battle.type !== EVENT_STANDARD_TYPE ||
      battle.challenge
    )
      continue
    counts.set(
      battle.campaignGroupId,
      (counts.get(battle.campaignGroupId) ?? 0) + 1
    )
  }
  return counts
}

// Whether an event track is open to the player. Standard is open once it has progress; Extremis
// also needs the Standard tier cleared, or a beaten Extremis node (the game reports only beaten
// battles, so one proves the tier is open; it also keeps a manual Extremis count working without a
// matching Standard one). The game can report an Extremis entry with nothing beaten before the
// tier opens, so an entry alone is not enough: that made Extremis node 1 farmable mid-Standard.
function isEventTrackOpen(
  battle: EventBattle,
  progress: CampaignEventProgressEntry,
  campaignEventProgressByKey: ReadonlyMap<string, CampaignEventProgressEntry>,
  standardNodeCounts: ReadonlyMap<string, number>
): boolean {
  if (battle.type !== EVENT_EXTREMIS_TYPE) return true
  if (progress.completedBattleCount > 0) return true
  const standard = campaignEventProgressByKey.get(
    campaignEventProgressKey(battle.campaignGroupId, EVENT_STANDARD_TYPE)
  )
  const standardNodes = standardNodeCounts.get(battle.campaignGroupId)
  return (
    standard !== undefined &&
    standard.battleSource !== "none" &&
    standardNodes !== undefined &&
    standard.completedBattleCount >= standardNodes
  )
}

// Whether the player has actually reached an event-campaign battle's node, per the
// `campaign-events-progress` high-water mark — a separate, unambiguous signal from
// `live-progress.battleAttempts` (which can't tell Standard/Extremis tiers apart; see
// daily-raids-today spec, "Only the active campaign event is farmable"). Non-challenge nodes are
// numbered sequentially from 1 within each {campaignGroupId, type} track, so reaching node N
// requires having completed nodes 1..N-1, in a track that is open (see `isEventTrackOpen`);
// challenge nodes are optional/any-order, so they're gated by exact battle-id membership instead.
// No progress entry at all means the tier hasn't been started, i.e. not reached.
function isEventNodeReached(
  battle: EventBattle,
  campaignEventProgressByKey: ReadonlyMap<string, CampaignEventProgressEntry>,
  standardNodeCounts: ReadonlyMap<string, number>
): boolean {
  const progress = campaignEventProgressByKey.get(
    campaignEventProgressKey(battle.campaignGroupId, battle.type)
  )
  if (!progress) return false
  if (battle.challenge)
    return progress.completedChallengeBattlesIds.includes(battle.id)
  // A track can have an entry only because of a challenge override (or a legacy all-null one);
  // with neither a synced nor a manual battle count its regular nodes are not reached, not node 1.
  return (
    progress.battleSource !== "none" &&
    battle.nodeNumber <= progress.completedBattleCount + 1 &&
    isEventTrackOpen(
      battle,
      progress,
      campaignEventProgressByKey,
      standardNodeCounts
    )
  )
}

// The next unbeaten regular node of a reached event track: playable, but not raidable yet.
function isEventFrontier(
  battle: EventBattle,
  campaignEventProgressByKey: ReadonlyMap<string, CampaignEventProgressEntry>
): boolean {
  if (battle.challenge) return false
  const progress = campaignEventProgressByKey.get(
    campaignEventProgressKey(battle.campaignGroupId, battle.type)
  )
  return (
    progress !== undefined &&
    progress.battleSource !== "none" &&
    battle.nodeNumber === progress.completedBattleCount + 1
  )
}

export function availableCampaignBattles<
  TBattle extends {
    id: string
    campaignGroupId: string
    type: string
    challenge: boolean
    nodeNumber: number
    battleIndex: number
  },
>(
  battles: TBattle[],
  eventCampaignIds: ReadonlySet<string>,
  activeCampaignEventId: string | null | undefined,
  campaignEventProgressByKey: ReadonlyMap<string, CampaignEventProgressEntry>,
  campaignProgressByKey: ReadonlyMap<string, CampaignProgressEntry> = new Map()
) {
  const standardNodeCounts = standardNodeCountByGroup(battles, eventCampaignIds)
  return battles.filter((battle) => {
    if (!eventCampaignIds.has(battle.campaignGroupId)) {
      return isStandingTrackBattleReached(battle, campaignProgressByKey)
    }
    if (battle.campaignGroupId !== activeCampaignEventId) return false
    return isEventNodeReached(
      battle,
      campaignEventProgressByKey,
      standardNodeCounts
    )
  })
}

/**
 * The battles the player has reached by progress alone: `availableCampaignBattles` without the
 * running-event check, so an event campaign's reached nodes count while it is not running. Plan >
 * Insights reads it to rank campaigns and events by the nodes the player has unlocked; raids never
 * do, since a stopped event cannot be raided.
 */
export function progressReachedCampaignBattles<
  TBattle extends {
    id: string
    campaignGroupId: string
    type: string
    challenge: boolean
    nodeNumber: number
    battleIndex: number
  },
>(
  battles: TBattle[],
  eventCampaignIds: ReadonlySet<string>,
  campaignEventProgressByKey: ReadonlyMap<string, CampaignEventProgressEntry>,
  campaignProgressByKey: ReadonlyMap<string, CampaignProgressEntry> = new Map()
) {
  const standardNodeCounts = standardNodeCountByGroup(battles, eventCampaignIds)
  return battles.filter((battle) =>
    eventCampaignIds.has(battle.campaignGroupId)
      ? isEventNodeReached(
          battle,
          campaignEventProgressByKey,
          standardNodeCounts
        )
      : isStandingTrackBattleReached(battle, campaignProgressByKey)
  )
}

/**
 * The battles that must be played rather than raided, since raids need 3 medals: every frontier
 * (reached but never beaten: a standing track's frontier, or an event track's next unbeaten regular
 * node) and every battle the player's battle progress overrides record with fewer than 3 medals.
 * They stay farmable by default; the account's "Raidable only" drops them (`planFarmableBattles`).
 */
export function manualBattleIds<
  TBattle extends {
    id: string
    campaignGroupId: string
    type: string
    challenge: boolean
    nodeNumber: number
    battleIndex: number
  },
>(
  battles: readonly TBattle[],
  eventCampaignIds: ReadonlySet<string>,
  campaignProgressByKey: ReadonlyMap<string, CampaignProgressEntry>,
  campaignEventProgressByKey: ReadonlyMap<string, CampaignEventProgressEntry>,
  battleOverrides: readonly { battleId: string; medals: number }[]
): ReadonlySet<string> {
  const ids = new Set(
    battleOverrides
      .filter((entry) => entry.medals < 3)
      .map((entry) => entry.battleId)
  )
  for (const battle of battles) {
    if (eventCampaignIds.has(battle.campaignGroupId)) {
      if (isEventFrontier(battle, campaignEventProgressByKey))
        ids.add(battle.id)
      continue
    }
    const progress = campaignProgressByKey.get(
      campaignProgressKey(battle.campaignGroupId, battle.type)
    )
    if (
      isStandingBattleFrontier(
        battle.battleIndex,
        progress?.highestCompletedBattleIndex
      )
    )
      ids.add(battle.id)
  }
  return ids
}

/**
 * The reached battles a plan may farm (spec: plan-raidable-only). With `raidableOnly` the manual ones
 * are left out; without it they stay, marked `manual`, so a raidable battle wins a tie with them.
 */
export function planFarmableBattles<TBattle extends { id: string }>(
  reachedBattles: readonly TBattle[],
  manualIds: ReadonlySet<string>,
  raidableOnly: boolean
): (TBattle & { manual?: boolean })[] {
  if (raidableOnly)
    return reachedBattles.filter((battle) => !manualIds.has(battle.id))
  return reachedBattles.map((battle) =>
    manualIds.has(battle.id) ? { ...battle, manual: true } : battle
  )
}
