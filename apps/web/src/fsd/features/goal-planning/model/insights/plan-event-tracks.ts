import { campaignIcon } from "@workspace/game-catalog"
import type { BattleId } from "@workspace/game-domain"

import { eventTier } from "@/entities/campaign-insight"
import { firstDifference } from "@/shared/lib"
import type {
  CampaignEventTier,
  CampaignInsight,
  CampaignInsightContribution,
} from "@/entities/campaign-insight"
import type { Battle, EstimateResourceId } from "@/entities/goal-farming"

import {
  cheapestFarmingNodes,
  compareFarmingSpots,
  farmingSpotOf,
} from "./plan-farming-spots"
import type {
  PlanEventTrack,
  PlanEventTrackMaterial,
} from "./use-plan-insights.domain"

/**
 * The Campaign Events planner's rows: each event campaign split into its Standard and Extremis
 * tracks (Challenge nodes fold into their track), with every still-needed resource the track drops
 * at its cheapest node there, the energy that takes and the goals it is for. A track that drops
 * nothing the plan needs is left out. Each tier is ranked on its own like "Best events to farm":
 * the larger share of the plan's needed items first, then less energy per item.
 */
export function buildEventTracks(input: {
  eventInsights: readonly CampaignInsight<EstimateResourceId>[]
  battlesById: ReadonlyMap<BattleId, Battle>
  provenance: ReadonlyMap<EstimateResourceId, ReadonlySet<string>>
  dailyEnergy: number
  /** Every still-needed item the plan farms, the denominator of each track's `coverage`. */
  totalItems: number
}): PlanEventTrack[] {
  const tracks: PlanEventTrack[] = []
  for (const insight of input.eventInsights) {
    const byTier = new Map<
      CampaignEventTier,
      CampaignInsightContribution<EstimateResourceId>[]
    >()
    for (const contribution of insight.contributions) {
      const tier = eventTier(
        contribution.campaignGroupId,
        contribution.type,
        contribution.challenge
      )
      if (!tier) continue
      const list = byTier.get(tier) ?? []
      list.push(contribution)
      byTier.set(tier, list)
    }

    for (const [tier, contributions] of byTier) {
      const cheapestById = cheapestFarmingNodes(
        contributions,
        input.battlesById
      )
      if (cheapestById.size === 0) continue
      const materials: PlanEventTrackMaterial[] = [...cheapestById].map(
        ([resourceId, node]) => ({
          resourceId,
          count: node.count,
          battleId: node.battleId,
          campaignGroupId: node.battle.campaignGroupId,
          type: node.battle.type,
          challenge: node.battle.challenge,
          nodeNumber: node.battle.nodeNumber,
          runs: node.runs,
          energy: node.energy,
          goalIds: [...(input.provenance.get(resourceId) ?? [])],
        })
      )
      // The track's own art (Extremis has its own icon), from any of its nodes.
      const first = contributions[0]
      tracks.push({
        id: `${insight.id}:${tier}`,
        eventId: insight.id,
        label: insight.label,
        icon: first
          ? (campaignIcon(first.campaignGroupId, first.type, first.challenge) ??
            insight.icon)
          : insight.icon,
        tier,
        // The costliest first, as V1 listed them: what the event's energy mostly goes on.
        materials: materials.toSorted((a, b) =>
          firstDifference(b.energy - a.energy, b.count - a.count)
        ),
        spot: farmingSpotOf(cheapestById, input.dailyEnergy, input.totalItems),
        goalIds: [
          ...new Set(materials.flatMap((material) => material.goalIds)),
        ],
      })
    }
  }
  return tracks.toSorted((a, b) =>
    firstDifference(
      compareFarmingSpots(a.spot, b.spot),
      a.label.localeCompare(b.label)
    )
  )
}
