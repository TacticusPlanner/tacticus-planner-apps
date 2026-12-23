// @vitest-environment jsdom
import { createElement } from "react"
import type { ReactNode } from "react"
import { act, renderHook } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ApiError } from "@/shared/api"

import type { PlanDestination, PlanWrites } from "./plan-create"
import { usePlanCreate } from "./use-plan-create"

const api = vi.hoisted(() => ({
  createCombinedGoals: vi.fn(),
  createProject: vi.fn(),
  changeProjectMembership: vi.fn(),
  enqueue: vi.fn(),
  listGoals: vi.fn(),
  updateGoalOrder: vi.fn(),
}))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))
vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  createCombinedGoals: api.createCombinedGoals,
  updateGoalOrder: api.updateGoalOrder,
  goalQueries: {
    lists: () => ["goals", "list"],
    list: () => ({ queryKey: ["goals", "list"], queryFn: api.listGoals }),
  },
}))
vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  createProject: api.createProject,
  changeProjectMembership: api.changeProjectMembership,
}))
vi.mock("@/entities/legendary-event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/legendary-event")>()),
  usePlanWriteQueue: () => ({ enqueue: api.enqueue }),
}))

const WRITES: PlanWrites = {
  goals: [
    {
      unitId: "calgar",
      from: undefined,
      steps: [],
      request: { unitId: "calgar", from: undefined, rankEnd: "Gold1" },
      alreadyPlanned: false,
      plannedGoalIds: [],
      plannedStepGoalIds: [],
    },
  ],
  existingGoals: [{ unitId: "dante", goalIds: ["goal-dante"] }],
  lanes: [{ laneId: "alpha", remove: ["melee"], update: [], create: [] }],
  runs: [],
}

function setup() {
  const client = new QueryClient()
  const { result } = renderHook(() => usePlanCreate("uthar"), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  })
  const run = async (
    destination: PlanDestination | null,
    {
      writes = WRITES,
      onlyFailed = false,
      farmFirst = null,
    }: {
      writes?: PlanWrites
      onlyFailed?: boolean
      farmFirst?: { unitId: string; goalIds: string[] }[] | null
    } = {}
  ) => {
    let outcome: Awaited<ReturnType<typeof result.current.run>> | undefined
    await act(async () => {
      outcome = await result.current.run({
        writes,
        destination,
        targetEventId: "uthar",
        projectTarget: { run: 3, points: 1000 },
        runs: [3],
        teamName: (team) => team.name,
        farmFirst,
        onlyFailed,
      })
    })
    return outcome!
  }
  return { result, run }
}

describe("usePlanCreate", () => {
  beforeEach(() => {
    for (const mock of Object.values(api)) mock.mockReset()
    api.createProject.mockResolvedValue({ projectId: "project-1" })
    api.createCombinedGoals.mockResolvedValue({
      goals: [{ goalId: "new-calgar" }],
    })
    api.updateGoalOrder.mockResolvedValue({})
    api.listGoals.mockResolvedValue({
      orderRevision: 7,
      goals: ["other", "goal-dante", "new-calgar"].map((goalId, index) => ({
        goalId,
        globalPriority: index + 1,
        status: "Active",
      })),
    })
    api.changeProjectMembership.mockResolvedValue({})
    api.enqueue.mockResolvedValue("saved")
  })

  it("adds the goals that already exist to the new project", async () => {
    const { run } = setup()
    const outcome = await run({ kind: "new", name: "Uthar" })
    expect(outcome).toEqual({ ok: true, projectId: "project-1", failures: [] })
    const [projectId, current, change] = api.changeProjectMembership.mock
      .calls[0] as [string, string[], (ids: string[]) => string[]]
    expect(projectId).toBe("project-1")
    expect(current).toEqual([])
    expect(change(["kept"])).toEqual(["kept", "goal-dante"])
  })

  it("leaves out a goal deleted since the wizard opened", async () => {
    const { run } = setup()
    const outcome = await run(
      { kind: "existing", projectId: "uthar-3", goalIds: ["kept"] },
      {
        writes: {
          ...WRITES,
          existingGoals: [{ unitId: "dante", goalIds: ["gone", "goal-dante"] }],
        },
      }
    )
    expect(outcome.ok).toBe(true)
    const [, , change] = api.changeProjectMembership.mock.calls[0] as [
      string,
      string[],
      (ids: string[]) => string[],
    ]
    expect(change(["kept"])).toEqual(["kept", "goal-dante"])
  })

  it("makes no project when there are no goals to file", async () => {
    const { run } = setup()
    const outcome = await run(null, {
      writes: { ...WRITES, goals: [], existingGoals: [] },
    })
    expect(outcome.ok).toBe(true)
    expect(api.createProject).not.toHaveBeenCalled()
    expect(api.enqueue).toHaveBeenCalledOnce()
  })

  it("creates no goal without its project, and says so apart from the project's own reason", async () => {
    api.createProject.mockRejectedValue(new ApiError(503, "Down"))
    const { run } = setup()
    const outcome = await run({ kind: "new", name: "Uthar" })
    expect(api.createCombinedGoals).not.toHaveBeenCalled()
    expect(outcome.failures).toEqual([
      { part: "project", reason: "server" },
      { part: "existingGoals", reason: "noProject" },
      { part: "goals", reason: "noProject" },
    ])
  })

  it("reports why a team write failed, and Retry sends only what failed", async () => {
    api.enqueue.mockResolvedValueOnce("conflict")
    const { result, run } = setup()
    const destination = { kind: "new", name: "Uthar" } as const
    expect((await run(destination)).failures).toEqual([
      { part: "teams", reason: "planChanged" },
    ])
    expect(
      result.current.items.find((item) => item.kind === "teams")
    ).toMatchObject({
      status: "failed",
      error: "legendaryEvents:planWizard.review.failures.planChanged",
    })
    const retried = await run(destination, { onlyFailed: true })
    expect(retried).toEqual({ ok: true, projectId: "project-1", failures: [] })
    expect(api.createProject).toHaveBeenCalledOnce()
    expect(api.createCombinedGoals).toHaveBeenCalledOnce()
    expect(api.enqueue).toHaveBeenCalledTimes(2)
  })

  const FIRST = [
    { unitId: "calgar", goalIds: [] },
    { unitId: "dante", goalIds: ["goal-dante"] },
  ]

  it("moves the plan's goals to the top in the plan's order when they are farmed first", async () => {
    const { run } = setup()
    const outcome = await run(
      { kind: "new", name: "Uthar" },
      { farmFirst: FIRST }
    )
    expect(outcome.ok).toBe(true)
    expect(api.updateGoalOrder).toHaveBeenCalledExactlyOnceWith(
      ["new-calgar", "goal-dante", "other"],
      7
    )
  })

  it("leaves the order alone when the goals come after the others", async () => {
    const { run } = setup()
    await run({ kind: "new", name: "Uthar" })
    expect(api.updateGoalOrder).not.toHaveBeenCalled()
  })

  it("reads the order again once when it changed meanwhile, and sets it again on every retry", async () => {
    api.updateGoalOrder.mockRejectedValueOnce(
      new ApiError(409, "Changed", {
        issueCode: "goalOrderStale",
        current: { revision: 8, goalIds: [] },
      })
    )
    api.enqueue.mockResolvedValueOnce("conflict")
    const { result, run } = setup()
    const destination = { kind: "new", name: "Uthar" } as const
    const outcome = await run(destination, { farmFirst: FIRST })
    expect(outcome.failures).toEqual([{ part: "teams", reason: "planChanged" }])
    // Once for the goals that already exist, twice for the order.
    expect(api.listGoals).toHaveBeenCalledTimes(3)
    expect(api.updateGoalOrder).toHaveBeenCalledTimes(2)
    await run(destination, { farmFirst: FIRST, onlyFailed: true })
    expect(api.updateGoalOrder).toHaveBeenCalledTimes(3)
    expect(api.updateGoalOrder.mock.lastCall?.[0]).toEqual([
      "new-calgar",
      "goal-dante",
      "other",
    ])
    expect(result.current.items.every((item) => item.status === "done")).toBe(
      true
    )
  })
})
