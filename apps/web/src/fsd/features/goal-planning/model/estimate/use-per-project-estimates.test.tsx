import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderHook, waitFor } from "@/test/render"

const estimate = vi.hoisted(() => vi.fn())
const reads = vi.hoisted(() => ({
  projects: { projects: [] as unknown[], loading: false, failed: false },
  plan: { active: [], loading: false, isError: false },
  // Every read returns the same objects on each render, as the real memoised hooks do.
  dataset: { status: "ready", data: [{}], retry: () => {} },
  runs: { status: "ready", data: 1, retry: () => {} },
  chunk: { status: "ready", data: undefined, retry: () => {} },
  catalog: {
    upgradesById: new Map(),
    battlesById: new Map(),
    charactersById: new Map(),
    mowsById: new Map(),
    ascensionCostsById: new Map(),
    unlockShardCostsById: new Map(),
    releaseTypeByGroupId: new Map(),
    getCharacter: () => undefined,
    upgradesReady: true,
    battlesReady: true,
    catalogReadError: false,
    raidSettings: {
      combineGoals: false,
      fewerRaids: false,
      raidableOnly: false,
    },
  },
}))

vi.mock("@azure/msal-react", () => ({ useIsAuthenticated: () => true }))
vi.mock("@/entities/goal", () => ({ useGlobalGoalPlan: () => reads.plan }))
vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  useProjects: () => reads.projects,
}))
vi.mock("@/entities/player-data-override", () => ({
  onslaughtProgressQueries: {
    current: () => ({
      queryKey: ["onslaught-progress"],
      queryFn: () => Promise.resolve({ progress: [] }),
    }),
  },
}))
vi.mock(
  "@/entities/planning-setting",
  async () =>
    (await import("@/test/fixtures/plan-raid-settings")).planRaidSettingsMock
)
vi.mock("@/entities/goal-farming", () => ({
  toOnslaughtRunsPerDay: () => 1,
  useLevelRules: () => undefined,
}))
vi.mock("@/shared/local-data", () => ({
  useCatalogDataset: (name: string) =>
    name === "global-values" ? reads.runs : reads.dataset,
  usePlayerChunk: () => reads.chunk,
}))
vi.mock("@workspace/player-data/queries", () => ({
  getInventoryShard: () => Promise.resolve(undefined),
  getPlayerCharacter: () => Promise.resolve(undefined),
  getPlayerMow: () => Promise.resolve(undefined),
}))
vi.mock("../shared/use-goal-catalog", () => ({
  useGoalCatalog: () => reads.catalog,
}))
vi.mock("./per-project-estimate", () => ({
  estimateNewGoalsForProject: estimate,
}))

import type { GoalDetail } from "@/entities/goal"
import { usePerProjectEstimates } from "./use-per-project-estimates"

const NEW_GOALS = [
  { goalId: "preview-0", entityId: "unit1", goalType: "Rank", config: {} },
] as unknown as GoalDetail[]
const NO_INVENTORY: never[] = []

const render = (selected: string[]) =>
  renderHook(
    ({ selectedProjectIds }: { selectedProjectIds: string[] }) =>
      usePerProjectEstimates({
        selectedProjectIds,
        newDetails: NEW_GOALS,
        dailyEnergy: 288,
        inventoryUpgrades: NO_INVENTORY,
        enabled: true,
      }),
    { initialProps: { selectedProjectIds: selected } }
  )

describe("usePerProjectEstimates", () => {
  beforeEach(() => {
    reads.projects = {
      projects: [
        { projectId: "plain", status: "Active", raidOrder: "Account" },
        { projectId: "combined", status: "Active", raidOrder: "Combined" },
      ],
      loading: false,
      failed: false,
    }
    estimate.mockReset()
    estimate.mockReturnValue({ days: 3, date: "2026-12-26" })
  })

  it("estimates again with the raid order of the projects picked next", async () => {
    const { result, rerender } = render(["plain"])
    await waitFor(() =>
      expect(result.current.get("plain")?.status).toBe("outcome")
    )
    expect(estimate.mock.lastCall?.[0].poolByGoalId).toEqual(new Map())

    rerender({ selectedProjectIds: ["combined"] })
    await waitFor(() =>
      expect(result.current.get("combined")?.status).toBe("outcome")
    )
    expect(estimate.mock.lastCall?.[0].poolByGoalId).toEqual(
      new Map([["preview-0", "combined"]])
    )
  })

  it("has no estimate while the projects' raid orders are unknown", async () => {
    reads.projects = { projects: [], loading: false, failed: true }
    const { result } = render(["combined"])
    expect(result.current.get("combined")).toEqual({ status: "unavailable" })
    expect(estimate).not.toHaveBeenCalled()
  })
})
