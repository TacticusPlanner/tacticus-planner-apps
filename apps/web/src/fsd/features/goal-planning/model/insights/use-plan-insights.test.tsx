import { beforeEach, describe, expect, it, vi } from "vitest"
import { GameCatalogContext } from "@/shared/game-catalog-status"
import { act, renderHook, waitFor } from "@/test/render"

// What `useGoalCatalog` reports, switched per test: upgrades and the eligible battle list load on
// their own and start out as empty maps.
const catalog = vi.hoisted(() => ({
  upgradesReady: false,
  battlesReady: false,
  battlesById: new Map<string, unknown>(),
  catalogReadError: false,
}))
const retryCatalogReads = vi.hoisted(() => vi.fn())
/** Reads a test replaces. */
const reads = vi.hoisted(() => ({
  shops: undefined as unknown,
  onslaughtRewards: undefined as unknown,
  xpPerDay: undefined as unknown,
  projects: undefined as unknown,
}))
const compute = vi.hoisted(() => vi.fn())
// Every other read returns the same objects on each render, as the real memoised hooks do.
const stable = vi.hoisted(() => ({
  hreSources: new Map(),
  plan: {
    entries: [
      {
        goal: {
          goalId: "g1",
          entityId: "unit1",
          globalPriority: 1,
          revision: 1,
        },
      },
    ],
    loading: false,
    isError: false,
    retry: () => {},
  },
  settings: { settings: { xpBookRarity: "Common", dailyEnergy: 288 } },
  levelRules: { status: "ready", data: {}, retry: () => {} },
  projects: { projects: [], loading: false, failed: false, retry: () => {} },
  xpPerDay: { status: "ready", data: null, retry: () => {} },
  display: { name: () => "", fullLabel: () => "" },
  dataset: { status: "ready", data: [{}], retry: () => {} } as unknown,
  globalValues: { status: "ready", data: 1 },
  chunk: { status: "ready", data: undefined },
  maps: {
    upgradesById: new Map(),
    allBattlesById: new Map(),
    reachedBattlesById: new Map(),
    campaignProgressByKey: new Map(),
    campaignDefinitions: [],
    charactersById: new Map(),
    mowsById: new Map(),
    ascensionCostsById: new Map(),
    unlockShardCostsById: new Map(),
    releaseTypeByGroupId: new Map(),
    getCharacter: () => undefined,
    locationRules: null,
    raidSettings: {
      combineGoals: false,
      fewerRaids: false,
      raidableOnly: false,
    },
  },
  gate: {},
}))

vi.mock("@azure/msal-react", () => ({ useIsAuthenticated: () => true }))
vi.mock("@/entities/goal", () => ({ useGlobalGoalPlan: () => stable.plan }))
vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  useProjects: () => reads.projects ?? stable.projects,
}))
vi.mock("@/entities/player-data-override", () => ({
  onslaughtProgressQueries: {
    current: () => ({
      queryKey: ["onslaught-progress"],
      queryFn: () => Promise.resolve({ progress: [] }),
    }),
  },
}))
vi.mock("@/entities/planning-setting", async () => ({
  ...(await import("@/test/fixtures/plan-raid-settings")).planRaidSettingsMock,
  usePlanningSettings: () => stable.settings,
  useXpPerDay: () => reads.xpPerDay ?? stable.xpPerDay,
}))
vi.mock("@/entities/goal-farming", () => ({
  hreShardReasons: () => new Map(),
  toOnslaughtRunsPerDay: () => 1,
  useLevelRulesRead: () => stable.levelRules,
}))
vi.mock("@/entities/hre-mission", () => ({
  useHreShardSources: () => stable.hreSources,
}))
vi.mock("@/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib")>()),
  useCampaignDisplay: () => stable.display,
}))
vi.mock("@/shared/local-data", () => ({
  useCatalogDataset: (name: string) =>
    name === "shops"
      ? (reads.shops ?? stable.dataset)
      : name === "onslaught-rewards"
        ? (reads.onslaughtRewards ?? stable.dataset)
        : stable.globalValues,
  usePlayerChunk: () => stable.chunk,
}))
vi.mock("@workspace/player-data/queries", () => ({
  getInventoryShard: () => Promise.resolve(undefined),
  getPlayerCharacter: () => Promise.resolve(undefined),
  getPlayerMow: () => Promise.resolve(undefined),
}))
vi.mock("../shared/use-goal-catalog", () => ({
  useGoalCatalog: () => ({
    ...stable.maps,
    battlesById: catalog.battlesById,
    upgradesReady: catalog.upgradesReady,
    battlesReady: catalog.battlesReady,
    catalogReadError: catalog.catalogReadError,
    retryCatalogReads,
  }),
}))
vi.mock("../unlock-paths/use-campaign-gate-context", () => ({
  useCampaignGateContext: () => stable.gate,
}))
vi.mock("./plan-insights-calc", () => ({ computePlanInsights: compute }))

import { EMPTY_PLAN_INSIGHTS_RESULT } from "./use-plan-insights.domain"
import type { GoalDetail } from "@/entities/goal"
import { usePlanInsights } from "./use-plan-insights"

describe("usePlanInsights", () => {
  beforeEach(() => {
    catalog.upgradesReady = false
    catalog.battlesReady = false
    catalog.battlesById = new Map()
    catalog.catalogReadError = false
    reads.shops = undefined
    reads.onslaughtRewards = undefined
    reads.xpPerDay = undefined
    reads.projects = undefined
    retryCatalogReads.mockReset()
    compute.mockReset()
    compute.mockImplementation(() => ({
      ...EMPTY_PLAN_INSIGHTS_RESULT,
      energyTotal: catalog.battlesById.size,
    }))
  })

  it("waits for upgrades and the eligible battles before computing", async () => {
    const { result, rerender } = renderHook(() => usePlanInsights())
    // Let the Onslaught progress read settle: still nothing computed, because upgrades and battles
    // read as "nothing drops anywhere" until they load.
    await waitFor(() => expect(result.current.loading).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(compute).not.toHaveBeenCalled()

    catalog.upgradesReady = true
    rerender()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(compute).not.toHaveBeenCalled()

    catalog.battlesReady = true
    rerender()
    await waitFor(() => expect(compute).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.loading).toBe(false))
  })

  it("waits for the XP income instead of dating goals as if there were none", async () => {
    catalog.upgradesReady = true
    catalog.battlesReady = true
    reads.xpPerDay = { status: "loading", retry: () => {} }
    const { result, rerender } = renderHook(() => usePlanInsights())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(result.current.loading).toBe(true)
    expect(compute).not.toHaveBeenCalled()

    reads.xpPerDay = { status: "ready", data: 5000, retry: () => {} }
    rerender()
    await waitFor(() => expect(compute).toHaveBeenCalledTimes(1))
    expect(compute.mock.lastCall?.[0]).toMatchObject({ xpPerDay: 5000 })
  })

  it("recomputes when the eligible battles change", async () => {
    catalog.upgradesReady = true
    catalog.battlesReady = true
    const { result, rerender } = renderHook(() => usePlanInsights())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.result.energyTotal).toBe(0)

    // An event-progress or battle-override load opens a node without touching campaign progress.
    catalog.battlesById = new Map([["node1", {}]])
    rerender()
    await waitFor(() => expect(result.current.result.energyTotal).toBe(1))
  })
  it("runs another plan than the account's, again when its goals change, and none for an empty scope", async () => {
    catalog.upgradesReady = true
    catalog.battlesReady = true
    const entries = [
      {
        goal: {
          ...stable.plan.entries[0]?.goal,
          goalId: "preview:calgar:0",
        } as GoalDetail,
      },
    ]
    const { result, rerender } = renderHook(
      ({ key, scope }: { key: string; scope: string[] | null }) =>
        usePlanInsights(scope, { entries, key }),
      { initialProps: { key: "first", scope: [] as string[] | null } }
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(compute).not.toHaveBeenCalled()

    rerender({ key: "first", scope: null })
    await waitFor(() => expect(compute).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(JSON.stringify(compute.mock.lastCall)).toContain("preview:calgar:0")

    rerender({ key: "after", scope: null })
    await waitFor(() => expect(compute).toHaveBeenCalledTimes(2))
  })

  it("reports a failed catalog read instead of loading forever, and retries it", async () => {
    catalog.upgradesReady = true
    catalog.catalogReadError = true
    const { result } = renderHook(() => usePlanInsights())
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.loading).toBe(false)
    expect(compute).not.toHaveBeenCalled()

    result.current.retry()
    expect(retryCatalogReads).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["shops", { status: "error" }],
    ["xpPerDay", { status: "error" }],
    // Without them the plan would ignore their raid orders.
    ["projects", { projects: [], loading: false, failed: true }],
    // Synced, yet nothing in it: it never fills up on its own.
    ["onslaughtRewards", { status: "ready", data: [] }],
  ] as const)(
    "reports %s that failed or came empty instead of loading forever, and reads it again",
    async (name, read) => {
      const retry = vi.fn()
      reads[name] = { ...read, retry }
      catalog.upgradesReady = true
      catalog.battlesReady = true
      const { result } = renderHook(() => usePlanInsights())
      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(result.current.loading).toBe(false)

      result.current.retry()
      expect(retry).toHaveBeenCalledTimes(1)
    }
  )

  it("waits for an empty dataset while the catalog still syncs", async () => {
    reads.onslaughtRewards = { status: "ready", data: [], retry: () => {} }
    catalog.upgradesReady = true
    catalog.battlesReady = true
    const { result } = renderHook(() => usePlanInsights(), {
      wrapper: ({ children }) => (
        <GameCatalogContext
          value={{
            status: "syncing",
            progress: null,
            gameVersion: null,
            firstTime: true,
            error: null,
            retry: () => {},
          }}
        >
          {children}
        </GameCatalogContext>
      ),
    })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(result.current.isError).toBe(false)
    expect(result.current.loading).toBe(true)
  })

  it("reports a plan run that throws instead of loading forever, and runs it again on retry", async () => {
    catalog.upgradesReady = true
    catalog.battlesReady = true
    compute.mockImplementationOnce(() => {
      throw new Error("local read failed")
    })
    const { result } = renderHook(() => usePlanInsights())
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.loading).toBe(false)

    act(() => result.current.retry())
    await waitFor(() => expect(result.current.isError).toBe(false))
    expect(result.current.loading).toBe(false)
    expect(compute).toHaveBeenCalledTimes(2)
  })
})
