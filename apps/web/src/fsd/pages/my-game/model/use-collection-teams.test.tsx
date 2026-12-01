import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Team } from "@/entities/team"
import { setTestAuth } from "@/test/auth"
import { renderHook } from "@/test/render"

import { useCollectionTeams } from "./use-collection-teams"

interface TeamsRead {
  data: { teams: Team[] } | undefined
  isError: boolean
  isFetching: boolean
  isFetchedAfterMount: boolean
}

const teamsQuery = vi.hoisted(() => ({
  current: undefined as unknown as TeamsRead,
  options: undefined as
    { enabled?: boolean; refetchOnMount?: unknown } | undefined,
}))
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQuery: (options: { enabled?: boolean; refetchOnMount?: unknown }) => {
    teamsQuery.options = options
    return teamsQuery.current
  },
}))

const raid = { id: "raid", name: "Raid" } as Team
const read = (overrides: Partial<TeamsRead>): TeamsRead => ({
  data: undefined,
  isError: false,
  isFetching: false,
  isFetchedAfterMount: false,
  ...overrides,
})

describe("useCollectionTeams", () => {
  beforeEach(() => {
    teamsQuery.current = read({ isFetching: true })
    setTestAuth({ authenticated: true })
  })

  it("is loading until the teams are read, with ids not known yet", () => {
    const { result } = renderHook(() => useCollectionTeams())
    expect(result.current).toEqual({
      state: { status: "loading" },
      offered: [],
      ids: undefined,
    })
  })

  it("always reads the list again on opening the page", () => {
    renderHook(() => useCollectionTeams())
    expect(teamsQuery.options).toMatchObject({
      enabled: true,
      refetchOnMount: "always",
    })
  })

  it("offers the player's teams and their ids once read on this visit", () => {
    teamsQuery.current = read({
      data: { teams: [raid] },
      isFetchedAfterMount: true,
    })
    const { result } = renderHook(() => useCollectionTeams())
    expect(result.current).toEqual({
      state: { status: "ready", teams: [raid] },
      offered: [raid],
      ids: ["raid"],
    })
  })

  it("offers a cached list but leaves team ids unchecked until the server's arrives", () => {
    for (const cached of [
      read({ data: { teams: [raid] }, isFetching: true }),
      read({
        data: { teams: [raid] },
        isFetchedAfterMount: true,
        isError: true,
      }),
    ]) {
      teamsQuery.current = cached
      const { result } = renderHook(() => useCollectionTeams())
      expect(result.current.state).toEqual({ status: "ready", teams: [raid] })
      expect(result.current.offered).toEqual([raid])
      expect(result.current.ids).toBeUndefined()
    }
  })

  it("is unavailable when the teams cannot be read", () => {
    teamsQuery.current = read({ isError: true, isFetchedAfterMount: true })
    const { result } = renderHook(() => useCollectionTeams())
    expect(result.current.state).toEqual({ status: "unavailable" })
    expect(result.current.ids).toBeUndefined()
  })

  it("requests nothing for a guest and keeps team ids unchecked", () => {
    setTestAuth({ authenticated: false })
    const { result } = renderHook(() => useCollectionTeams())
    expect(teamsQuery.options?.enabled).toBe(false)
    expect(result.current).toEqual({
      state: { status: "unavailable" },
      offered: [],
      ids: undefined,
    })
  })
})
