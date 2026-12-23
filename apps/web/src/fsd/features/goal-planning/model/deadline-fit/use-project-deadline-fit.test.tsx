import { describe, expect, it, vi } from "vitest"
import { renderHook } from "@/test/render"

import type { ProjectSummary } from "@/entities/project"

vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  useProjectDeadlines: () => new Map(),
}))
vi.mock("../insights/use-plan-insights", () => ({
  usePlanInsights: () => ({ loading: false, isError: true, result: {} }),
}))
vi.mock("../goals-data/use-goals", () => ({
  useGoals: () => ({
    fetchState: {
      status: "success",
      goals: [
        { goalId: "reached", status: "Active" },
        { goalId: "done", status: "Completed" },
        { goalId: "open", status: "Active" },
      ],
    },
  }),
}))
// "done" is an Upgrade goal whose materials the player has spent since marking it done.
vi.mock("../attainment/use-goal-attainment", () => ({
  useGoalAttainmentState: () => ({
    pending: false,
    byGoalId: new Map([
      ["reached", { reached: true }],
      ["done", { reached: false }],
      ["open", { reached: false }],
    ]),
  }),
}))
vi.mock("../attainment/use-goals-overview-metrics", () => ({
  useGoalsOverviewMetrics: () =>
    new Map([
      ["done", { blockers: { isBlocked: true } }],
      ["open", { blockers: { isBlocked: true } }],
    ]),
}))

import { useProjectCardOutlooks } from "./use-project-deadline-fit"

describe("useProjectCardOutlooks", () => {
  it("keeps counting a goal marked done as reached, and never as blocked", () => {
    const project = {
      projectId: "p1",
      status: "Active",
      goalIds: ["reached", "done", "open"],
    } as unknown as ProjectSummary

    const { result } = renderHook(() => useProjectCardOutlooks([project]))

    expect(result.current.progress.get("p1")).toMatchObject({
      reached: 2,
      blocked: 1,
    })
  })
})
