import { beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "@workspace/ui/lib/toast"
import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, act } from "@/test/render"

import { ApiError } from "@/shared/api"
import { setTestAuth } from "@/test/auth"

vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const api = vi.hoisted(() => ({
  updateGoalsStatus: vi.fn(),
  updateGoalOrder: vi.fn(),
  deleteGoal: vi.fn(),
}))
vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  updateGoalsStatus: api.updateGoalsStatus,
  updateGoalOrder: api.updateGoalOrder,
  deleteGoal: api.deleteGoal,
}))
// Each project's membership, changed in place the way the single PUT would.
const members = new Map<string, string[]>()
const changeProjectMembership = vi.fn(
  async (
    projectId: string,
    _current: readonly string[],
    change: (current: readonly string[]) => string[]
  ) => {
    const before = members.get(projectId) ?? []
    const after = [...new Set(change(before))]
    members.set(projectId, after)
    return { before, after }
  }
)
vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  changeProjectMembership: (...a: Parameters<typeof changeProjectMembership>) =>
    changeProjectMembership(...a),
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string, id: string) => `Unit ${id}`,
}))

import { useGoalActions } from "./use-goal-actions"

const listKey = ["goals", "list", { archived: false }]
const goal = (goalId: string, status = "Active", globalPriority = 1) => ({
  goalId,
  entityType: "Character",
  entityId: goalId,
  goalType: "Rank",
  status,
  globalPriority,
  projectIds: ["p1"],
  updatedAt: "2026-10-01T00:00:00Z",
  config: { rank: null },
})

let client: QueryClient
let invalidated: unknown[][]
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
const project = { projectId: "p1", name: "Proj", goalIds: ["a"] } as never
const destination = { projectId: "p3", name: "Dest", goalIds: [] } as never
const row = (goalId: string, projectIds: string[]) =>
  ({
    goalId,
    entityType: "Character",
    entityId: goalId,
    goalType: "Rank",
    projects: projectIds.map((projectId) => ({ projectId })),
  }) as never

const listGoal = (goalId: string) =>
  (
    client.getQueryData(listKey) as { goals: ReturnType<typeof goal>[] }
  ).goals.find((entry) => entry.goalId === goalId)

describe("useGoalActions", () => {
  beforeEach(() => {
    setTestAuth({ authenticated: true })
    client = new QueryClient()
    client.setQueryData(listKey, {
      orderRevision: 7,
      goals: [goal("a", "Active", 1), goal("b", "Paused", 2)],
    })
    invalidated = []
    vi.spyOn(client, "invalidateQueries").mockImplementation(
      async (filters?: { queryKey?: readonly unknown[] }) => {
        invalidated.push([...(filters?.queryKey ?? [])])
      }
    )
    api.updateGoalsStatus.mockReset()
    api.deleteGoal.mockReset().mockResolvedValue(undefined)
    changeProjectMembership.mockClear()
    members.clear()
    vi.mocked(toast.success).mockReset()
    vi.mocked(toast.error).mockReset()
  })

  describe("status", () => {
    it("sends a cascade as one request without an order revision for pause/resume, and writes every response", async () => {
      api.updateGoalsStatus.mockResolvedValue({
        goals: [goal("a", "Active", 1), goal("b", "Active", 2)],
        orderRevision: 7,
      })
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.setStatus("a", "Active", "Paused", [
          { goalId: "b", previousStatus: "Paused" },
        ])
      )

      expect(api.updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["a", "b"],
        status: "Active",
      })
      expect(listGoal("b")?.status).toBe("Active")
      expect(client.getQueryData(["goals", "detail", "b"])).toMatchObject({
        status: "Active",
      })
      expect(invalidated).toEqual([])
    })

    it("carries the list's order revision when completing, then refetches the goal lists once", async () => {
      api.updateGoalsStatus.mockResolvedValue({
        goals: [goal("a", "Completed", 0)],
        orderRevision: 8,
      })
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() => result.current.setStatus("a", "Completed", "Active"))

      expect(api.updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["a"],
        status: "Completed",
        expectedOrderRevision: 7,
      })
      expect(
        (client.getQueryData(listKey) as { orderRevision: number })
          .orderRevision
      ).toBe(8)
      expect(invalidated).toEqual([["goals", "list"]])
    })

    it("reverts every optimistic row of a rejected bulk change and names the goal holding the slot once", async () => {
      api.updateGoalsStatus.mockRejectedValue(
        new ApiError(409, "Occupied", {
          issueCode: "slotOccupied",
          current: goal("z", "Active", 3),
        })
      )
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.setStatusMany(
          [
            { goalId: "a", previousStatus: "Active" },
            { goalId: "b", previousStatus: "Paused" },
          ],
          "Paused"
        )
      )

      expect(api.updateGoalsStatus).toHaveBeenCalledTimes(1)
      expect(listGoal("a")?.status).toBe("Active")
      expect(listGoal("b")?.status).toBe("Paused")
      expect(toast.error).toHaveBeenCalledTimes(1)
      const message = vi.mocked(toast.error).mock.calls[0]![0] as string
      expect(message).toBe(
        "Unit a · Rank could not change: Unit z already has an active or paused Rank goal."
      )
      expect(message).toContain("Unit z")
      expect(message).not.toContain("Proj")
    })

    it("names the goal a taken slot refused, even when it isn't the first of the request", async () => {
      api.updateGoalsStatus.mockRejectedValue(
        new ApiError(409, "Occupied", {
          issueCode: "slotOccupied",
          current: goal("z", "Active", 3),
          extensions: { goalId: "b" },
        })
      )
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() => result.current.reopen(["a", "b"]))

      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        "Unit b · Rank could not change: Unit z already has an active or paused Rank goal.",
        undefined
      )
    })

    it("does not send an unarchive that would pass the per-type goal cap", async () => {
      client.setQueryData(listKey, {
        orderRevision: 7,
        goals: Array.from({ length: 200 }, (_, index) =>
          goal(`g${index}`, "Active", index + 1)
        ),
      })
      client.setQueryData(["goals", "list", { archived: true }], {
        orderRevision: 7,
        goals: [goal("old", "Archived", 0)],
      })
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() => result.current.setStatus("old", "Active", "Archived"))

      expect(api.updateGoalsStatus).not.toHaveBeenCalled()
      expect(toast.error).toHaveBeenCalledOnce()
    })

    it("reports the API's goalLimitReached with its own message", async () => {
      api.updateGoalsStatus.mockRejectedValue(
        new ApiError(400, "server text", { issueCode: "goalLimitReached" })
      )
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() => result.current.setStatus("a", "Paused", "Active"))

      expect(vi.mocked(toast.error).mock.calls[0]?.[0]).not.toContain(
        "server text"
      )
    })

    it("offers a reload when the order went stale", async () => {
      api.updateGoalsStatus.mockRejectedValue(
        new ApiError(409, "Stale", {
          issueCode: "goalOrderStale",
          current: { revision: 9, goalIds: ["a"] },
        })
      )
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() => result.current.setStatus("a", "Archived", "Active"))

      const options = vi.mocked(toast.error).mock.calls[0]![1] as unknown as {
        action: { onClick: () => void }
      }
      options.action.onClick()
      expect(invalidated).toEqual([["goals", "list"]])
    })
  })

  describe("mark done", () => {
    /** The API: refuses a stale revision, takes done goals out of the order and appends reopened ones. */
    const serve = () => {
      let revision = 7
      let order = ["a", "b", "c"]
      const statuses = new Map([
        ["a", "Active"],
        ["b", "Paused"],
        ["c", "Active"],
      ])
      const stale = () =>
        new ApiError(409, "Stale", {
          issueCode: "goalOrderStale",
          current: { revision, goalIds: order },
        })
      client.setQueryData(listKey, {
        orderRevision: revision,
        goals: order.map((id, index) => goal(id, statuses.get(id), index + 1)),
      })
      api.updateGoalsStatus.mockImplementation(
        async (request: {
          goalIds: string[]
          status: string
          expectedOrderRevision: number
        }) => {
          await Promise.resolve()
          if (request.goalIds.some((id) => !statuses.has(id)))
            throw new ApiError(404, "Not found")
          if (request.expectedOrderRevision !== revision) throw stale()
          revision++
          order = order.filter((id) => !request.goalIds.includes(id))
          if (request.status !== "Completed") order.push(...request.goalIds)
          return {
            goals: request.goalIds.map((id) => {
              statuses.set(id, request.status)
              return {
                ...goal(id, request.status),
                globalPriority: order.includes(id)
                  ? order.indexOf(id) + 1
                  : null,
              }
            }),
            orderRevision: revision,
          }
        }
      )
      api.updateGoalOrder
        .mockReset()
        .mockImplementation(async (goalIds: string[], expected: number) => {
          await Promise.resolve()
          if (expected !== revision) throw stale()
          revision++
          order = goalIds
          return { revision, goalIds }
        })
      api.deleteGoal.mockImplementation(async (goalId: string) => {
        await Promise.resolve()
        revision++
        order = order.filter((id) => id !== goalId)
        statuses.delete(goalId)
      })
      vi.mocked(client.invalidateQueries).mockImplementation(async () => {
        await Promise.resolve()
        client.setQueryData(
          listKey,
          (list: { goals: ReturnType<typeof goal>[] }) => ({
            orderRevision: revision,
            goals: list.goals.map((entry) => ({
              ...entry,
              globalPriority: order.includes(entry.goalId)
                ? order.indexOf(entry.goalId) + 1
                : null,
            })),
          })
        )
      })
      return { order: () => order, statuses }
    }

    it("sends overlapping changes one at a time, each with the revision the last one left", async () => {
      const server = serve()
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        Promise.all([
          result.current.markDone([{ goalId: "a", previousStatus: "Active" }]),
          result.current.remove("b", {
            attainment: "NotReached",
            source: "RowMenu",
          }),
          result.current.markDone([{ goalId: "c", previousStatus: "Active" }]),
        ])
      )

      expect(toast.error).not.toHaveBeenCalled()
      expect(server.order()).toEqual([])
      expect(
        api.updateGoalsStatus.mock.calls.map(
          ([request]) =>
            (request as { expectedOrderRevision: number }).expectedOrderRevision
        )
      ).toEqual([7, 9])
    })

    it("says so with an Undo that restores each goal's status and place", async () => {
      const server = serve()
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.markDone([
          { goalId: "a", previousStatus: "Active" },
          { goalId: "b", previousStatus: "Paused" },
        ])
      )

      expect(server.order()).toEqual(["c"])
      const [message, options] = vi.mocked(toast.success).mock
        .calls[0] as unknown as [string, { action: { onClick: () => void } }]
      expect(message).toBe("2 goals marked done.")
      options.action.onClick()
      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenLastCalledWith(
          "2 goals are back on your list."
        )
      )

      expect(server.order()).toEqual(["a", "b", "c"])
      expect([...server.statuses.values()]).toEqual([
        "Active",
        "Paused",
        "Active",
      ])
      expect(listGoal("a")).toMatchObject({
        status: "Active",
        globalPriority: 1,
      })
    })

    it("still undoes the rest when one of the done goals was deleted meanwhile", async () => {
      const server = serve()
      const { result } = renderHook(() => useGoalActions(), { wrapper })
      await act(() =>
        result.current.markDone([
          { goalId: "a", previousStatus: "Active" },
          { goalId: "b", previousStatus: "Active" },
        ])
      )
      await act(() =>
        result.current.remove("a", {
          attainment: "Reached",
          source: "ReachedCard",
        })
      )

      const [, options] = vi.mocked(toast.success).mock.calls[0] as unknown as [
        string,
        { action: { onClick: () => void } },
      ]
      options.action.onClick()

      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenLastCalledWith(
          "Goal is back on your list."
        )
      )
      expect(toast.error).not.toHaveBeenCalled()
      expect(server.order()).toEqual(["b", "c"])
    })

    it("offers no Undo when the request fails", async () => {
      api.updateGoalsStatus.mockRejectedValue(new ApiError(500, "Down"))
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.markDone([{ goalId: "a", previousStatus: "Active" }])
      )

      expect(toast.error).toHaveBeenCalledTimes(1)
      expect(toast.success).not.toHaveBeenCalled()
    })
  })

  describe("delete", () => {
    it("sends what the caller reports about a single goal", async () => {
      const { result } = renderHook(() => useGoalActions(), { wrapper })
      const report = { attainment: "Reached", source: "ReachedCard" } as const

      await act(() => result.current.remove("a", report))

      expect(api.deleteGoal).toHaveBeenCalledExactlyOnceWith("a", report)
      expect(listGoal("a")).toBeUndefined()
    })

    it("drops the rows and refetches the goal lists once; a failure reports once", async () => {
      api.deleteGoal.mockImplementation((id: string) =>
        id === "b" ? Promise.reject(new Error("x")) : Promise.resolve()
      )
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.removeMany(
          [
            { goalId: "a", attainment: "Reached" },
            { goalId: "b", attainment: "NotReached" },
          ],
          "Bulk"
        )
      )

      // Each goal reports its own attainment, not one value for the batch.
      expect(api.deleteGoal.mock.calls).toEqual([
        ["a", { attainment: "Reached", source: "Bulk" }],
        ["b", { attainment: "NotReached", source: "Bulk" }],
      ])
      expect(listGoal("a")).toBeUndefined()
      expect(invalidated).toEqual([["goals", "list"]])
      expect(toast.error).toHaveBeenCalledTimes(1)
      expect(toast.success).not.toHaveBeenCalled()
    })
  })

  describe("membership", () => {
    it("adds the selection in one request from the project's goalIds and patches the goals' projectIds", async () => {
      members.set("p1", ["a"])
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.addToProject([{ goalId: "a" }, { goalId: "b" }], {
          projectId: "p2",
          name: "Two",
          goalIds: [],
        } as never)
      )

      expect(changeProjectMembership).toHaveBeenCalledTimes(1)
      expect(changeProjectMembership.mock.calls[0]![1]).toEqual([])
      expect(listGoal("b")?.projectIds).toEqual(["p1", "p2"])
      expect(invalidated).toEqual([["projects", "list"]])
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        "Added 2 goals to Two."
      )
    })

    it("adds the selection to several projects, one request each, with one toast", async () => {
      const { result } = renderHook(() => useGoalActions(), { wrapper })
      const chaos = { projectId: "p2", name: "Chaos Core", goalIds: [] }
      const lavi = { projectId: "p3", name: "Team Lavi", goalIds: [] }

      await act(() =>
        result.current.addToProjects([{ goalId: "a" }, { goalId: "b" }], [
          chaos,
          lavi,
        ] as never)
      )

      expect(changeProjectMembership.mock.calls.map(([id]) => id)).toEqual([
        "p2",
        "p3",
      ])
      expect(listGoal("a")?.projectIds).toEqual(["p1", "p2", "p3"])
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        "Added 2 goals to Chaos Core and Team Lavi."
      )
    })

    it("counts only the goals that were not already members", async () => {
      members.set("p2", ["a"])
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.addToProjects(
          [{ goalId: "a" }, { goalId: "b" }, { goalId: "c" }],
          [{ projectId: "p2", name: "B", goalIds: ["a"] }] as never
        )
      )

      expect(members.get("p2")).toEqual(["a", "b", "c"])
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        "Added 2 goals to B."
      )
    })

    it("keeps the successful destinations and offers Retry for the failed ones only", async () => {
      const apply = changeProjectMembership.getMockImplementation()!
      changeProjectMembership
        .mockImplementationOnce(apply)
        .mockRejectedValueOnce(new ApiError(500, "Server error"))
      const { result } = renderHook(() => useGoalActions(), { wrapper })
      const chaos = { projectId: "p2", name: "Chaos Core", goalIds: [] }
      const lavi = { projectId: "p3", name: "Team Lavi", goalIds: [] }

      await act(() =>
        result.current.addToProjects([{ goalId: "a" }], [chaos, lavi] as never)
      )

      expect(members.get("p2")).toEqual(["a"])
      expect(toast.success).not.toHaveBeenCalled()
      expect(toast.error).toHaveBeenCalledTimes(1)
      const [message, options] = vi.mocked(toast.error).mock.calls[0]! as [
        string,
        { action: { label: string; onClick: () => void } },
      ]
      expect(message).toBe("Added to Chaos Core. Team Lavi failed.")
      expect(options.action.label).toBe("Retry")

      changeProjectMembership.mockClear()
      await act(async () => {
        options.action.onClick()
        await Promise.resolve()
      })
      await vi.waitFor(() =>
        expect(changeProjectMembership.mock.calls.map(([id]) => id)).toEqual([
          "p3",
        ])
      )
      await vi.waitFor(() =>
        expect(toast.success).toHaveBeenCalledExactlyOnceWith(
          "Added 1 goal to Team Lavi."
        )
      )
    })

    it("moves last-membership rows to the destination before removing", async () => {
      members.set("p1", ["a", "b", "c"])
      members.set("p3", ["x"])
      const { result } = renderHook(() => useGoalActions(), { wrapper })

      await act(() =>
        result.current.removeFromProject(
          [row("a", ["p1"]), row("b", ["p1", "p2"])],
          project,
          destination
        )
      )

      expect(changeProjectMembership.mock.calls.map(([id]) => id)).toEqual([
        "p3",
        "p1",
      ])
      expect(members.get("p3")).toEqual(["x", "a"])
      expect(members.get("p1")).toEqual(["c"])
      expect(listGoal("a")?.projectIds).toEqual(["p3"])
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        "Removed 2 goals from Proj; 1 moved to Dest."
      )
    })

    it("says the goals were moved when only the removal fails", async () => {
      members.set("p1", ["a"])
      const apply = changeProjectMembership.getMockImplementation()!
      changeProjectMembership
        .mockImplementationOnce(apply)
        .mockRejectedValueOnce(new Error("network"))
      const { result } = renderHook(() => useGoalActions(), { wrapper })
      let ok = true
      await act(async () => {
        ok = await result.current.removeFromProject(
          [row("a", ["p1"])],
          project,
          destination
        )
      })
      expect(ok).toBe(false)
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        "Added 1 goal to Dest, but couldn't remove it from Proj: Something went wrong. Please try again."
      )
    })
  })
})
