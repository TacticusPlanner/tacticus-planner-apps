import type { GuildRaidSummary } from "@/entities/guild-raid/performance"

export type SeasonStatus = "live" | "ended" | "final" | "summary" | "notLoaded"

/**
 * How the season switcher labels each of the summary's seasons, which come newest first. A summarised season
 * reads "Summary" and one that can be loaded from Tacticus "Not loaded", whatever its finality. Only the newest
 * season can be live: an older one stays not final until the API reads it once more after it ended, so it
 * reads as ended until then.
 */
export function seasonStatuses(
  seasons: GuildRaidSummary["seasons"]
): SeasonStatus[] {
  return seasons.map((season, index) =>
    season.detail === "Summary"
      ? "summary"
      : season.detail === "NotLoaded"
        ? "notLoaded"
        : season.final
          ? "final"
          : index === 0
            ? "live"
            : "ended"
  )
}
