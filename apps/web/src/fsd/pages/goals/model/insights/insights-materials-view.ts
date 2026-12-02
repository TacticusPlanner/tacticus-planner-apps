import { rarityOrder } from "@workspace/game-domain"
import type { Rarity, UpgradeId } from "@workspace/game-domain"

import type { MaterialPlanEstimate } from "@/entities/goal-farming"
import type {
  PlanSpareUpgrade,
  PlanUpgradeMaterial,
} from "@/features/goal-planning"

/** What the Insights materials card counts. */
export const MATERIALS_SHOW = ["missing", "required", "spare"] as const
export type MaterialsShow = (typeof MATERIALS_SHOW)[number]

export const isMaterialsShow = (value: unknown): value is MaterialsShow =>
  MATERIALS_SHOW.includes(value as MaterialsShow)

/** One upgrade row of the card: its count in the chosen view, and the farming left. */
export type UpgradeRow = {
  id: UpgradeId
  label: string
  rarity: Rarity
  count: number
  /** Required only: how many of `count` are still missing (shown muted when above 0). */
  missing?: number
  /** Missing and Required, while some is missing: when the plan's schedule is done farming it (its
   *  last raid day, raids and energy) or why it can't be; absent when the schedule never raids it. */
  plan?: MaterialPlanEstimate
  goalIds: readonly string[]
}

/** The card's upgrade rows for a view, grouped by rarity, highest first (the calc's order inside). */
export function upgradeRowsByRarity(
  show: MaterialsShow,
  upgrades: readonly PlanUpgradeMaterial[],
  spare: readonly PlanSpareUpgrade[]
): { rarity: Rarity; rows: UpgradeRow[] }[] {
  const rows: UpgradeRow[] =
    show === "spare"
      ? spare.map((item) => ({
          id: item.id,
          label: item.label,
          rarity: item.rarity,
          count: item.spare,
          goalIds: [],
        }))
      : upgrades
          .filter(
            (item) => (show === "missing" ? item.missing : item.required) > 0
          )
          .map((item) => ({
            id: item.id,
            label: item.label,
            rarity: item.rarity,
            count: show === "missing" ? item.missing : item.required,
            missing: show === "required" ? item.missing : undefined,
            plan: item.missing > 0 ? item.plan : undefined,
            goalIds: item.goalIds,
          }))
  return rarityOrder
    .toReversed()
    .map((rarity) => ({
      rarity,
      rows: rows.filter((row) => row.rarity === rarity),
    }))
    .filter((group) => group.rows.length > 0)
}

/**
 * The "In your plan" line a holding-back resource's details show, so they agree with the page's own
 * estimate: a farmed upgrade's plan (`null`: the schedule never raids it), else `undefined` (shards:
 * the details read their own plan run's line).
 */
export function insightsResourcePlan(
  resourceId: string,
  upgrades: readonly PlanUpgradeMaterial[]
): MaterialPlanEstimate | null | undefined {
  const upgrade = upgrades.find((item) => item.id === resourceId)
  if (!upgrade) return undefined
  return upgrade.plan ?? null
}
