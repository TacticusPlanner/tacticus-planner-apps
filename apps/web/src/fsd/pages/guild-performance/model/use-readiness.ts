import { useLiveReadiness } from "@/entities/guild-raid/performance"

import { useRefreshOldHits } from "./use-refresh-old-hits"

/**
 * The readiness read behind the Overview and Your overview: the live estimate, its background refresh of old hits, and
 * how to draw it. A failed read again keeps the figures it has. Use it once per page, as each use asks for a refresh.
 */
export function useReadiness() {
  const { query, live } = useLiveReadiness()
  useRefreshOldHits(query.data?.response.hitsObservedAt)
  if (live) return { status: "ready", live } as const
  return query.isError
    ? ({ status: "failed", retry: () => void query.refetch() } as const)
    : ({ status: "loading" } as const)
}
export type Readiness = ReturnType<typeof useReadiness>
