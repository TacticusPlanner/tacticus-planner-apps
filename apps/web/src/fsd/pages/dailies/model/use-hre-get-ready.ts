import { useMemo } from "react"
import { getPlayerDataMetadata } from "@workspace/player-data"
import type { GlobalValuesStorageModel } from "@workspace/game-catalog"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { useReadState } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { toEnergyRules, toTokenRows } from "./hre-get-ready"
import type { EnergyRules, HreTokenRow, TokenBuckets } from "./hre-get-ready"

function toBuckets(
  liveProgress: PlayerDataChunkDto<"live-progress"> | null
): TokenBuckets | null {
  const tokens = liveProgress?.gameModeTokens
  if (!tokens) return null
  return {
    arena: tokens.arena ?? null,
    guildRaid: tokens.guildRaid?.tokens ?? null,
  }
}

async function readSyncedAt() {
  return (await getPlayerDataMetadata()).get("live-progress")?.updatedAt ?? null
}

const toRecords = (records: readonly GlobalValuesStorageModel[]) => records

const toPowerLevel = (details: PlayerDataChunkDto<"player-details"> | null) =>
  details?.powerLevel ?? null

/** The player's energy rules: the cap at their Power Level, the regeneration and the refills. Null
 *  until both reads are in, so the cap doesn't jump. */
export function useEnergyRules(): EnergyRules | null {
  const values = useCatalogDataset("global-values", toRecords)
  const powerLevel = usePlayerChunk("player-details", toPowerLevel)
  return useMemo(
    () =>
      values.status === "ready" && powerLevel.status !== "loading"
        ? toEnergyRules(
            values.data,
            powerLevel.status === "ready" ? powerLevel.data : null
          )
        : null,
    [values, powerLevel]
  )
}

/** The Get ready card's data: the energy cap and refills, and each scoring mode's synced tokens on
 *  the way to the event's start. `synced` is false once the read shows that no tokens are synced, and
 *  true while it still loads, so the card doesn't ask for a sync too early. */
export function useHreGetReady(
  eventStartMs: number,
  nowMs: number
): {
  energy: EnergyRules | null
  tokens: readonly HreTokenRow[]
  synced: boolean
} {
  const energy = useEnergyRules()
  const buckets = usePlayerChunk("live-progress", toBuckets)
  // When the buckets were synced: the chunk's metadata, not its payload.
  const syncedAt = useReadState("live-progress-synced-at", readSyncedAt, [])
  const held = buckets.status === "ready" ? buckets.data : null
  const syncedAtText = syncedAt.status === "ready" ? syncedAt.data : null
  const tokens = useMemo(() => {
    if (!held || !syncedAtText) return []
    const syncedAtMs = Date.parse(syncedAtText)
    return toTokenRows(held, { syncedAtMs, nowMs, eventStartMs })
  }, [held, syncedAtText, nowMs, eventStartMs])
  return {
    energy,
    tokens,
    synced: buckets.status !== "ready" || buckets.data !== null,
  }
}
