import type { BattleId } from "@workspace/game-domain"

import type {
  CampaignInsight,
  CampaignInsightContribution,
} from "@/entities/campaign-insight"
import type { Battle, EstimateResourceId } from "@/entities/goal-farming"

import { addRuns, farmingDays } from "./plan-farming-days"
import type { RunsByBattle } from "./plan-farming-days"
import type { PlanFarmingSpot } from "./use-plan-insights.domain"

/** Where one still-needed resource is cheapest to farm among a set of nodes. */
export interface CheapestFarmingNode {
  battleId: BattleId
  battle: Battle
  /** Raids to drop `count` there. */
  runs: number
  /** Still-needed items of the resource. */
  count: number
  /** `runs` × the node's energy cost. */
  energy: number
}

/** For each resource in `contributions`, the node that drops all of its still-needed count for the
 *  least energy. A resource with no node that costs energy and drops it is left out. */
export function cheapestFarmingNodes(
  contributions: readonly CampaignInsightContribution<EstimateResourceId>[],
  battlesById: ReadonlyMap<BattleId, Battle>
): Map<EstimateResourceId, CheapestFarmingNode> {
  // A resource's need is split across one contribution per goal need and node; sum per node.
  const countByNode = new Map<
    EstimateResourceId,
    Map<BattleId, { count: number; dropRate: number }>
  >()
  for (const contribution of contributions) {
    if (contribution.dropRate <= 0) continue
    const nodes =
      countByNode.get(contribution.upgradeId) ??
      new Map<BattleId, { count: number; dropRate: number }>()
    const node = nodes.get(contribution.battleId) ?? {
      count: 0,
      dropRate: contribution.dropRate,
    }
    node.count += contribution.count
    nodes.set(contribution.battleId, node)
    countByNode.set(contribution.upgradeId, nodes)
  }

  const cheapestById = new Map<EstimateResourceId, CheapestFarmingNode>()
  for (const [resourceId, nodes] of countByNode) {
    const options = [...nodes].flatMap(([battleId, node]) => {
      const battle = battlesById.get(battleId)
      if (!battle || battle.energyCost <= 0) return []
      const runs = Math.ceil(node.count / node.dropRate)
      return [
        {
          battleId,
          battle,
          runs,
          count: node.count,
          energy: runs * battle.energyCost,
        },
      ]
    })
    const cheapest = options.toSorted((a, b) => a.energy - b.energy)[0]
    if (cheapest) cheapestById.set(resourceId, cheapest)
  }
  return cheapestById
}

/** What farming the given cheapest nodes takes: energy, items, days at `dailyEnergy` and the share of
 *  `totalItems`. */
export function farmingSpotOf(
  cheapestById: ReadonlyMap<EstimateResourceId, CheapestFarmingNode>,
  dailyEnergy: number,
  totalItems: number
): PlanFarmingSpot {
  let energy = 0
  let itemCount = 0
  const runsByBattle: RunsByBattle = new Map()
  for (const cheapest of cheapestById.values()) {
    energy += cheapest.energy
    itemCount += cheapest.count
    addRuns(
      runsByBattle,
      cheapest.battleId,
      cheapest.runs,
      cheapest.battle.dailyAttempts
    )
  }
  return {
    resourceCount: cheapestById.size,
    energy,
    days: farmingDays(energy, runsByBattle, dailyEnergy),
    itemCount,
    coverage: totalItems > 0 ? itemCount / totalItems : 0,
  }
}

/** What farming each recommended campaign/event would take: how many of the plan's still-needed
 *  resources drop there, and the energy (and days at `dailyEnergy`) to clear them all at the most
 *  energy-efficient node the campaign has for each. Keyed by the insight's `id`. */
export function summarizeFarmingSpots(
  insights: readonly CampaignInsight<EstimateResourceId>[],
  battlesById: ReadonlyMap<BattleId, Battle>,
  dailyEnergy: number,
  /** Every still-needed item the plan farms, the denominator of `coverage`. */
  totalItems = 0
): Map<string, PlanFarmingSpot> {
  const spots = new Map<string, PlanFarmingSpot>()
  for (const insight of insights) {
    const cheapestById = cheapestFarmingNodes(
      insight.contributions,
      battlesById
    )
    // A resource with no usable node still counts toward `resourceCount` as before.
    const resourceCount = new Set(
      insight.contributions
        .filter((contribution) => contribution.dropRate > 0)
        .map((contribution) => contribution.upgradeId)
    ).size
    spots.set(insight.id, {
      ...farmingSpotOf(cheapestById, dailyEnergy, totalItems),
      resourceCount,
    })
  }
  return spots
}

/** Energy to farm one of the needed items there. */
const energyPerItem = (spot: PlanFarmingSpot) =>
  spot.itemCount > 0 ? spot.energy / spot.itemCount : Number.POSITIVE_INFINITY

/** Larger share of the needed items first, then less energy per item; 0 on a tie. */
export function compareFarmingSpots(
  a: PlanFarmingSpot,
  b: PlanFarmingSpot
): number {
  const byCoverage = b.coverage - a.coverage
  if (byCoverage !== 0) return byCoverage
  return energyPerItem(a) - energyPerItem(b)
}
