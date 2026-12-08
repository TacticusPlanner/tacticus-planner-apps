import type { BattleId, CampaignId } from "@workspace/game-domain"
import type { CampaignDescriptor } from "@workspace/game-catalog"

import { computeCampaignInsights } from "@/entities/campaign-insight"
import type {
  CampaignInsight,
  CampaignInsightUpgrade,
} from "@/entities/campaign-insight"
import type { Battle, EstimateResourceId } from "@/entities/goal-farming"

import { buildEventTracks } from "./plan-event-tracks"
import {
  compareFarmingSpots,
  summarizeFarmingSpots,
} from "./plan-farming-spots"
import type {
  PlanEventTrack,
  PlanFarmingInsights,
  PlanFarmingSpot,
} from "./use-plan-insights.domain"

/**
 * "Best campaigns/events to farm" over one set of nodes: every campaign (and event campaign) that
 * drops something the plan still farms, with what farming there takes and the goals it helps.
 * Ranked by the share of the still-needed items that drop there, most first, then by energy per
 * item, least first, so the order reads straight off the numbers each row shows.
 */
type FarmingInsightsInput = {
  needs: readonly { id: EstimateResourceId; count: number }[]
  upgradesById: ReadonlyMap<
    EstimateResourceId,
    CampaignInsightUpgrade<EstimateResourceId>
  >
  battlesById: ReadonlyMap<BattleId, Battle>
  /** Every catalog node, reached or not: tells an event-only material (no regular campaign drops
   *  it) apart. Defaults to `battlesById`. */
  allBattlesById?: ReadonlyMap<BattleId, Battle>
  /** The nodes the player has reached: an event track's node outside it shows locked. Defaults to
   *  every node. */
  reachedBattlesById?: ReadonlyMap<BattleId, Battle>
  isEventGroup: (groupId: CampaignId) => boolean
  resolveLabel: (descriptor: CampaignDescriptor, isEvent: boolean) => string
  provenance: ReadonlyMap<EstimateResourceId, ReadonlySet<string>>
  dailyEnergy: number
}

export function buildFarmingInsights(
  input: FarmingInsightsInput
): PlanFarmingInsights {
  const { campaignInsights, eventInsights } = computeCampaignInsights(
    [...input.needs],
    input.upgradesById,
    input.battlesById,
    input.isEventGroup,
    input.resolveLabel,
    Number.POSITIVE_INFINITY
  )
  const totalItems = totalNeededItems(input.needs)
  const farmingSpotsByInsightId = summarizeFarmingSpots(
    [...campaignInsights, ...eventInsights],
    input.battlesById,
    input.dailyEnergy,
    totalItems
  )

  const benefitingGoalIdsByInsightId = new Map<string, string[]>()
  for (const insight of [...campaignInsights, ...eventInsights]) {
    const goalIds = new Set<string>()
    for (const contribution of insight.contributions) {
      for (const goalId of input.provenance.get(contribution.upgradeId) ?? []) {
        goalIds.add(goalId)
      }
    }
    benefitingGoalIdsByInsightId.set(insight.id, [...goalIds])
  }

  const byCoverage = rankByCoverage(farmingSpotsByInsightId)
  return {
    campaignInsights: campaignInsights.toSorted(byCoverage),
    eventInsights: eventInsights.toSorted(byCoverage),
    farmingSpotsByInsightId,
    benefitingGoalIdsByInsightId,
  }
}

const totalNeededItems = (needs: FarmingInsightsInput["needs"]) =>
  needs.reduce((sum, need) => sum + need.count, 0)

/**
 * Plan › Campaign Events' rows: every event's tracks and whole event over `input.battlesById`
 * (every node), from that pass's `eventInsights`. A node outside `reachedBattlesById` shows locked.
 */
export function buildPlanEventTracks(
  input: FarmingInsightsInput,
  eventInsights: readonly CampaignInsight<EstimateResourceId>[]
): PlanEventTrack[] {
  return buildEventTracks({
    eventInsights,
    battlesById: input.battlesById,
    provenance: input.provenance,
    isEventOnly: (resourceId) =>
      isEventOnly(
        input.upgradesById.get(resourceId),
        input.allBattlesById ?? input.battlesById,
        input.isEventGroup
      ),
    isReached: (battleId) =>
      (input.reachedBattlesById ?? input.battlesById).has(battleId),
    dailyEnergy: input.dailyEnergy,
    totalItems: totalNeededItems(input.needs),
  })
}

/** Larger share of the needed items first, then less energy per item; unsummarised last. */
function rankByCoverage(spots: ReadonlyMap<string, PlanFarmingSpot>) {
  return (
    a: CampaignInsight<EstimateResourceId>,
    b: CampaignInsight<EstimateResourceId>
  ) => {
    const spotA = spots.get(a.id)
    const spotB = spots.get(b.id)
    if (!spotA || !spotB) return (spotA ? -1 : 0) + (spotB ? 1 : 0)
    const bySpot = compareFarmingSpots(spotA, spotB)
    return bySpot === 0 ? b.score - a.score : bySpot
  }
}

/** Whether only campaign events drop the resource: every node it drops at is an event node. */
export function isEventOnly(
  upgrade: CampaignInsightUpgrade<EstimateResourceId> | undefined,
  allBattlesById: ReadonlyMap<BattleId, Battle>,
  isEventGroup: (groupId: CampaignId) => boolean
): boolean {
  const groups = (upgrade?.farmLocations ?? []).flatMap((location) => {
    const battle = allBattlesById.get(location.battleId)
    return battle ? [battle.campaignGroupId] : []
  })
  return groups.length > 0 && groups.every((groupId) => isEventGroup(groupId))
}
