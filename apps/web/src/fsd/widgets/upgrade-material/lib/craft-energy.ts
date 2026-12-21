import type { BattleId, UpgradeId } from "@workspace/game-domain"

import { aggregateBaseUpgradeAmounts } from "@/entities/rank-lookup"
import type { UpgradeWithFarmLocations } from "@/entities/rank-lookup"

import { bestFarmSpots } from "./material-sources"

/** The energy to farm the basic parts of `amount` copies of an upgrade. */
export interface CraftEnergy {
  /** Energy for the parts a battle drops, each at its cheapest battle (energy per drop on average),
   *  whether or not the player has reached it. */
  energy: number
  /** Basic parts no known battle drops (shop or event only), left out of `energy`. */
  unfarmable: UpgradeId[]
}

/**
 * The energy to farm everything `amount` copies of upgrade `id` are made of: its recipe reduced to
 * basic materials (crafted parts expanded, as the rank-up totals do), each priced at its cheapest
 * battle's energy per drop. A basic material is priced as itself. Parts with no battle that drops
 * them are listed in `unfarmable` and add nothing.
 */
export function craftEnergy(
  id: UpgradeId,
  amount: number,
  upgradesById: ReadonlyMap<UpgradeId, UpgradeWithFarmLocations>,
  energyOf: (battleId: BattleId) => number | undefined
): CraftEnergy {
  let energy = 0
  const unfarmable: UpgradeId[] = []
  for (const part of aggregateBaseUpgradeAmounts(
    [{ id, amount }],
    upgradesById
  )) {
    const [cheapest] = bestFarmSpots(
      upgradesById.get(part.id)?.farmLocations ?? [],
      energyOf,
      1
    )
    if (cheapest) energy += part.count * cheapest.energyPerItem
    else unfarmable.push(part.id)
  }
  return { energy, unfarmable }
}
