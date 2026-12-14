import { useMutation, useQueryClient } from "@tanstack/react-query"

import { loadGuildRaidHistory } from "../api/guild-raid-performance.api"
import { guildRaidPerformanceKeys } from "../api/guild-raid-performance.queries"

/** Loads the guild's missing past seasons in one request. Every raid read is read again afterwards, even when the
 *  answer reports a failed season (what loaded before it is stored); the promise settles once that refetch ends. */
export function useLoadGuildRaidHistory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => loadGuildRaidHistory(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: guildRaidPerformanceKeys.all }),
  })
}
