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

export type GuildRaidReadiness = S["GuildRaidReadinessResponse"]
export type GuildRaidReadinessRow = S["GuildRaidReadinessRow"]
export type GuildRaidReadinessBucket = S["GuildRaidReadinessBucket"]
export type GuildRaidReadinessTotals = S["GuildRaidReadinessTotals"]
export type GuildRaidHistory = S["GuildRaidHistoryResponse"]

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

/** Each player's raid tokens and bomb as the API estimates them now, as the caller's access allows
 *  (spec: guild-performance-readiness). Stored data only: it never asks the game. */
export function getGuildRaidReadiness(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/guild/raid/readiness", { signal }))
}

/** Each player's PI in the guild's newest 12 stored seasons, oldest first (spec: guild-performance-history). */
export function getGuildRaidHistory(
  filter: GuildRaidFilterRequest,
  signal?: AbortSignal
) {
  const { bosses, encounters, damage, kills } = query(filter, [])
  return unwrap(
    apiClient().GET("/api/v1/guild/raid/history", {
      params: { query: { bosses, encounters, damage, kills } },
      signal,
    })
  )
}
