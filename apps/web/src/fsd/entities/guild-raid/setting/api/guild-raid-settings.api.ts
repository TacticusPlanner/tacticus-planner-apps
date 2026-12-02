import { apiClient, unwrap } from "@/shared/api"
import type { ApiSchemas } from "@/shared/api"

// Wire shapes, generated from the API's OpenAPI document (spec: api-contract-sync); never hand-written.
type S = ApiSchemas

export type GuildRaidSettings = S["GuildRaidSettingsResponse"]
export type GuildRaidPage = S["GuildRaidPage"]
export type GuildRaidPrivacy = S["GuildRaidPrivacy"]
export type GuildRaidModifiers = S["GuildRaidModifiersResponse"]
export type GuildRaidEncounterModifier = S["GuildRaidEncounterModifier"]

/**
 * A request schema with its top-level fields required: the API declares them nullable only so that it can answer
 * 400 for a missing one, and the web always sends every field.
 */
type Filled<T> = { [K in keyof T]-?: NonNullable<T[K]> }

/** One encounter's text; a blank text clears it. */
export type GuildRaidModifierChange = Filled<S["GuildRaidModifierChange"]>

/** What a leader saves: every field, on the revision they read. */
export type GuildRaidSettingsChangeRequest = Filled<
  S["SetGuildRaidSettingsRequest"]
>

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
