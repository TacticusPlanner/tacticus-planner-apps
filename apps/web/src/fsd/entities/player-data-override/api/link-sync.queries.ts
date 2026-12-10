import { queryOptions } from "@tanstack/react-query"

import { playerDataOverrideKey } from "./player-data-override.queries"

import { getLinkSyncState } from "./link-sync.api"

export const linkSyncQueries = {
  all: () => [...playerDataOverrideKey, "link-sync"] as const,
  current: () =>
    queryOptions({
      queryKey: [...linkSyncQueries.all(), "current"] as const,
      queryFn: ({ signal }) => getLinkSyncState(signal),
    }),
}
