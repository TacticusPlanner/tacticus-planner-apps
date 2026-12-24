import { resolveUnitShardShopOffers } from "@workspace/game-catalog"
import type {
  CharacterStorageModel,
  GameCatalogShop,
} from "@workspace/game-catalog"

import type { AcquisitionSource } from "@/entities/goal"
import { progressForAlliance } from "@/entities/player-data-override"
import type { OnslaughtProgress } from "@/entities/player-data-override"
import type { estimatePlan } from "@/entities/goal-farming"
import type { FarmLocation } from "@/shared/lib"

/** Where a unit's Unlock and Ascension goals get their shards, as saved on the goals. Null is the
 *  goals page's own default: every campaign node, nothing else. */
export interface ChainShardSources {
  unlock: AcquisitionSource[] | null
  ascension: AcquisitionSource[] | null
}

/** Whether one of the account's eligible nodes drops the unit's regular shards. */
export function hasReachableShardNode(
  character: { shardLocations: readonly FarmLocation[] },
  battlesById: Parameters<typeof estimatePlan>[0]["battlesById"]
): boolean {
  return character.shardLocations.some(
    (location) =>
      !location.isMythic &&
      !location.excluded &&
      battlesById.has(location.battleId)
  )
}

/**
 * The shard sources an upgrade chain counts on top of the campaign nodes. They follow what a new
 * goal starts with: Onslaught for an Ascension once the alliance's sector is saved (the server
 * rejects it for an Unlock), and the unit's regular-shard shop offers when no reachable campaign
 * node drops its shards. The empty Campaign entry keeps every node counted, so a node that opens
 * later still helps.
 */
export function chainShardSources(
  character: CharacterStorageModel,
  inputs: {
    battlesById: Parameters<typeof estimatePlan>[0]["battlesById"]
    shops?: readonly GameCatalogShop[]
    onslaughtProgress?: OnslaughtProgress
  }
): ChainShardSources {
  const campaign: AcquisitionSource = { kind: "Campaign", ids: [] }
  const offerIds = hasReachableShardNode(character, inputs.battlesById)
    ? []
    : resolveUnitShardShopOffers(inputs.shops ?? [], character.id)
        .filter((offer) => !offer.isMythic)
        .map((offer) => offer.offerId)
  const shop: AcquisitionSource[] =
    offerIds.length > 0 ? [{ kind: "Shop", ids: offerIds }] : []
  const onslaught: AcquisitionSource[] =
    inputs.onslaughtProgress &&
    progressForAlliance(inputs.onslaughtProgress, character.alliance)
      ? [{ kind: "Onslaught", ids: [] }]
      : []
  const withCampaign = (sources: AcquisitionSource[]) =>
    sources.length > 0 ? [campaign, ...sources] : null
  return {
    unlock: withCampaign(shop),
    ascension: withCampaign([...onslaught, ...shop]),
  }
}
