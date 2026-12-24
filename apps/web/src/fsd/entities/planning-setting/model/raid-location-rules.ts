import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
} from "@workspace/game-catalog"
import { rarityOrder } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

import type { ApiSchemas } from "@/shared/api"
import { raidsCampaignTypeOf } from "@/shared/lib"
import type { FarmLocation, RaidsCampaignType } from "@/shared/lib"

/** One cell of the raid locations matrix that no plan may use. */
export type RaidLocation = ApiSchemas["RaidLocation"]
export type RaidMaterial = RaidLocation["material"]

/** The matrix rows: every upgrade rarity, then character shards. */
export const RAID_MATERIALS: readonly RaidMaterial[] = [...rarityOrder, "Shard"]

/** The campaign types ruled out per material, and each catalog battle's type. */
export type RaidLocationRules = {
  excluded: ReadonlyMap<RaidMaterial, ReadonlySet<RaidsCampaignType>>
  typeByBattleId: ReadonlyMap<string, RaidsCampaignType | null>
}

const isCell = (cell: RaidLocation, other: RaidLocation) =>
  cell.material === other.material && cell.campaignType === other.campaignType

export const isLocationAllowed = (
  excluded: readonly RaidLocation[],
  cell: RaidLocation
): boolean => excluded.every((entry) => !isCell(entry, cell))

/** `excluded` with one cell allowed or ruled out. */
export function withLocationAllowed(
  excluded: readonly RaidLocation[],
  cell: RaidLocation,
  allowed: boolean
): RaidLocation[] {
  const others = excluded.filter((entry) => !isCell(entry, cell))
  return allowed ? others : [...others, cell]
}

/** The rules behind the matrix, or `null` when nothing is ruled out or the catalog is not loaded. */
export function buildRaidLocationRules(
  excluded: readonly RaidLocation[],
  battles: readonly CampaignBattleStorageModel[] | undefined,
  definitions: readonly CampaignDefinitionStorageModel[] | undefined
): RaidLocationRules | null {
  if (excluded.length === 0 || !battles || !definitions) return null
  const byMaterial = new Map<RaidMaterial, Set<RaidsCampaignType>>()
  for (const { material, campaignType } of excluded) {
    const types = byMaterial.get(material) ?? new Set<RaidsCampaignType>()
    types.add(campaignType)
    byMaterial.set(material, types)
  }
  const releaseTypeByGroup = new Map(
    definitions.map((definition) => [
      definition.groupId,
      definition.releaseType,
    ])
  )
  return {
    excluded: byMaterial,
    typeByBattleId: new Map(
      battles.map((battle) => [
        battle.id,
        raidsCampaignTypeOf(
          battle,
          releaseTypeByGroup.get(battle.campaignGroupId)
        ),
      ])
    ),
  }
}

function markLocations<T extends FarmLocation>(
  locations: readonly T[],
  material: RaidMaterial,
  rules: RaidLocationRules
): T[] {
  const types = rules.excluded.get(material)
  if (!types) return [...locations]
  return locations.map((location) => {
    const type = rules.typeByBattleId.get(location.battleId)
    return type && types.has(type) ? { ...location, excluded: true } : location
  })
}

/** The upgrades with every farm location the rules rule out marked `excluded`. */
export function withLocationRules<
  TId,
  T extends { rarity: Rarity; farmLocations: FarmLocation[] },
>(
  upgradesById: ReadonlyMap<TId, T>,
  rules: RaidLocationRules | null
): ReadonlyMap<TId, T> {
  if (!rules) return upgradesById
  return new Map(
    [...upgradesById].map(([id, upgrade]) => [
      id,
      {
        ...upgrade,
        farmLocations: markLocations(
          upgrade.farmLocations,
          upgrade.rarity,
          rules
        ),
      },
    ])
  )
}

/** The same for character shards. */
export function withShardLocationRules<
  TId,
  T extends { shardLocations: FarmLocation[] },
>(
  charactersById: ReadonlyMap<TId, T>,
  rules: RaidLocationRules | null
): ReadonlyMap<TId, T> {
  if (!rules?.excluded.has("Shard")) return charactersById
  return new Map(
    [...charactersById].map(([id, character]) => [
      id,
      {
        ...character,
        shardLocations: markLocations(character.shardLocations, "Shard", rules),
      },
    ])
  )
}
