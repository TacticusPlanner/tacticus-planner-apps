import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Team } from "@/entities/team"
import { setTestAuth } from "@/test/auth"
import { renderHook } from "@/test/render"

import { useCollectionTeams } from "./use-collection-teams"

const teamsQuery = vi.hoisted(() => ({
  current: { data: undefined, isError: false } as {
    data: { teams: Team[] } | undefined
    isError: boolean
  },
  enabled: undefined as boolean | undefined,
}))
vi.mock("@/entities/team", () => ({
  useTeams: (enabled: boolean) => {
    teamsQuery.enabled = enabled
    return teamsQuery.current
  },
}))

const raid = { id: "raid", name: "Raid" } as Team

describe("useCollectionTeams", () => {
  beforeEach(() => {
    teamsQuery.current = { data: undefined, isError: false }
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

  it("offers the player's teams and their ids once read", () => {
    teamsQuery.current = { data: { teams: [raid] }, isError: false }
    const { result } = renderHook(() => useCollectionTeams())
    expect(result.current).toEqual({
      state: { status: "ready", teams: [raid] },
      offered: [raid],
      ids: ["raid"],
    })
  })

  it("is unavailable when the teams cannot be read", () => {
    teamsQuery.current = { data: undefined, isError: true }
    const { result } = renderHook(() => useCollectionTeams())
    expect(result.current.state).toEqual({ status: "unavailable" })
    expect(result.current.ids).toBeUndefined()
  })

  it("requests nothing for a guest and keeps team ids unchecked", () => {
    setTestAuth({ authenticated: false })
    const { result } = renderHook(() => useCollectionTeams())
    expect(teamsQuery.enabled).toBe(false)
    expect(result.current).toEqual({
      state: { status: "unavailable" },
      offered: [],
      ids: undefined,
    })
  })
})
