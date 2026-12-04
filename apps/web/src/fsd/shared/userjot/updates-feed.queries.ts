import { queryOptions } from "@tanstack/react-query"

import { fetchLatestUpdate } from "./updates-feed"

/** The newest changelog post, read at most every 30 minutes. A failed read is not retried: the
 *  feed is undocumented, and "no post" is a fine answer for everything that reads it. */
export const latestUpdateQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["userjot", "latest-update", projectId] as const,
    queryFn: () => fetchLatestUpdate(projectId),
    staleTime: 30 * 60_000,
    retry: false,
  })
