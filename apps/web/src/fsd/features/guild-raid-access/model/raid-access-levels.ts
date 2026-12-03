import type {
  GuildCallerRaidAccess,
  GuildRaidAccessLevel,
  RegisteredGuild,
} from "@/entities/guild"

/** The levels a leader picks from, least to most. */
export const RAID_ACCESS_LEVELS = [
  "None",
  "Own",
  "OwnAndAggregates",
  "WholeGuild",
] as const satisfies readonly GuildRaidAccessLevel[]

/** The one name of a level, shared by the read-only text and the select options. */
export function raidAccessLevelKey(level: GuildRaidAccessLevel) {
  return `guild.raidAccess.levels.${level}` as const
}

/** What the caller reads, in words: their level, or why it is capped while their claim is unconfirmed. */
export function callerRaidAccessKey(
  access: GuildCallerRaidAccess,
  claimState: RegisteredGuild["callerClaimState"]
) {
  if (access === "GuildAggregates") return "guild.raidAccess.caller.unconfirmed"
  if (access === "None" && claimState === "rejected")
    return "guild.raidAccess.caller.rejected"
  return "guild.raidAccess.caller.level"
}
