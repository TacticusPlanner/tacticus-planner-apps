import type { GuildRaidSeasonDetail } from "../api/guild-raid-performance.api"

/** The issue code of a season Tacticus no longer serves, or one the guild can't load. */
export const SEASON_NOT_FOUND = "guildRaidSeasonNotFound"

/** Whether a season keeps its individual hits, teams and loops: only a `Full` one does, so a page reads hits
 *  only then (spec: guild-performance-shell, "A summarised season says what isn't kept"). */
export const hasHitDetail = (detail: GuildRaidSeasonDetail | undefined) =>
  detail === "Full"
