import type { BattleId } from "@workspace/game-domain"

import type {
  Battle,
  EstimateBlockedReason,
  EstimateResourceId,
  EstimateUpgrade,
  FarmLocation,
  FarmNode,
  FarmNodeFilter,
  UpgradeNeed,
} from "../model/estimate.domain"
import { unavailableReason } from "./estimate-blocked"

/**
 * The chance a single run drops this location's material: 1 for a guaranteed drop, the precomputed
 * `effectiveRate` when present, else the raw `numerator/denominator` fraction, else 0. Duplicated
 * from `@/shared/lib`'s `campaign-insights.ts` rather than imported, per this codebase's cross-file
 * duplication convention for small pure helpers.
 */
export function dropRate(location: FarmLocation): number {
  if (location.effectiveRate != null) return location.effectiveRate
  if (location.guaranteed) return 1
  if (
    location.numerator != null &&
    location.denominator !== null &&
    location.denominator > 0
  ) {
    return location.numerator / location.denominator
  }
  return 0
}

/**
 * The farm node(s) to raid for one material need: every location restricted to `farmingLocationIds`
 * when the goal pins specific nodes, otherwise the least-`energyPerItem` node(s) across all its drop
 * locations the account's planning settings allow and that pass `nodeFilter`, every node tied on two-decimal `energyPerItem`, raidable nodes
 * before ones that must be played by hand (`manual`, tacticus-planner-apps#722), then higher
 * `expectedGold` first (a port of V1 `CampaignsService.selectBestLocations`, which sorts
 * `['energyPerItem', 'expectedGold']` ascending then descending — a location with no `expectedGold`
 * sorts lowest for this tie-break, never winning over one that reports a value). Locations with no energy cost or no drop chance are never
 * selectable. Empty when the material can't be farmed at all.
 */
export function selectFarmNodes(
  need: UpgradeNeed,
  upgradesById: ReadonlyMap<EstimateResourceId, EstimateUpgrade>,
  battlesById: ReadonlyMap<BattleId, Battle>,
  farmingLocationIds?: readonly string[] | null,
  nodeFilter?: FarmNodeFilter,
  fewerRaids = false
): FarmNode[] {
  return pickFarmNodes(
    need,
    upgradesById,
    battlesById,
    farmingLocationIds,
    nodeFilter,
    fewerRaids
  ).nodes
}

/**
 * `selectFarmNodes` with its intermediate: `candidates` is every node before `nodeFilter`, `nodes`
 * the pick among those that pass it. The filter runs before the pick, so excluding the cheapest node
 * falls back to the cheapest node that passes (V1's Custom locations: e.g. Mirror instead of Elite for
 * Common materials). A goal's pinned locations are filtered like any other set; a material is only
 * filtered out when no candidate passes. `fewerRaids` (the "Fewer raids" setting) keeps only
 * the costliest per battle of the tied cheapest nodes; pinned locations are used as chosen.
 * `preferredBattleIds` (the HRE mission's cheap nodes) narrows the pick to those nodes when
 * any of them passes, even at a worse energy per item; the material falls back to the usual pick
 * when none of its nodes is preferred.
 */
function pickFarmNodes(
  need: UpgradeNeed,
  upgradesById: ReadonlyMap<EstimateResourceId, EstimateUpgrade>,
  battlesById: ReadonlyMap<BattleId, Battle>,
  farmingLocationIds?: readonly string[] | null,
  nodeFilter?: FarmNodeFilter,
  fewerRaids = false,
  preferredBattleIds?: ReadonlySet<BattleId>
): { candidates: FarmNode[]; nodes: FarmNode[] } {
  const upgrade = upgradesById.get(need.id)
  if (!upgrade) return { candidates: [], nodes: [] }

  const restricted = !!farmingLocationIds && farmingLocationIds.length > 0
  const candidates = collectFarmNodes(
    upgrade,
    battlesById,
    restricted ? farmingLocationIds : undefined
  )
  const passing = nodeFilter
    ? candidates.filter((node) => nodeFilter(node.battleId, need.id))
    : candidates
  if (passing.length === 0 || restricted) return { candidates, nodes: passing }

  const preferred = preferredBattleIds
    ? passing.filter((node) => preferredBattleIds.has(node.battleId))
    : []
  const pool = preferred.length > 0 ? preferred : passing
  // Tie test only: two-decimal efficiency as V1 (`campaigns.service.ts`); nodes keep their real dropRate.
  const efficiency = (c: FarmNode) =>
    Number((c.energyCost / c.dropRate).toFixed(2))
  const minEnergyPerItem = Math.min(...pool.map(efficiency))
  let cheapest = pool.filter((c) => efficiency(c) === minEnergyPerItem)
  if (fewerRaids) {
    // V1 `leastEnergyFewestTickets`: at equal energy per item, a costlier battle yields more items
    // per raid, so the same items take fewer raids (tickets).
    const maxEnergyCost = Math.max(...cheapest.map((c) => c.energyCost))
    cheapest = cheapest.filter((c) => c.energyCost === maxEnergyCost)
  }
  return {
    candidates,
    nodes: cheapest.toSorted((a, b) => {
      const byManual = Number(a.manual ?? false) - Number(b.manual ?? false)
      return byManual === 0
        ? (b.expectedGold ?? -1) - (a.expectedGold ?? -1)
        : byManual
    }),
  }
}

/**
 * Every raidable node of one material: a battle in `battlesById` with an energy cost and a drop rate
 * above 0, drop rates of a battle listed twice summed, optionally restricted to the goal's pinned
 * `farmingLocationIds`. Without pins, locations the account's planning settings rule out (`excluded`)
 * are left out; a pin wins over those rules. The shared base of Today's pick and the Dailies > HSE farm list, so node
 * eligibility cannot drift between them.
 */
export function collectFarmNodes(
  upgrade: EstimateUpgrade,
  battlesById: ReadonlyMap<BattleId, Battle>,
  farmingLocationIds?: readonly string[]
): FarmNode[] {
  const candidatesByBattle = new Map<BattleId, FarmNode>()
  for (const location of upgrade.farmLocations) {
    const battle = battlesById.get(location.battleId)
    if (!battle || battle.energyCost <= 0) continue

    const rate = dropRate(location)
    if (rate <= 0) continue

    if (
      farmingLocationIds
        ? !farmingLocationIds.includes(location.battleId)
        : location.excluded
    ) {
      continue
    }

    const existing = candidatesByBattle.get(location.battleId)
    if (existing) {
      existing.dropRate += rate
    } else {
      candidatesByBattle.set(location.battleId, {
        battleId: location.battleId,
        energyCost: battle.energyCost,
        dropRate: rate,
        dailyAttempts: battle.dailyAttempts,
        expectedGold: location.expectedGold,
        ...(battle.manual ? { manual: true } : {}),
      })
    }
  }

  return [...candidatesByBattle.values()]
}

/**
 * Classifies one residual need: the farm nodes to raid for it, or the reason it has no supported
 * source (a flat supplier makes a campaign-less need actionable). Shared by `estimateGoal` and the
 * plan estimate so both classify every need identically.
 */
export function classifyNeed(
  need: UpgradeNeed,
  hasSupplier: boolean,
  upgradesById: ReadonlyMap<EstimateResourceId, EstimateUpgrade>,
  battlesById: ReadonlyMap<BattleId, Battle>,
  farmingLocationIds: readonly string[] | null | undefined,
  dailyEnergy: number,
  nodeFilter?: FarmNodeFilter,
  fewerRaids = false,
  preferredBattleIds?: ReadonlySet<BattleId>
): {
  nodes: FarmNode[]
  blocker: EstimateBlockedReason | null
  /** Set with a `FilteredOut` blocker when the goal's pinned locations are what the filter removed. */
  pinned?: boolean
} {
  const unavailable = unavailableReason(
    need,
    upgradesById,
    battlesById,
    farmingLocationIds,
    dailyEnergy
  )
  if (unavailable && !hasSupplier) return { nodes: [], blocker: unavailable }
  const { candidates, nodes } = unavailable
    ? { candidates: [], nodes: [] }
    : pickFarmNodes(
        need,
        upgradesById,
        battlesById,
        farmingLocationIds,
        nodeFilter,
        fewerRaids,
        preferredBattleIds
      )
  if (nodes.length === 0 && !unavailable && !hasSupplier) {
    if (candidates.length > 0) {
      return {
        nodes,
        blocker: "FilteredOut",
        pinned: !!farmingLocationIds && farmingLocationIds.length > 0,
      }
    }
    return { nodes, blocker: "NoFarmLocation" }
  }
  return { nodes, blocker: null }
}
