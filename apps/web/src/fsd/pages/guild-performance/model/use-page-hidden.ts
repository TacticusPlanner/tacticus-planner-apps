import { useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import {
  guildRaidSettingsKeys,
  guildRaidSettingsQueries,
} from "@/entities/guild-raid/setting"
import { apiIssue } from "@/shared/api"

/**
 * A page's read answering 403 `guildRaidPageHidden`: a leader hid the page since the settings were read. It reads
 * them again, and the layout then sends the caller to their first visible page. `stuck` means that read failed too,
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
    }
  }, [hidden, queryClient])
  return {
    hidden,
    stuck: hidden && settingsQuery.isError && !settingsQuery.isFetching,
    retrySettings: () => void settingsQuery.refetch(),
  }
}
