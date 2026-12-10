import type { GuildMemberSummary, RegisteredGuild } from "../api/guild.api"

/**
 * The guild's confirmed Leader and Co-Leaders, in roster order: who can confirm a waiting member
 * (spec: guild-member-management).
 */
export function confirmedLeadersOf(
  guild: RegisteredGuild
): GuildMemberSummary[] {
  const members = new Map(
    guild.members.map((member) => [member.guildMemberId, member])
  )
  return guild.confirmedLeaderMemberIds
    .map((id) => members.get(id))
    .filter((member) => member !== undefined)
}

/**
 * The confirmed leaders' names as one phrase in the app language ("Bob or Alice"), or null while the
 * guild has no confirmed leader.
 */
export function confirmedLeaderNames(
  guild: RegisteredGuild,
  language: string
): string | null {
  const leaders = confirmedLeadersOf(guild)
  if (leaders.length === 0) return null
  return new Intl.ListFormat(language, { type: "disjunction" }).format(
    leaders.map((leader) => leader.displayLabel)
  )
}
