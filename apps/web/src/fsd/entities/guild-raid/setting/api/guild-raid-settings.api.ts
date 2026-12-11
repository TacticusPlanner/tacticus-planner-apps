import { apiClient, unwrap } from "@/shared/api"
import type { ApiSchemas } from "@/shared/api"

// Wire shapes, generated from the API's OpenAPI document (spec: api-contract-sync); never hand-written.
type S = ApiSchemas

export type GuildRaidSettings = S["GuildRaidSettingsResponse"]
export type GuildRaidPage = S["GuildRaidPage"]
export type GuildRaidPrivacy = S["GuildRaidPrivacy"]
export type GuildRaidTokens = S["GuildRaidTokens"]

/**
 * A request schema with its top-level fields required: the API declares them nullable only so that it can answer
 * 400 for a missing one, and the web always sends every field.
 */
type Filled<T> = { [K in keyof T]-?: NonNullable<T[K]> }

/** One encounter's text; a blank text clears it. */

/** What a leader saves: every field, on the revision they read. */
export type GuildRaidSettingsChangeRequest = Filled<
  S["SetGuildRaidSettingsRequest"]
>

export function getGuildRaidSettings(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/guild/raid/settings", { signal }))
}

export function setGuildRaidSettings(body: GuildRaidSettingsChangeRequest) {
  return unwrap(apiClient().PUT("/api/v1/guild/raid/settings", { body }))
}
