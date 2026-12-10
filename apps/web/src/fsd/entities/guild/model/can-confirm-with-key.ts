import type { RegisteredGuild } from "../api/guild.api"

/**
 * Whether the caller can confirm their own claim with a working Guild API key: a Leader or Co-Leader whose claim
 * waits. A rejected claim waits for a confirmed leader instead.
 */
export function canConfirmWithKey(guild: RegisteredGuild): boolean {
  return (
    guild.callerClaimState === "pending" &&
    (guild.callerRole === "Leader" || guild.callerRole === "CoLeader")
  )
}
