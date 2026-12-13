import { apiClient, unwrap } from "@/shared/api"
import type { ApiSchemas } from "@/shared/api"

// Wire shapes, generated from the API's OpenAPI document (spec: api-contract-sync); never hand-written.
type S = ApiSchemas

export type GuildRaidSummary = S["GuildRaidSummaryResponse"]
export type GuildRaidHit = S["GuildRaidHit"]
export type GuildRaidHitUnit = S["GuildRaidHitUnit"]
export type GuildRaidEnemySummary = S["GuildRaidEnemySummary"]
export type GuildRaidOverall = S["GuildRaidOverall"]
export type GuildRaidTotals = S["GuildRaidTotals"]
export type GuildRaidTopHit = S["GuildRaidTopHit"]
export type GuildRaidLoopSummary = S["GuildRaidLoopSummary"]
export type GuildRaidLoopOutcome = S["GuildRaidLoopOutcome"]
export type GuildRaidPlayerRef = S["GuildRaidPlayerRef"]
export type GuildRaidPlayerFigures = S["GuildRaidPlayerFigures"]
export type GuildRaidAvailableBoss = S["GuildRaidAvailableBoss"]
export type GuildRaidBossPick = S["GuildRaidBossPick"]
export type GuildRaidEncounterFilter = S["GuildRaidEncounterFilter"]
export type GuildRaidDamageFilter = S["GuildRaidDamageFilter"]
type GuildRaidKillsFilter = S["GuildRaidKillsFilter"]
export type GuildRaidDifficulty = S["GuildRaidDifficulty"]
export type GuildRaidAccess = S["GuildRaidAccess"]
export type GuildRaidTokens = S["GuildRaidTokensResponse"]
export type GuildRaidTokensSeason = S["GuildRaidTokensSeason"]
export type GuildRaidTokensRow = S["GuildRaidTokensRow"]
/** How much of a season is stored: `Full` keeps each hit, `Summary` only per-player figures, `NotLoaded` can be
 *  loaded from Tacticus (spec: guild-performance-shell). */
export type GuildRaidSeasonDetail = S["GuildRaidSeasonDetail"]

/** A stored season number, or the newest stored season. */
export type GuildRaidSeasonRef = number | "latest"

/** What the caller asks for; `bosses: null` means the API's automatic pick. */
export type GuildRaidFilterRequest = {
  bosses: GuildRaidBossPick[] | null
  encounters: GuildRaidEncounterFilter
  damage: GuildRaidDamageFilter
  kills: GuildRaidKillsFilter
}

/** `<bossId>:<Difficulty>`, the API's own form. */
export const bossPickKey = (pick: GuildRaidBossPick) =>
  `${pick.bossId}:${pick.difficulty}`

const query = (
  filter: GuildRaidFilterRequest,
  excludedPlayers: readonly string[]
) => ({
  bosses: filter.bosses?.map(bossPickKey),
  encounters: filter.encounters,
  damage: filter.damage,
  kills: filter.kills,
  // Only a Whole guild caller may send any: the API answers 400 to anyone else.
  excludedPlayers:
    excludedPlayers.length > 0 ? [...excludedPlayers] : undefined,
})

/** `excludedPlayers`: guild player ids whose hits the figures leave out (Performance, Whole guild only). */
export function getGuildRaidSummary(
  season: GuildRaidSeasonRef,
  filter: GuildRaidFilterRequest,
  excludedPlayers: readonly string[] = [],
  signal?: AbortSignal
) {
  return unwrap(
    apiClient().GET("/api/v1/guild/raid/seasons/{season}/summary", {
      params: {
        path: { season: String(season) },
        query: query(filter, excludedPlayers),
      },
      signal,
    })
  )
}

export function getGuildRaidHits(
  season: GuildRaidSeasonRef,
  filter: GuildRaidFilterRequest,
  excludedPlayers: readonly string[] = [],
  signal?: AbortSignal
) {
  return unwrap(
    apiClient().GET("/api/v1/guild/raid/seasons/{season}/hits", {
      params: {
        path: { season: String(season) },
        query: query(filter, excludedPlayers),
      },
      signal,
    })
  )
}

/** Each player's tokens and bombs in the guild's newest 12 stored seasons, oldest first, as the caller's access
 *  allows (spec: guild-performance-tokens). */
export function getGuildRaidTokens(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/guild/raid/tokens", { signal }))
}

/** Loads a past season from Tacticus and stores its summary; a stored season answers without calling Tacticus.
 *  A season Tacticus no longer serves answers 404 `guildRaidSeasonNotFound`. */
export function loadGuildRaidSeason(season: number) {
  return unwrap(
    apiClient().POST("/api/v1/guild/raid/seasons/{season}/load", {
      params: { path: { season } },
    })
  )
}

/** Loads the guild's missing past seasons from Tacticus in one request, newest first, until it stores 12. It answers
 *  with the seasons stored, those Tacticus no longer serves, and where a failed read stopped it (`failedAt`). */
export function loadGuildRaidHistory() {
  return unwrap(apiClient().POST("/api/v1/guild/raid/seasons/load-history"))
}
