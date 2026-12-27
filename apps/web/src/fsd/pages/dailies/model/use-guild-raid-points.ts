import { useMemo } from "react"
import type { GlobalValuesStorageModel } from "@workspace/game-catalog"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { hreGuildRaidPoints } from "@/entities/hre-mission"
import type {
  HreGuildRaidPoints,
  HreGuildRaidScoring,
} from "@/entities/hre-mission"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

const toDamageTiers = (records: readonly GlobalValuesStorageModel[]) =>
  records[0]?.guildRaidDamageTiersByPowerLevel ?? null

const toPowerLevel = (details: PlayerDataChunkDto<"player-details"> | null) =>
  details?.powerLevel ?? null

/** What one Guild Raid battle pays the player by damage and boss rarity; null until their Power Level
 *  is synced and the damage limits are served. */
export function useGuildRaidPoints(
  scoring: HreGuildRaidScoring | null
): HreGuildRaidPoints | null {
  const damage = useCatalogDataset("global-values", toDamageTiers)
  const level = usePlayerChunk("player-details", toPowerLevel)
  const tiers = damage.status === "ready" ? damage.data : null
  const powerLevel = level.status === "ready" ? level.data : null
  return useMemo(
    () =>
      scoring && tiers && powerLevel !== null
        ? hreGuildRaidPoints(scoring, tiers, powerLevel)
        : null,
    [scoring, tiers, powerLevel]
  )
}
