import { QueryClientProvider, useQuery } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  guildRaidStatusQueries,
  guildRaidStatusQueryKey,
  guildRaidStatusRefreshKey,
} from "@/entities/guild-raid-status"
import { guildRaidPerformanceKeys } from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"
import { act, renderHook, waitFor } from "@/test/render"

const refresh = vi.hoisted(() => vi.fn())
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.method === "POST" ? refresh() : new Promise(() => {})
    ),
  }
})

import { useRefreshOldHits } from "./use-refresh-old-hits"

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString()
const status = { state: "noActiveSeason", season: null }

const renderIt = (hitsObservedAt: string | null | undefined) =>
  renderHook(
    ({ at }: { at: string | null | undefined }) => {
      useRefreshOldHits(at)
      return useQuery(guildRaidStatusQueries.current()).data
    },
    { initialProps: { at: hitsObservedAt } }
  )

beforeEach(() => {
  refresh.mockReset().mockResolvedValue(status)
})

describe("useRefreshOldHits", () => {
  it("refreshes hits over an hour old once, and shares what it got", async () => {
    const { rerender, result } = renderIt(undefined)
    expect(refresh).not.toHaveBeenCalled()

    rerender({ at: ago(120) })
    await waitFor(() =>
      expect(result.current).toEqual({ kind: "observed", status })
    )
    rerender({ at: ago(90) })
    await act(async () => {})
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("refreshes hits that were never read", async () => {
    renderIt(null)
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
  })

  it("has every figure read again, the season summary included", async () => {
    const { queryClient } = renderIt(undefined)
    const summary = [...guildRaidPerformanceKeys.all, "summary"]
    queryClient.setQueryData(summary, {})
    renderHook(() => useRefreshOldHits(null), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    })
    await waitFor(() =>
      expect(queryClient.getQueryState(summary)?.isInvalidated).toBe(true)
    )
  })

  it("leaves recent hits alone, also once they get old while the page is open", async () => {
    const { rerender } = renderIt(ago(10))
    rerender({ at: ago(61) })
    await act(async () => {})
    expect(refresh).not.toHaveBeenCalled()
  })

  it("keeps what it had when the refresh fails", async () => {
    refresh.mockRejectedValue(new ApiError(503, "down"))
    const { result } = renderIt(ago(120))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(result.current).toBeUndefined()
  })

  it("targets the keys the pages read", () => {
    expect(guildRaidStatusQueryKey[0]).toBe(guildRaidStatusRefreshKey[0])
    expect(guildRaidPerformanceKeys.readiness.slice(0, 1)).toEqual(
      guildRaidPerformanceKeys.all.slice(0, 1)
    )
  })
})
