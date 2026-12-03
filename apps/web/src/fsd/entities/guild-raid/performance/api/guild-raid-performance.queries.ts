import { queryOptions } from "@tanstack/react-query"

import { SERVER_DATA_STALE_TIME } from "@/shared/api"

import {
  bossPickKey,
  getGuildRaidHits,
  getGuildRaidSummary,
} from "./guild-raid-performance.api"
import type {
  GuildRaidFilterRequest,
  GuildRaidSeasonRef,
} from "./guild-raid-performance.api"

/** One string per filter: equal picks give equal keys, whatever order they were made in. */
export function filterKey(filter: GuildRaidFilterRequest): string {
  const bosses =
    filter.bosses === null
      ? "auto"
      : [...filter.bosses]
          .map(bossPickKey)
          .toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))
          .join(",")
  return [bosses, filter.encounters, filter.damage, filter.kills].join("|")
}

export const guildRaidPerformanceKeys = {
  all: ["guild-raid-performance"] as const,
}

export const guildRaidPerformanceQueries = {
  summary: (season: GuildRaidSeasonRef, filter: GuildRaidFilterRequest) =>
    queryOptions({
      queryKey: [
        ...guildRaidPerformanceKeys.all,
        "summary",
        season,
        filterKey(filter),
      ] as const,
      queryFn: ({ signal }) => getGuildRaidSummary(season, filter, signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
  hits: (season: GuildRaidSeasonRef, filter: GuildRaidFilterRequest) =>
    queryOptions({
      queryKey: [
        ...guildRaidPerformanceKeys.all,
        "hits",
        season,
        filterKey(filter),
      ] as const,
      queryFn: ({ signal }) => getGuildRaidHits(season, filter, signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
}
