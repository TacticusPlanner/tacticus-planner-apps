import type { UpgradeId } from "@workspace/game-domain"

import type {
  CraftedInventoryPool,
  GoalInventoryAllocation,
  GoalNeed,
} from "@/entities/goal-farming"

import { ownedShortfall } from "./plan-bottlenecks"
import type {
  GoalUpgradeNeed,
  PlanUpgradeMaterial,
  PlanUpgradeNeed,
} from "./use-plan-insights.domain"

/**
 * Follows the plan's one shared crafted-stock pool goal by goal (`begin` before a goal's need is
 * worked out, `end` after): what each scoped goal asked of every crafted item (the pool's `demand`,
 * so it must track demand) and how much of that the owned stock covered. Goals run in priority
 * order, so a higher-priority goal takes the stock first, as everywhere else in the plan. `byGoalId`
 * keeps each goal's own share, scoped or not.
 */
export function createCraftedNeedTracker(pool: CraftedInventoryPool) {
  const needs = new Map<UpgradeId, PlanUpgradeNeed>()
  const byGoalId = new Map<string, GoalUpgradeNeed[]>()
  let demandBefore = new Map<UpgradeId, number>()
  let stockBefore = new Map<UpgradeId, number>()

  const begin = () => {
    demandBefore = new Map(pool.demand)
    stockBefore = new Map(pool)
  }

  const end = (goalId: string, scoped: boolean) => {
    const own: GoalUpgradeNeed[] = []
    for (const [id, total] of pool.demand ?? []) {
      const asked = total - (demandBefore.get(id) ?? 0)
      if (asked <= 0) continue
      const taken = (stockBefore.get(id) ?? 0) - (pool.get(id) ?? 0)
      const short = Math.max(0, asked - taken)
      own.push({ id, need: asked, short })
      if (!scoped) continue
      const entry = needs.get(id) ?? { need: 0, short: 0, goalIds: [] }
      entry.need += asked
      entry.short += short
      entry.goalIds.push(goalId)
      needs.set(id, entry)
    }
    if (own.length > 0) byGoalId.set(goalId, own)
  }

  return { begin, end, needs: () => needs, byGoalId: () => byGoalId }
}

/** One goal's upgrade materials: its base materials (need before base stock is spent, short after the
 *  goal's own share of it) followed by its crafted ones. Shards are left out. */
export function goalUpgradeNeeds(
  goal: GoalNeed,
  allocation: GoalInventoryAllocation | undefined,
  crafted: readonly GoalUpgradeNeed[],
  upgradesById: { has: (id: UpgradeId) => boolean }
): GoalUpgradeNeed[] {
  const short = ownedShortfall(goal, allocation)
  const needById = new Map<UpgradeId, number>()
  for (const { id, count } of goal.needs) {
    const upgradeId = id as UpgradeId
    if (count <= 0 || !upgradesById.has(upgradeId)) continue
    needById.set(upgradeId, (needById.get(upgradeId) ?? 0) + count)
  }
  return [
    ...[...needById].map(([id, need]) => ({
      id,
      need,
      short: short.get(id) ?? 0,
    })),
    ...crafted,
  ]
}

/** Every upgrade material's need, base and crafted, keyed by id: base materials from Insights' own
 *  rows (Required and Missing), crafted ones from the tracker above. */
export function buildUpgradeNeeds(
  baseMaterials: readonly PlanUpgradeMaterial[],
  craftedNeeds: ReadonlyMap<UpgradeId, PlanUpgradeNeed>
): Map<UpgradeId, PlanUpgradeNeed> {
  const needs = new Map<UpgradeId, PlanUpgradeNeed>(craftedNeeds)
  for (const material of baseMaterials) {
    needs.set(material.id, {
      need: material.required,
      short: material.missing,
      goalIds: material.goalIds,
    })
  }
  return needs
}
