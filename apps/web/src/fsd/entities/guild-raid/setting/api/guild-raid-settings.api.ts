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

/** What a leader saves: every field, on the revision they read. */
export type GuildRaidSettingsChangeRequest = Filled<
  S["SetGuildRaidSettingsRequest"]
>

/** The API's defaults: 28 a season (2 a day over 14 days of tokens), full spend at 26, warn below 23. */
export const DEFAULT_GUILD_TOKENS: GuildRaidTokens = {
  mode: "Fixed",
  perSeason: 28,
  perDay: 2,
  fullSpendAt: 26,
  warnBelow: 23,
  allowPersonalBands: true,
}

/** The schema says `tokens` is always there; an API that predates it leaves it out, which reads as the defaults. */
export function withTokens(
  settings: Omit<GuildRaidSettings, "tokens"> &
    Partial<Pick<GuildRaidSettings, "tokens">>
): GuildRaidSettings {
  return { ...settings, tokens: settings.tokens ?? DEFAULT_GUILD_TOKENS }
}

export async function getGuildRaidSettings(
  signal?: AbortSignal
): Promise<GuildRaidSettings> {
  return withTokens(
    await unwrap(apiClient().GET("/api/v1/guild/raid/settings", { signal }))
  )
}

export async function setGuildRaidSettings(
  body: GuildRaidSettingsChangeRequest
): Promise<GuildRaidSettings> {
  return withTokens(
    await unwrap(apiClient().PUT("/api/v1/guild/raid/settings", { body }))
  )
}
