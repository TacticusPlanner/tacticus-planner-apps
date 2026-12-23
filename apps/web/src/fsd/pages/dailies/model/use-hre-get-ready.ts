import { useMemo } from "react"
import { getPlayerDataMetadata } from "@workspace/player-data"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { prepTokens } from "@/entities/hre-mission"
import type { HrePrepBucket, HrePrepTokens } from "@/entities/hre-mission"
import { useReadState } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { toEnergyRules } from "./hre-get-ready"
import type { EnergyRules } from "./hre-get-ready"

/** The modes whose tokens score Hero Release Event points. */
const SCORING_MODES = ["arena", "guildRaid"] as const
type HreScoringMode = (typeof SCORING_MODES)[number]

type Buckets = Record<HreScoringMode, HrePrepBucket | null>

function toBuckets(
  liveProgress: PlayerDataChunkDto<"live-progress"> | null
): Buckets | null {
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

export type HreTokenRow = { mode: HreScoringMode; tokens: HrePrepTokens }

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
  const energy = useCatalogDataset("global-values", toEnergyRules)
  const buckets = usePlayerChunk("live-progress", toBuckets)
  // When the buckets were synced: the chunk's metadata, not its payload.
  const syncedAt = useReadState("live-progress-synced-at", readSyncedAt, [])
  const held = buckets.status === "ready" ? buckets.data : null
  const syncedAtText = syncedAt.status === "ready" ? syncedAt.data : null
  const tokens = useMemo(() => {
    if (!held || !syncedAtText) return []
    const times = { syncedAtMs: Date.parse(syncedAtText), nowMs, eventStartMs }
    return SCORING_MODES.flatMap((mode) => {
      const bucket = held[mode]
      return bucket ? [{ mode, tokens: prepTokens(bucket, times) }] : []
    })
  }, [held, syncedAtText, nowMs, eventStartMs])
  return {
    energy: energy.status === "ready" ? energy.data : null,
    tokens,
    synced: buckets.status !== "ready" || buckets.data !== null,
  }
}
