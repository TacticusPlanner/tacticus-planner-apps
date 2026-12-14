import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ApiError, apiIssue } from "@/shared/api"

const loadGuildRaidSeason = vi.fn()

vi.mock("../api/guild-raid-performance.api", async (original) => ({
  ...(await original<object>()),
  loadGuildRaidSeason: (...args: unknown[]) => loadGuildRaidSeason(...args),
}))

import { AUTOMATIC_FILTER } from "./automatic-filter"
import { guildRaidPerformanceQueries } from "../api/guild-raid-performance.queries"
import { SEASON_NOT_FOUND } from "./season-detail"
import { useLoadGuildRaidSeason } from "./use-load-guild-raid-season"

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const summaryKey = guildRaidPerformanceQueries.summary(
    "latest",
    AUTOMATIC_FILTER
  ).queryKey
  const tokensKey = guildRaidPerformanceQueries.tokens().queryKey
  queryClient.setQueryData(summaryKey, { season: 115 } as never)
  queryClient.setQueryData(tokensKey, { seasons: [] } as never)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => useLoadGuildRaidSeason(), { wrapper })
  const stale = () => ({
    summary: queryClient.getQueryState(summaryKey)?.isInvalidated,
    tokens: queryClient.getQueryState(tokensKey)?.isInvalidated,
  })
  return { ...hook, stale }
}

describe("useLoadGuildRaidSeason", () => {
  beforeEach(() => {
    loadGuildRaidSeason.mockReset()
  })

  it("loads the season and marks the summary and tokens to be read again", async () => {
    loadGuildRaidSeason.mockResolvedValue({ season: 112, detail: "Summary" })
    const { result, stale } = setup()

    await act(() => result.current.mutateAsync(112))

    expect(loadGuildRaidSeason).toHaveBeenCalledWith(112)
    expect(stale()).toEqual({ summary: true, tokens: true })
  })

  it("surfaces a season Tacticus no longer serves by its issue code", async () => {
    loadGuildRaidSeason.mockRejectedValue(
      new ApiError(404, "Not found", { issueCode: SEASON_NOT_FOUND })
    )
    const { result, stale } = setup()

    act(() => result.current.mutate(104))
    await waitFor(() => expect(result.current.isError).toBe(true))
    const error = result.current.error

    expect(apiIssue(error, SEASON_NOT_FOUND)?.status).toBe(404)
    expect(stale()).toEqual({ summary: false, tokens: false })
  })
})
