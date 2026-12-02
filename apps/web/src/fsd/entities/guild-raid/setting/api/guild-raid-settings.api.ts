import { apiClient, unwrap } from "@/shared/api"
import type { ApiSchemas } from "@/shared/api"

// Wire shapes, generated from the API's OpenAPI document (spec: api-contract-sync); never hand-written.
type S = ApiSchemas

export type GuildRaidSettings = S["GuildRaidSettingsResponse"]
type GuildRaidDefaultFilter = S["GuildRaidDefaultFilter"]
export type GuildRaidPage = S["GuildRaidPage"]
export type GuildRaidFirstPage = S["GuildRaidFirstPage"]
export type GuildRaidPrivacy = S["GuildRaidPrivacy"]
export type GuildRaidModifiers = S["GuildRaidModifiersResponse"]
export type GuildRaidEncounterModifier = S["GuildRaidEncounterModifier"]
export type GuildRaidModifierChange = {
  difficulty: S["GuildRaidDifficulty"]
  set: number
  encounterIndex: number
  text: string
}

/** What a leader saves: every field, on the revision they read. */
export type GuildRaidSettingsChangeRequest = {
  revision: number
  firstPage: GuildRaidFirstPage
  hiddenPages: S["GuildRaidHiddenPages"]
  privacy: GuildRaidPrivacy
  defaultFilter: GuildRaidDefaultFilter
}

/** A stored season number, or the newest stored season. */
export type GuildRaidModifierSeason = number | "latest"

export function getGuildRaidSettings(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/guild/raid/settings", { signal }))
}

export function setGuildRaidSettings(body: GuildRaidSettingsChangeRequest) {
  return unwrap(apiClient().PUT("/api/v1/guild/raid/settings", { body }))
}

export function getGuildRaidModifiers(
  season: GuildRaidModifierSeason,
  signal?: AbortSignal
) {
  return unwrap(
    apiClient().GET("/api/v1/guild/raid/seasons/{season}/modifiers", {
      params: { path: { season: String(season) } },
      signal,
    })
  )
}

export function setGuildRaidModifiers(
  season: number,
  modifiers: readonly GuildRaidModifierChange[]
) {
  return unwrap(
    apiClient().PUT("/api/v1/guild/raid/seasons/{season}/modifiers", {
      params: { path: { season: String(season) } },
      body: { modifiers: [...modifiers] },
    })
  )
}
