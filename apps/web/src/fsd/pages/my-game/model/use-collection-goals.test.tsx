import { beforeEach, describe, expect, it, vi } from "vitest"

import type { GoalDetail } from "@/entities/goal"
import { setTestAuth } from "@/test/auth"
import { renderHook } from "@/test/render"

import { goalUnitIds, useCollectionGoals } from "./use-collection-goals"

const goalsQuery = vi.hoisted(() => ({
  current: { data: undefined, isError: false } as {
    data: { goals: Pick<GoalDetail, "entityId" | "status">[] } | undefined
    isError: boolean
  },
  options: undefined as { enabled?: boolean } | undefined,
}))
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQuery: (options: { enabled?: boolean }) => {
    goalsQuery.options = options
    return goalsQuery.current
  },
}))

const goals: Pick<GoalDetail, "entityId" | "status">[] = [
  { entityId: "ultraTitus", status: "Active" },
  { entityId: "ultraTitus", status: "Paused" },
  { entityId: "ultraDreadnought", status: "Paused" },
  { entityId: "blackAbaddon", status: "Completed" },
  { entityId: "ultraCalgar", status: "Archived" },
]

describe("goalUnitIds", () => {
  it("counts active and paused goals, not completed or archived ones", () => {
    expect([...goalUnitIds(goals)]).toEqual(["ultraTitus", "ultraDreadnought"])
  })
})

describe("useCollectionGoals", () => {
  beforeEach(() => {
    goalsQuery.current = { data: undefined, isError: false }
    setTestAuth({ authenticated: true })
  })

  it("is loading until the goals are read, then gives their units", () => {
    const { result, rerender } = renderHook(() => useCollectionGoals())
    expect(result.current).toEqual({ status: "loading" })

    goalsQuery.current = { data: { goals }, isError: false }
    rerender()
    expect(result.current).toEqual({
      status: "ready",
      unitIds: new Set(["ultraTitus", "ultraDreadnought"]),
    })
  })

  it("is unavailable when the goals cannot be read", () => {
    goalsQuery.current = { data: undefined, isError: true }
    const { result } = renderHook(() => useCollectionGoals())
    expect(result.current).toEqual({ status: "unavailable" })
  })

  it("is unavailable signed out, and requests nothing", () => {
    setTestAuth({ authenticated: false })
    const { result } = renderHook(() => useCollectionGoals())
    expect(result.current).toEqual({ status: "unavailable" })
    expect(goalsQuery.options?.enabled).toBe(false)
  })
})
