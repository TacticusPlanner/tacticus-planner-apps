import { queryOptions } from "@tanstack/react-query"

import { SERVER_DATA_STALE_TIME } from "@/shared/api"

import {
  bossPickKey,
  getGuildRaidHistory,
  getGuildRaidHits,
  getGuildRaidReadiness,
  getGuildRaidSummary,
  getGuildRaidTokens,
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

/** Excluded players as one string: equal sets give equal keys, whatever their order. */
export function excludedKey(excludedPlayers: readonly string[]): string {
  return [...new Set(excludedPlayers)]
    .toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .join(",")
}

const READINESS_REFETCH_MS = 5 * 60_000

export const guildRaidPerformanceKeys = {
  all: ["guild-raid-performance"] as const,
  /** Also read again after the player turns their readiness sharing on or off. */
  readiness: ["guild-raid-performance", "readiness"] as const,
}

export const guildRaidPerformanceQueries = {
  summary: (
    season: GuildRaidSeasonRef,
    filter: GuildRaidFilterRequest,
    excludedPlayers: readonly string[] = []
  ) =>
    queryOptions({
      queryKey: [
        ...guildRaidPerformanceKeys.all,
        "summary",
        season,
        filterKey(filter),
        excludedKey(excludedPlayers),
      ] as const,
      queryFn: ({ signal }) =>
        getGuildRaidSummary(season, filter, excludedPlayers, signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
  hits: (
    season: GuildRaidSeasonRef,
    filter: GuildRaidFilterRequest,
    excludedPlayers: readonly string[] = []
  ) =>
    queryOptions({
      queryKey: [
        ...guildRaidPerformanceKeys.all,
        "hits",
        season,
        filterKey(filter),
        excludedKey(excludedPlayers),
      ] as const,
      queryFn: ({ signal }) =>
        getGuildRaidHits(season, filter, excludedPlayers, signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
  /** Season- and filter-free: one entry, refreshed with the rest of the raid data. */
  tokens: () =>
    queryOptions({
      queryKey: [...guildRaidPerformanceKeys.all, "tokens"] as const,
      queryFn: ({ signal }) => getGuildRaidTokens(signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
  /** An estimate of this moment: read again on every mount, and every five minutes while visible. The client works
   *  out what regenerates in between (`advanceReadiness`). */
  readiness: () =>
    queryOptions({
      queryKey: guildRaidPerformanceKeys.readiness,
      queryFn: async ({ signal }) => {
        const response = await getGuildRaidReadiness(signal)
        return { response, receivedAt: performance.now() }
      },
      // `receivedAt` marks each response, so an unchanged one must not keep the old mark.
      structuralSharing: false,
      staleTime: 0,
      refetchInterval: READINESS_REFETCH_MS,
    }),
  /** Every stored season at once, for one filter. */
  history: (filter: GuildRaidFilterRequest) =>
    queryOptions({
      queryKey: [
        ...guildRaidPerformanceKeys.all,
        "history",
        filterKey(filter),
      ] as const,
      queryFn: ({ signal }) => getGuildRaidHistory(filter, signal),
      staleTime: SERVER_DATA_STALE_TIME,
    }),
}
