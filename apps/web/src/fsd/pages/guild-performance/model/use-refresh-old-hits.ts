import { useEffect, useRef } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
  guildRaidStatusRefreshKey,
  raidStatusGuild,
  refreshedRecently,
  refreshGuildRaidStatus,
  storeRefreshedStatus,
} from "@/entities/guild-raid-status"
import { guildRaidPerformanceKeys } from "@/entities/guild-raid/performance"
import { HOUR_MS } from "@/shared/lib"

/**
 * Asks once per mount for the guild's latest raid hits when those behind the readiness estimate are over an hour old,
 * or were never read (spec: guild-performance-readiness). The page keeps its figures meanwhile, and after a failure.
 * `hitsObservedAt` is undefined until the readiness read answers.
 */
export function useRefreshOldHits(hitsObservedAt: string | null | undefined) {
  const queryClient = useQueryClient()
  const checked = useRef(false)
  const { mutate } = useMutation({
    mutationKey: guildRaidStatusRefreshKey,
    mutationFn: () => refreshGuildRaidStatus(),
    onMutate: () => raidStatusGuild(queryClient),
    onSuccess: async (status, _variables, startedFor) => {
      await storeRefreshedStatus(queryClient, status, startedFor)
      // The season summary too: the toolbar can't tell new hits from the status it hadn't loaded yet.
      void queryClient.invalidateQueries({
        queryKey: guildRaidPerformanceKeys.all,
      })
    },
  })

  useEffect(() => {
    if (hitsObservedAt === undefined || checked.current) return
    checked.current = true
    const old =
      hitsObservedAt === null ||
      Date.now() - Date.parse(hitsObservedAt) > HOUR_MS
    // The toolbar makes the same check of the raid status when the first Guild Raid page opens.
    if (old && !refreshedRecently(queryClient)) mutate()
  }, [hitsObservedAt, mutate, queryClient])
}
