import type { BattleId, UpgradeId } from "@workspace/game-domain"

import {
  collectFarmNodes,
  mythicShardResourceId,
  shardResourceId,
} from "@/entities/goal-farming"
import type { EstimateResourceId } from "@/entities/goal-farming"
import type { Battle, FarmLocation } from "@/shared/lib"

const ELITE_TYPES: ReadonlySet<string> = new Set(["Elite", "EliteMirror"])

/** A non-Elite node that costs less energy per item than every Elite node the player can raid for
 *  the same drop (UserJot REQ-206: why Raids picks it over an unlocked Elite node). */
export type CheaperThanElite = {
  energyPerItem: number
  /** The cheapest Elite node's energy per item for that drop. */
  eliteEnergyPerItem: number
}

type DropSource = {
  resourceId: EstimateResourceId
  farmLocations: readonly FarmLocation[]
}

/** Key of one node's drop in the map `buildCheaperThanElite` returns. */
export function cheaperThanEliteKey(battleId: BattleId, resourceId: string) {
  return `${battleId}|${resourceId}`
}

// Two decimals, as the node pick compares them (`selectFarmNodes`), so a tie never reads as cheaper.
const energyPerItem = (node: { energyCost: number; dropRate: number }) =>
  Number((node.energyCost / node.dropRate).toFixed(2))

/**
 * Every non-Elite node that is strictly cheaper per item than the cheapest Elite node for the same
 * drop, among the nodes the plan may raid (`battlesById`), keyed by `cheaperThanEliteKey`. A drop
 * with no raidable Elite node adds nothing: there is no Elite node to explain away. Upgrades feed
 * their own id, characters their shards (`shard:<unit>`, mythic ones `mythic-shard:<unit>`).
 */
export function buildCheaperThanElite({
  upgrades,
  characters,
  battlesById,
}: {
  upgrades: Iterable<{ id: UpgradeId; farmLocations: readonly FarmLocation[] }>
  characters: Iterable<{
    id: string
    shardLocations: readonly FarmLocation[]
  }>
  battlesById: ReadonlyMap<BattleId, Battle>
}): ReadonlyMap<string, CheaperThanElite> {
  const sources: DropSource[] = [...upgrades].map((upgrade) => ({
    resourceId: upgrade.id,
    farmLocations: upgrade.farmLocations,
  }))
  for (const character of characters) {
    sources.push(
      {
        resourceId: shardResourceId(character.id),
        farmLocations: character.shardLocations.filter(
          (location) => !location.isMythic
        ),
      },
      {
        resourceId: mythicShardResourceId(character.id),
        farmLocations: character.shardLocations.filter(
          (location) => location.isMythic
        ),
      }
    )
  }

  const result = new Map<string, CheaperThanElite>()
  for (const { resourceId, farmLocations } of sources) {
    const nodes = collectFarmNodes(
      { id: resourceId, farmLocations: [...farmLocations] },
      battlesById
    )
    const isElite = (battleId: BattleId) =>
      ELITE_TYPES.has(battlesById.get(battleId)?.type ?? "")
    const eliteCosts = nodes
      .filter((node) => isElite(node.battleId))
      .map(energyPerItem)
    if (eliteCosts.length === 0) continue
    const eliteEnergyPerItem = Math.min(...eliteCosts)
    for (const node of nodes) {
      if (isElite(node.battleId)) continue
      const cost = energyPerItem(node)
      if (cost >= eliteEnergyPerItem) continue
      result.set(cheaperThanEliteKey(node.battleId, resourceId), {
        energyPerItem: cost,
        eliteEnergyPerItem,
      })
    }
  }
  return result
}
