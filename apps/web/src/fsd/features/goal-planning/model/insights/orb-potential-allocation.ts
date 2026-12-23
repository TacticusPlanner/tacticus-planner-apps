import type { Rarity } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { allocateInventory } from "@/entities/goal-farming"
import type {
  CountedResourceNeed,
  InventoryAllocationGoal,
} from "@/entities/goal-farming"
import type { PlanNetResources } from "./use-plan-insights.domain"

type OrbResourceId = `orb:${string}:${Rarity}`
export type InventoryOrbs = PlayerDataChunkDto<"inventory">["orbs"]
export type OrbGoalNeed = InventoryAllocationGoal<OrbResourceId>

function orbResourceId(alliance: string, rarity: Rarity): OrbResourceId {
  return `orb:${alliance.toLowerCase()}:${rarity}`
}

export function createOrbGoalNeed(params: {
  goalId: string
  priority: number | undefined
  alliance: string | undefined
  orbsByType: Partial<Record<Rarity, number>>
}): OrbGoalNeed | null {
  const { alliance } = params
  if (params.priority === undefined || !alliance) return null
  const needs = (Object.entries(params.orbsByType) as [Rarity, number][])
    .filter(([, count]) => count > 0)
    .map(([rarity, count]) => ({
      id: orbResourceId(alliance, rarity),
      count,
    }))
  return needs.length > 0
    ? { goalId: params.goalId, priority: params.priority, needs }
    : null
}

export function allocateOrbInventory(
  goals: readonly OrbGoalNeed[],
  inventory: InventoryOrbs | undefined
) {
  const alliances = ["imperial", "xenos", "chaos"] as const
  const held: CountedResourceNeed<OrbResourceId>[] = alliances.flatMap(
    (alliance) =>
      (inventory?.[alliance] ?? []).map((entry) => ({
        id: orbResourceId(alliance, entry.rarity),
        count: entry.amount,
      }))
  )
  return allocateInventory(goals, held)
}

/** A paused Ascension goal (outside the plan run): its orbs against the full stock, with what's still
 *  missing. `null` without an alliance to pick the stock by. */
export function standaloneOrbs(
  neededByRarity: Partial<Record<Rarity, number>>,
  inventory: NonNullable<InventoryOrbs>,
  alliance: string | undefined
): Required<Pick<PlanNetResources, "orbsByType" | "orbPool">> | null {
  const key = alliance?.toLowerCase()
  if (key !== "imperial" && key !== "xenos" && key !== "chaos") return null
  const availableByRarity: Partial<Record<Rarity, number>> = {}
  const orbsByType: Partial<Record<Rarity, number>> = {}
  for (const [rarity, needed] of Object.entries(neededByRarity) as [
    Rarity,
    number,
  ][]) {
    const held =
      inventory[key].find((entry) => entry.rarity === rarity)?.amount ?? 0
    availableByRarity[rarity] = held
    if (needed > held) orbsByType[rarity] = needed - held
  }
  return { orbsByType, orbPool: { neededByRarity, availableByRarity } }
}
