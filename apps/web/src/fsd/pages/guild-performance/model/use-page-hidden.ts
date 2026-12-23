import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { guildQueries } from "@/entities/guild"
import {
  guildRaidSettingsKeys,
  guildRaidSettingsQueries,
} from "@/entities/guild-raid/setting"
import { apiIssue } from "@/shared/api"

/**
 * A page's read answering 403 `guildRaidPageHidden`: a leader hid the page or changed the caller's role, since they were
 * read. It reads both again, and the layout then sends the caller to their first visible page. `stuck` means that read failed too,
 * so nothing will send them on and the page offers `retrySettings`.
 */
export function usePageHidden(error: unknown) {
  const queryClient = useQueryClient()
  const settingsQuery = useQuery(guildRaidSettingsQueries.settings())
  const hidden = apiIssue(error, "guildRaidPageHidden") !== null
  useEffect(() => {
    if (hidden) {
      void queryClient.invalidateQueries({
        queryKey: guildRaidSettingsKeys.settings(),
      })
      void queryClient.invalidateQueries({
        queryKey: guildQueries.current().queryKey,
      })
    }
  }, [hidden, queryClient])
  return {
    hidden,
    stuck: hidden && settingsQuery.isError && !settingsQuery.isFetching,
    retrySettings: () => void settingsQuery.refetch(),
  }
}
