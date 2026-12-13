import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { GuildRaidSummary } from "@/entities/guild-raid/performance"
import { ApiError } from "@/shared/api"

const api = vi.hoisted(() => ({ history: vi.fn() }))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.path.endsWith("/load-history") ? api.history() : undefined
    ),
  }
})

import { useLoadOlderSeasons } from "./use-load-older-seasons"

type Seasons = GuildRaidSummary["seasons"]

const ref = (season: number, detail: "Full" | "NotLoaded") => ({
  season,
  final: true,
  detail,
  startsAt: null,
  endsAt: null,
})

/** Stored seasons `stored`, then not-loaded ones `from` down to `to`. */
function seasons(stored: number[], from: number, to: number): Seasons {
  const notLoaded = Array.from({ length: from - to + 1 }, (_, i) => from - i)
  return [
    ...stored.map((season) => ref(season, "Full")),
    ...notLoaded.map((season) => ref(season, "NotLoaded")),
  ]
}

const finished = {
  loaded: [113],
  notFound: [],
  failedAt: null,
  failureIssueCode: null,
}

/** A load that answers only when the test says so. */
function heldHistory() {
  let settle: ((value: unknown) => void) | undefined
  api.history.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        settle = resolve
      })
  )
  return (answer: unknown = finished) => settle?.(answer)
}

function setup(list: Seasons) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return renderHook(
    () => useLoadOlderSeasons({ seasons: list, enabled: true }),
    { wrapper }
  )
}

describe("useLoadOlderSeasons", () => {
  beforeEach(() => {
    api.history.mockReset().mockResolvedValue(finished)
  })

  it("sends one request and lists the expected seasons oldest first while it runs", async () => {
    const answer = heldHistory()
    const { result } = setup(seasons([115, 114], 113, 100))

    expect(result.current.pending).toEqual([
      104, 105, 106, 107, 108, 109, 110, 111, 112, 113,
    ])
    await waitFor(() => {
      expect(api.history).toHaveBeenCalledTimes(1)
    })

    act(() => {
      answer()
    })
    await waitFor(() => {
      expect(result.current.pending).toEqual([])
    })
    expect(result.current.failed).toBe(false)
    expect(api.history).toHaveBeenCalledTimes(1)
  })

  it("sends nothing when 12 seasons are stored or none can be loaded", async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => 115 - i)
    const full = setup([
      ...twelve.map((s) => ref(s, "Full")),
      ref(103, "NotLoaded"),
    ])
    const none = setup([ref(115, "Full")])

    await act(async () => {
      await Promise.resolve()
    })
    expect(full.result.current.pending).toEqual([])
    expect(none.result.current.pending).toEqual([])
    expect(api.history).not.toHaveBeenCalled()
  })

  it("fails when the answer reports a season it could not read, and retries", async () => {
    api.history.mockResolvedValueOnce({
      loaded: [113],
      notFound: [],
      failedAt: 112,
      failureIssueCode: "tacticusUnreachable",
    })
    const { result } = setup(seasons([115], 114, 104))

    await waitFor(() => {
      expect(result.current.failed).toBe(true)
    })
    expect(result.current.pending).toEqual([])

    act(() => {
      result.current.retry()
    })
    await waitFor(() => {
      expect(result.current.failed).toBe(false)
    })
    expect(api.history).toHaveBeenCalledTimes(2)
  })

  it("fails when the request itself fails", async () => {
    api.history.mockRejectedValueOnce(new ApiError(429, "slow down"))
    const { result } = setup(seasons([115], 114, 104))

    await waitFor(() => {
      expect(result.current.failed).toBe(true)
    })
  })
})
