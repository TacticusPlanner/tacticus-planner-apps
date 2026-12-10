import { apiClient, unwrap } from "@/shared/api"
import type { ApiSchemas } from "@/shared/api"

// Wire shapes, generated from the API's OpenAPI document (spec: api-contract-sync); never hand-written.
type S = ApiSchemas

/** The backend's GuildRole enum by its C# name — not the upstream Tacticus spelling (CO_LEADER etc.). */
export type GuildRole = S["GuildRole"]
export type GuildMemberSummary = S["GuildMemberSummary"]
export type RegisteredGuild = S["RegisteredGuildResponse"]
export type MyGuildResponse = S["MyGuildResponse"]
export type GuildPlayer = S["GuildPlayerSummary"]
export type GuildPlayerClaim = S["GuildPlayerClaim"]
export type GuildClaimReference = S["GuildClaimReference"]
export type ConfirmGuildClaimsResult = S["ConfirmGuildClaimsResponse"]
/** What a role may read of the guild's raid hits; Leaders and Co-Leaders always read the whole guild. */
export type GuildRaidAccessLevel = S["GuildRaidAccessLevel"]
export type GuildRaidAccessSettings = S["GuildRaidAccessSettings"]
/** What the caller reads: their role's level, capped while their claim is unconfirmed. */
export type GuildCallerRaidAccess = S["GuildRaidAccess"]

export function getMyGuild(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/guild", { signal }))
}

export function registerGuild(request: S["RegisterGuildRequest"]) {
  return unwrap(apiClient().POST("/api/v1/guild/register", { body: request }))
}

/**
 * Confirms the caller's own pending Leader or Co-Leader claim with a working Guild API key of their guild. The API
 * only checks the key: the guild keeps the key it has stored.
 */
export function confirmGuildClaimWithKey(
  request: S["ConfirmGuildClaimWithKeyRequest"]
) {
  return unwrap(
    apiClient().POST("/api/v1/guild/claim/confirm-with-key", { body: request })
  )
}

export function syncMyGuild() {
  return unwrap(apiClient().POST("/api/v1/guild/sync"))
}

/**
 * Development only: the role the caller sees their guild as, or null for their game role. The API answers 404
 * outside Development, so only a dev build calls it.
 */
export function setDevelopmentGuildRole(role: GuildRole | null) {
  return unwrap(
    apiClient().PUT("/api/v1/guild/development/role", { body: { role } })
  )
}

export async function purgeGuild() {
  await unwrap(apiClient().DELETE("/api/v1/guild"))
}

/**
 * Unlinks the caller from their guild in Planner, for any role. No Tacticus call, so it works when the guild's
 * stored key no longer does; the guild stays for its other members.
 */
export async function leaveGuild() {
  await unwrap(apiClient().DELETE("/api/v1/guild/membership"))
}

/** The guild's players with their claims; for a confirmed Leader or Co-Leader only (`canManageMembers`). */
export function getGuildPlayers(signal?: AbortSignal) {
  return unwrap(apiClient().GET("/api/v1/guild/players", { signal }))
}

/** Sets a player's name; a blank or null name clears it. */
export async function setGuildPlayerName(
  playerId: string,
  name: string | null
) {
  await unwrap(
    apiClient().PUT("/api/v1/guild/players/{playerId}/name", {
      params: { path: { playerId } },
      body: { name },
    })
  )
}

export async function confirmGuildClaim(claim: GuildClaimReference) {
  await unwrap(
    apiClient().POST("/api/v1/guild/members/{guildMemberId}/confirm", {
      params: { path: { guildMemberId: claim.guildMemberId } },
      body: { profileClaimId: claim.profileClaimId },
    })
  )
}

export async function rejectGuildClaim(claim: GuildClaimReference) {
  await unwrap(
    apiClient().POST("/api/v1/guild/members/{guildMemberId}/reject", {
      params: { path: { guildMemberId: claim.guildMemberId } },
      body: { profileClaimId: claim.profileClaimId },
    })
  )
}

/** Sets both levels at once; for a confirmed Leader or Co-Leader (`canManageMembers`). */
/** The levels are part of the Guild Raid settings: send the settings revision read, and get the next one back. */
export function setGuildRaidAccess(
  levels: GuildRaidAccessSettings & { revision: number }
) {
  return unwrap(apiClient().PUT("/api/v1/guild/raid-access", { body: levels }))
}

export function confirmGuildClaims(claims: GuildClaimReference[]) {
  return unwrap(
    apiClient().POST("/api/v1/guild/members/confirm", { body: { claims } })
  )
}
