import { useMutation, useQueryClient } from "@tanstack/react-query"

import { loadGuildRaidSeason } from "../api/guild-raid-performance.api"
import { guildRaidPerformanceKeys } from "../api/guild-raid-performance.queries"

/** Loads a past season from Tacticus. On success every raid read (the summary and its seasons, tokens) is read
 *  again; the promise settles once that refetch has finished. */
export function useLoadGuildRaidSeason() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (season: number) => loadGuildRaidSeason(season),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: guildRaidPerformanceKeys.all }),
  })
}
