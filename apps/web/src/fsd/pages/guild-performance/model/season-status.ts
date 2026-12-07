import type { GuildRaidSummary } from "@/entities/guild-raid/performance"

export type SeasonStatus = "live" | "ended" | "final"

/**
 * How the season switcher labels each of the summary's seasons, which come newest first. Only the newest
 * season can be live: an older one stays not final until the API reads it once more after it ended, so it
 * reads as ended until then.
 */
export function seasonStatuses(
  seasons: GuildRaidSummary["seasons"]
): SeasonStatus[] {
  return seasons.map((season, index) =>
    season.final ? "final" : index === 0 ? "live" : "ended"
  )
}
