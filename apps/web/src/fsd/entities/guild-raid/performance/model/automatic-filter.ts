import type { GuildRaidFilterRequest } from "../api/guild-raid-performance.api"

/** The API's automatic filter, and the guild's default filters until a leader changes them. */
export const AUTOMATIC_FILTER: GuildRaidFilterRequest = {
  bosses: null,
  encounters: "All",
  damage: "Battle",
  kills: "Exclude",
}
