import { useCallback, useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { UseQueryResult } from "@tanstack/react-query"

import { apiIssue } from "@/shared/api"

import { refreshGuildRaidStatus } from "../api/guild-raid-status.api"
import type { GuildRaidStatusResult } from "../api/guild-raid-status.api"
import {
  guildRaidStatusQueries,
  guildRaidStatusQueryKey,
} from "../api/guild-raid-status.queries"

// A persisted observation over an hour old is treated as due for a background refresh — the same
// "sync at most hourly, but keep what's synced usable" gate `player-data-provider.tsx` uses, but
// checked once per page mount instead of on a recurring interval: Guild Raid status only matters while
// the Guild Raids page is open, unlike player data the whole app depends on.
export const guildRaidAutoRefreshAfterMs = 60 * 60 * 1000

/**
 * Why Tacticus won't serve raids for the guild's stored API key, so only replacing the key fixes the refresh:
 * `rejected` when Tacticus refused the key itself, `ownerNotInGuild` when the player who created it is no
 * longer in a guild.
 */
export type GuildRaidKeyIssue = "rejected" | "ownerNotInGuild"

export type UseGuildRaidStatusResult = {
  query: UseQueryResult<GuildRaidStatusResult>
  refresh: () => void
  isRefreshing: boolean
  refreshError: unknown
  keyIssue: GuildRaidKeyIssue | null
}

function keyIssueOf(error: unknown): GuildRaidKeyIssue | null {
  if (apiIssue(error, "guildRaidTokenRejected")) return "rejected"
  if (apiIssue(error, "guildRaidKeyOwnerNotInGuild")) return "ownerNotInGuild"
  return null
}

function isDue(result: GuildRaidStatusResult, now: number): boolean {
  if (result.kind === "neverObserved") return true
  return (
    now - Date.parse(result.status.observedAt) > guildRaidAutoRefreshAfterMs
  )
}

/**
 * Reads persisted Guild Raid status immediately and, once per mount, checks whether it is stale enough to
 * warrant one background forced refresh. A status that is missing, or goes missing while mounted, always
 * starts one: the API also answers "never observed" for a saved status a game update made unusable, and
 * the first check may have seen only a recent cached one. No recurring interval runs. `refresh` is also the
 * page's manual "refresh now" action; it's a no-op while a refresh is already pending so the page can
 * never have two forced refreshes in flight.
 */
export function useGuildRaidStatus(): UseGuildRaidStatusResult {
  const queryClient = useQueryClient()
  const query = useQuery(guildRaidStatusQueries.current())
  const hasCheckedMountRef = useRef(false)
  const wasNeverObservedRef = useRef(false)
  // Belt-and-suspenders alongside `mutation.isPending`: two synchronous `refresh()` calls (e.g. a
  // double click, or a click racing the mount-triggered auto-refresh) happen before React has
  // re-rendered with the pending state, so `isPending` alone would let both through.
  const isRefreshingRef = useRef(false)
  // Kept apart from `mutation.error`: a retry inside the API's one-minute cooldown doesn't ask Tacticus
  // (it answers 503, or 200 with the saved status marked stale), which says nothing new about the key.
  const [keyIssue, setKeyIssue] = useState<GuildRaidKeyIssue | null>(null)

  const mutation = useMutation({
    mutationFn: () => refreshGuildRaidStatus(),
    onSuccess: (status) => {
      const observed: GuildRaidStatusResult = { kind: "observed", status }
      queryClient.setQueryData(guildRaidStatusQueryKey, observed)
      if (status.freshness === "fresh") {
        setKeyIssue(null)
      }
    },
    onError: (error) => {
      const issue = keyIssueOf(error)
      if (issue) {
        setKeyIssue(issue)
      }
    },
    onSettled: () => {
      isRefreshingRef.current = false
    },
  })

  const mutate = mutation.mutate
  const startRefresh = useCallback(() => {
    if (isRefreshingRef.current) {
      return
    }
    isRefreshingRef.current = true
    mutate()
  }, [mutate])

  useEffect(() => {
    if (!query.isSuccess) {
      return
    }

    const isFirstCheck = !hasCheckedMountRef.current
    hasCheckedMountRef.current = true
    const neverObserved = query.data.kind === "neverObserved"
    const becameNeverObserved = neverObserved && !wasNeverObservedRef.current
    wasNeverObservedRef.current = neverObserved

    if (
      becameNeverObserved ||
      (isFirstCheck && isDue(query.data, Date.now()))
    ) {
      startRefresh()
    }
  }, [query.isSuccess, query.data, startRefresh])

  return {
    query,
    refresh: startRefresh,
    isRefreshing: mutation.isPending,
    refreshError: mutation.error,
    keyIssue,
  }
}
