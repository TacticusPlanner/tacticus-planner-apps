import type { GameModeToken } from "@workspace/game-catalog"
import { getPlayerDataMetadata } from "@workspace/player-data"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { combineReadStates, useReadState } from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"

import type { TokenBucketData } from "./token-countdown"

/** The token countdowns tick every second. */
export const TOKEN_TICK_MS = 1000

type GameModeTokens = PlayerDataChunkDto<"live-progress">["gameModeTokens"]

export type TokenLabelKey = GameModeToken

export type TokenEntry = {
  key: string
  labelKey: TokenLabelKey
  bucket: TokenBucketData
}

export const tokenLabelI18nKeys = {
  arena: "home.tokens.labels.arena",
  guildRaid: "home.tokens.labels.guildRaid",
  bombTokens: "home.tokens.labels.bombTokens",
  onslaught: "home.tokens.labels.onslaught",
  salvageRun: "home.tokens.labels.salvageRun",
} as const satisfies Record<TokenLabelKey, string>

/** One-word names for the phone Home's narrow token tiles. */
export const tokenShortLabelI18nKeys = {
  arena: "home.phone.tokenLabels.arena",
  guildRaid: "home.phone.tokenLabels.guildRaid",
  bombTokens: "home.phone.tokenLabels.bombTokens",
  onslaught: "home.phone.tokenLabels.onslaught",
  salvageRun: "home.phone.tokenLabels.salvageRun",
} as const satisfies Record<TokenLabelKey, string>

export function collectTokenEntries(tokens: GameModeTokens): TokenEntry[] {
  const entries: TokenEntry[] = []
  if (tokens.arena)
    entries.push({ key: "arena", labelKey: "arena", bucket: tokens.arena })
  if (tokens.guildRaid) {
    entries.push({
      key: "guildRaid",
      labelKey: "guildRaid",
      bucket: tokens.guildRaid.tokens,
    })
    entries.push({
      key: "bombTokens",
      labelKey: "bombTokens",
      bucket: tokens.guildRaid.bombTokens,
    })
  }
  if (tokens.onslaught) {
    entries.push({
      key: "onslaught",
      labelKey: "onslaught",
      bucket: tokens.onslaught,
    })
  }
  if (tokens.salvageRun) {
    entries.push({
      key: "salvageRun",
      labelKey: "salvageRun",
      bucket: tokens.salvageRun,
    })
  }
  return entries
}

/** The synced token buckets and when they were observed. */
export function useTokenRead() {
  return combineReadStates(
    usePlayerChunk("live-progress"),
    useReadState("player-data-metadata", getPlayerDataMetadata, [])
  )
}
