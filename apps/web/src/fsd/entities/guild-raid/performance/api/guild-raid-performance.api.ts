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

const query = (filter: GuildRaidFilterRequest) => ({
  bosses: filter.bosses?.map(bossPickKey),
  encounters: filter.encounters,
  damage: filter.damage,
  kills: filter.kills,
})

export function getGuildRaidSummary(
  season: GuildRaidSeasonRef,
  filter: GuildRaidFilterRequest,
  signal?: AbortSignal
) {
  return unwrap(
    apiClient().GET("/api/v1/guild/raid/seasons/{season}/summary", {
      params: { path: { season: String(season) }, query: query(filter) },
      signal,
    })
  )
}

export function getGuildRaidHits(
  season: GuildRaidSeasonRef,
  filter: GuildRaidFilterRequest,
  signal?: AbortSignal
) {
  return unwrap(
    apiClient().GET("/api/v1/guild/raid/seasons/{season}/hits", {
      params: { path: { season: String(season) }, query: query(filter) },
      signal,
    })
  )
}
