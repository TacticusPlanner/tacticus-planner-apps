import { useEffect, useRef } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
  guildRaidStatusQueryKey,
  guildRaidStatusRefreshKey,
  refreshedRecently,
  refreshGuildRaidStatus,
} from "@/entities/guild-raid-status"
import type { GuildRaidStatusResult } from "@/entities/guild-raid-status"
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
    onSuccess: (status) => {
      const observed: GuildRaidStatusResult = { kind: "observed", status }
      queryClient.setQueryData(guildRaidStatusQueryKey, observed)
      void queryClient.invalidateQueries({
        queryKey: guildRaidPerformanceKeys.readiness,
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
