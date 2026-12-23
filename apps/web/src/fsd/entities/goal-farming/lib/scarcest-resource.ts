import type { Rarity, UpgradeId } from "@workspace/game-domain"

import { compareCodeUnits } from "@/shared/lib"

import { isShardResourceId } from "../model/estimate.domain"
import type {
  EstimateResourceId,
  GoalInventoryAllocation,
  RaidBreakdownEntry,
} from "../model/estimate.domain"

/** The resource farming spends the most energy on, and how many are still missing. */
export type ScarcestResource = { missing: number } & (
  | {
      kind: "upgrade"
      id: UpgradeId
      /** The catalog's name, for when the app has no translation. */
      name: string
      rarity: Rarity
    }
  | { kind: "shards" | "mythicShards" }
)

/** What each goal still needs beyond owned stock, stage by stage. */
type Allocations = ReadonlyMap<string, GoalInventoryAllocation>

type RaidEntry = Pick<
  RaidBreakdownEntry,
  "goalId" | "resourceId" | "energySpent" | "remainingBefore"
>

/** The resource the raids (of one goal, or of several counted as one) spend most of their energy on,
 *  with how many are missing; null without raids. A goal farmed in stages raids for one stage at a time,
 *  so only its `allocations` tell what all of them lack. */
export function scarcestResource(
  entries: readonly RaidEntry[],
  upgradesById: ReadonlyMap<
    string,
    { id: UpgradeId; label: string; rarity: Rarity }
  >,
  allocations?: Allocations
): ScarcestResource | null {
  const energyBy = new Map<EstimateResourceId, number>()
  // Per resource and goal: the first raid's need is the whole of its stage's.
  const missingBy = new Map<EstimateResourceId, Map<string, number>>()
  for (const { goalId, resourceId, energySpent, remainingBefore } of entries) {
    energyBy.set(resourceId, (energyBy.get(resourceId) ?? 0) + energySpent)
    const byGoal = missingBy.get(resourceId) ?? new Map<string, number>()
    byGoal.set(goalId, Math.max(byGoal.get(goalId) ?? 0, remainingBefore))
    missingBy.set(resourceId, byGoal)
  }
  const top = [...energyBy].toSorted(([a, energyA], [b, energyB]) =>
    energyA === energyB ? compareCodeUnits(a, b) : energyB - energyA
  )[0]
  if (!top) return null
  const [resourceId] = top
  let total = 0
  for (const [goalId, count] of missingBy.get(resourceId) ?? []) {
    total += lackingOf(allocations?.get(goalId), resourceId) ?? count
  }
  const missing = Math.ceil(total)
  if (isShardResourceId(resourceId)) {
    return {
      kind: resourceId.startsWith("mythic-shard:") ? "mythicShards" : "shards",
      missing,
    }
  }
  const upgrade = upgradesById.get(resourceId)
  return upgrade
    ? {
        kind: "upgrade",
        id: upgrade.id,
        name: upgrade.label,
        rarity: upgrade.rarity,
        missing,
      }
    : null
}

/** How many of a resource a goal lacks over all its stages; undefined without an allocation. */
const lackingOf = (
  allocation: GoalInventoryAllocation | undefined,
  resourceId: EstimateResourceId
) =>
  allocation?.stages
    .flatMap((stage) => stage.remaining)
    .filter((need) => need.id === resourceId)
    .reduce((sum, need) => sum + need.count, 0)

/** `scarcestResource` of every goal a plan raids for; a goal without raids has no entry. */
export function scarcestByGoal(
  entries: readonly RaidEntry[],
  upgradesById: Parameters<typeof scarcestResource>[1],
  allocations: Allocations
): Map<string, ScarcestResource> {
  const byGoal = new Map<string, RaidEntry[]>()
  for (const entry of entries) {
    const own = byGoal.get(entry.goalId)
    if (own) own.push(entry)
    else byGoal.set(entry.goalId, [entry])
  }
  const result = new Map<string, ScarcestResource>()
  for (const [goalId, own] of byGoal) {
    const scarcest = scarcestResource(own, upgradesById, allocations)
    if (scarcest) result.set(goalId, scarcest)
  }
  return result
}
