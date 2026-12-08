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

type EventTracksInput = {
  eventInsights: readonly CampaignInsight<EstimateResourceId>[]
  battlesById: ReadonlyMap<BattleId, Battle>
  provenance: ReadonlyMap<EstimateResourceId, ReadonlySet<string>>
  /** Whether only campaign events drop the resource (no regular campaign node). */
  isEventOnly?: (resourceId: EstimateResourceId) => boolean
  /** Whether the player has reached the node; every node counts as reached without it. */
  isReached?: (battleId: BattleId) => boolean
  dailyEnergy: number
  /** Every still-needed item the plan farms, the denominator of each track's `coverage`. */
  totalItems: number
}

type Contribution = CampaignInsightContribution<EstimateResourceId>

/**
 * The Campaign Events planner's rows: each event campaign split into its Standard and Extremis
 * tracks (Challenge nodes fold into their track), with every still-needed resource the track drops
 * at its cheapest node there, the energy that takes and the goals it is for. A track that drops
 * nothing the plan needs is left out. Each event also gets a whole-event row over both tracks. Tracks rank by how many needed items only events drop, then
 * like "Best events to farm": the larger share of the plan's needed items, then less energy per item.
 */
export function buildEventTracks(input: EventTracksInput): PlanEventTrack[] {
  const tracks = input.eventInsights.flatMap((insight) => {
    const byTier = contributionsByTier(insight.contributions)
    // Each track on its own, then the whole event: both tracks at once, each need at the cheaper
    // of their nodes, as a player spends an event's energy.
    const groups: [PlanEventTrack["tier"], Contribution[]][] = [
      ...byTier,
      ["event", [...byTier.values()].flat()],
    ]
    return groups.flatMap(([tier, contributions]) => {
      const track = eventTrackOf(input, insight, tier, contributions)
      return track ? [track] : []
    })
  })
  // Most event-only items first: what only an event can farm is the reason to plan one.
  return tracks.toSorted((a, b) =>
    firstDifference(
      b.eventOnlyItemCount - a.eventOnlyItemCount,
      compareFarmingSpots(a.spot, b.spot),
      a.label.localeCompare(b.label)
    )
  )
}

function contributionsByTier(
  contributions: readonly Contribution[]
): Map<CampaignEventTier, Contribution[]> {
  const byTier = new Map<CampaignEventTier, Contribution[]>()
  for (const contribution of contributions) {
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
  return byTier
}

/** One track's row, or undefined when it drops nothing the plan needs. */
function eventTrackOf(
  input: EventTracksInput,
  insight: CampaignInsight<EstimateResourceId>,
  tier: PlanEventTrack["tier"],
  contributions: readonly Contribution[]
): PlanEventTrack | undefined {
  const cheapestById = cheapestFarmingNodes(contributions, input.battlesById)
  if (cheapestById.size === 0) return undefined
  const materials: PlanEventTrackMaterial[] = [...cheapestById].map(
    ([resourceId, node]) => ({
      resourceId,
      count: node.count,
      battleId: node.battleId,
      campaignGroupId: node.battle.campaignGroupId,
      type: node.battle.type,
      challenge: node.battle.challenge,
      nodeNumber: node.battle.nodeNumber,
      tier:
        eventTier(
          node.battle.campaignGroupId,
          node.battle.type,
          node.battle.challenge
        ) ?? "standard",
      runs: node.runs,
      energy: node.energy,
      goalIds: [...(input.provenance.get(resourceId) ?? [])],
      eventOnly: input.isEventOnly?.(resourceId) ?? false,
      reached: input.isReached?.(node.battleId) ?? true,
    })
  )
  // The track's own art (Extremis has its own icon), from any of its nodes; the event's for both.
  const first = tier === "event" ? undefined : contributions[0]
  return {
    id: `${insight.id}:${tier}`,
    eventId: insight.id,
    label: insight.label,
    icon: first
      ? (campaignIcon(first.campaignGroupId, first.type, first.challenge) ??
        insight.icon)
      : insight.icon,
    tier,
    // Event-only first (nowhere else drops them), then the costliest, as V1 listed them.
    materials: materials.toSorted((a, b) =>
      firstDifference(
        Number(b.eventOnly) - Number(a.eventOnly),
        b.energy - a.energy,
        b.count - a.count
      )
    ),
    eventOnlyItemCount: itemCount(materials, (material) => material.eventOnly),
    lockedItemCount: itemCount(materials, (material) => !material.reached),
    spot: farmingSpotOf(cheapestById, input.dailyEnergy, input.totalItems),
    goalIds: [...new Set(materials.flatMap((material) => material.goalIds))],
  }
}

const itemCount = (
  materials: readonly PlanEventTrackMaterial[],
  matches: (material: PlanEventTrackMaterial) => boolean
) =>
  materials
    .filter((material) => matches(material))
    .reduce((sum, material) => sum + material.count, 0)
