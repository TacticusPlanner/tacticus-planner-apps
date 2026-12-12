import type { BattleId, UpgradeId } from "@workspace/game-domain"

import { dropRate } from "@/entities/goal-farming"
import type { FarmLocation } from "@/shared/lib"

/** What `recipeTree` reads of a catalog upgrade. */
export interface RecipeSource {
  crafted: boolean
  recipe: readonly { material: UpgradeId; count: number }[]
}

/** One part of a recipe, with what is held of it (null when holdings aren't shown) and its own
 *  parts when it is crafted. */
export interface RecipeNode {
  id: UpgradeId
  /** How many one craft of the parent takes. */
  count: number
  have: number | null
  parts: RecipeNode[]
}

/** A crafted material's recipe as a tree, each part with its held count when `held` is given. */
export function recipeTree(
  id: UpgradeId,
  held: ReadonlyMap<UpgradeId, number> | null,
  upgradesById: ReadonlyMap<UpgradeId, RecipeSource>,
  path: ReadonlySet<UpgradeId> = new Set()
): RecipeNode[] {
  const upgrade = upgradesById.get(id)
  if (!upgrade?.crafted || path.has(id)) return []
  const nextPath = new Set([...path, id])
  return upgrade.recipe.map((part) => ({
    id: part.material,
    count: part.count,
    have: held ? (held.get(part.material) ?? 0) : null,
    parts: recipeTree(part.material, held, upgradesById, nextPath),
  }))
}

/** A farm location with its energy cost and the energy one drop takes on average. */
export interface FarmSpot {
  battleId: BattleId
  energyCost: number
  dropRate: number
  energyPerItem: number
}

/** A material's cheapest farm locations, by the energy one drop takes; locations the catalog has no
 *  battle for, or that never drop it, are left out. */
export function bestFarmSpots(
  locations: readonly FarmLocation[],
  energyOf: (battleId: BattleId) => number | undefined,
  limit = 4
): FarmSpot[] {
  return locations
    .flatMap((location) => {
      const energyCost = energyOf(location.battleId)
      const rate = dropRate(location)
      if (energyCost === undefined || rate <= 0) return []
      return [
        {
          battleId: location.battleId,
          energyCost,
          dropRate: rate,
          energyPerItem: energyCost / rate,
        },
      ]
    })
    .toSorted((a, b) => a.energyPerItem - b.energyPerItem)
    .slice(0, limit)
}
