import { DEFAULT_TEAM_MINIMUM_PLAYERS } from "@/entities/guild-raid/performance"
import type { GuildRaidPrivacy } from "@/entities/guild-raid/setting"

/** The API's privacy while the guild's Raid settings are not read: a team three players used, no names. */
export const DEFAULT_PRIVACY: GuildRaidPrivacy = {
  teamMinimumPlayers: DEFAULT_TEAM_MINIMUM_PLAYERS,
  showNames: false,
}
