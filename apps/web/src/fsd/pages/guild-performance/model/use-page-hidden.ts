import { useEffect, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import {
  guildRaidSettingsKeys,
  guildRaidSettingsQueries,
} from "@/entities/guild-raid/setting"
import { apiIssue } from "@/shared/api"

/**
 * A page's read answering 403 `guildRaidPageHidden`: a leader hid the page or changed the caller's role, since they were
 * read. It reads both again, and the layout then sends the caller to their first visible page. `stuck` means that both
 * reads ended with the caller still here: one failed, or the page is visible again. The page then offers Retry, which
 * also calls `retrySettings`.
 */
export function usePageHidden(error: unknown) {
  const queryClient = useQueryClient()
  const settingsQuery = useQuery(guildRaidSettingsQueries.settings())
  const [reread, setReread] = useState(false)
  const hidden = apiIssue(error, "guildRaidPageHidden") !== null
  useEffect(() => {
    if (!hidden) return
    void Promise.all([
      queryClient.invalidateQueries({
        queryKey: guildRaidSettingsKeys.settings(),
      }),
      queryClient.invalidateQueries({
        queryKey: guildQueries.current().queryKey,
      }),
    ]).then(() => setReread(true))
  }, [hidden, queryClient])
  return {
    hidden,
    stuck: hidden && reread && !settingsQuery.isFetching,
    retrySettings: () => void settingsQuery.refetch(),
  }
}
