import { beforeEach, describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { render, screen } from "@/test/render"
import {
  globalValuesFixture,
  progressionRulesFixture,
} from "@workspace/game-catalog/testing"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

vi.mock("@/entities/planning-setting", async () => ({
  ...(await import("@/test/fixtures/plan-raid-settings")).planRaidSettingsMock,
  normalizeXpBookRarity: () => "Legendary",
  usePlanningSettings: () => ({
    settings: { dailyEnergy: 288, revision: 1 },
    save: vi.fn(),
  }),
}))

vi.mock("@/entities/player-data-override", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/player-data-override")>()),
  buildEffectiveCampaignEventProgress: () => new Map(),
  campaignEventTrackKey: (groupId: string, type: string) =>
    `${groupId}:${type}`,
  onslaughtProgressQueries: {
    current: () => ({
      queryKey: ["player-data-overrides", "onslaught"],
      queryFn: () =>
        Promise.resolve({
          imperial: { sector: "Stone", tier: 1, isSet: true },
          xenos: { sector: "Stone", tier: 1, isSet: true },
          chaos: { sector: "Stone", tier: 1, isSet: true },
          revision: 1,
        }),
    }),
  },
  getOnslaughtProgress: () =>
    Promise.resolve({
      imperial: { sector: "Stone", tier: 1, isSet: true },
      xenos: { sector: "Stone", tier: 1, isSet: true },
      chaos: { sector: "Stone", tier: 1, isSet: true },
      revision: 1,
    }),
  progressForAlliance: (
    progress: Record<string, { isSet?: boolean } | undefined>,
    alliance: string
  ) => {
    const value = progress[alliance.toLowerCase()]
    return value?.isSet ? value : undefined
  },
  onslaughtReward: () => ({ min: 2, max: 3, mythic: false }),
}))
vi.mock("@/entities/player-data-override/api/battle-progress.queries", () => ({
  battleProgressQueries: {
    current: () => ({
      queryKey: ["player-data-overrides", "battle-progress"],
      queryFn: () => Promise.resolve({ battles: [], revision: 1 }),
    }),
  },
}))
vi.mock(
  "@/entities/player-data-override/api/campaign-event-progress.queries",
  () => ({
    campaignEventProgressQueries: {
      current: () => ({
        queryKey: ["player-data-overrides", "campaign-events"],
        queryFn: () => Promise.resolve({ progress: [], revision: 1 }),
      }),
    },
  })
)

const characters = [
  {
    id: "hero1",
    name: "Hero One",
    faction: "Ultramarines",
    initialRarity: "Common",
    shardLocations: [],
    rankUpUpgrades: [{ rank: "Stone1", upgradeIds: ["h1"] }],
  },
]

const upgrades = [
  {
    id: "h1",
    label: "Health Node",
    rarity: "Common",
    stat: "health",
    craftable: false,
    recipe: null,
    farmLocations: [
      {
        battleId: "B1",
        type: "Normal",
        challenge: false,
        guaranteed: true,
        chanceId: null,
        numerator: null,
        denominator: null,
        effectiveRate: null,
      },
    ],
  },
]

const battles = [
  {
    id: "B1",
    campaignGroupId: "campaign1",
    type: "Normal",
    challenge: false,
    nodeNumber: 1,
    energyCost: 10,
  },
]

const listProjects = vi.fn()
const listProjectGoals = vi.fn()
let projectList: Array<{
  projectId: string
  name: string
  description: null
  color: null
  status: "Active"
  isDefault: boolean
  revision: number
  createdAt: string
  updatedAt: string
}> = []

vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  useProjects: () => ({
    projects: projectList,
    defaultProjectId: projectList.find((project) => project.isDefault)
      ?.projectId,
    fetchState: { status: "success", projects: projectList },
    loading: false,
    retry: vi.fn(),
  }),
  listProjects: (...args: unknown[]) => listProjects(...args),
  listProjectGoals: (...args: unknown[]) => listProjectGoals(...args),
  projectQueries: {
    list: () => ({
      queryKey: ["projects", "list"],
      queryFn: () => listProjects(),
    }),
    goals: (projectId: string) => ({
      queryKey: ["projects", projectId, "goals"],
      queryFn: () => listProjectGoals(projectId),
    }),
  },
}))

const getGoal = vi.fn()

// The global plan (every Active goal in global order) the insights run over.
let planGoals: Array<Record<string, unknown>> = []
let planIsError = false
const retryPlan = vi.fn()

vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  getGoal: (...args: unknown[]) => getGoal(...args),
  useGlobalGoalPlan: () => ({
    inFlight: planGoals,
    active: planGoals,
    entries: planGoals.map((goal) => ({ goal })),
    goals: planGoals,
    orderRevision: 1,
    loading: false,
    isError: planIsError,
    retry: retryPlan,
  }),
  goalQueries: {
    detail: (goalId: string) => ({
      queryKey: ["goals", "detail", goalId],
      queryFn: () => getGoal(goalId),
    }),
  },
}))

import { InsightsPage } from "./insights-page"

vi.mock("@/shared/tour", () => ({ useTourPageSteps: () => {} }))

const rankGoal = {
  goalId: "goal-1",
  entityType: "Character",
  entityId: "hero1",
  goalType: "Rank",
  status: "Active",
  notes: null,
  aggregateId: null,
  milestonesTotal: 0,
  milestonesCompleted: 0,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}

const rankGoalDetail = {
  ...rankGoal,
  config: {
    rank: {
      start: 0,
      startPointFive: false,
      startAppliedUpgrades: 0,
      end: 1,
      endPointFive: false,
      endAppliedUpgrades: 0,
    },
    progression: null,
    ability: null,
    farmingStrategy: "TotalUpgrades",
    acquisitionSources: null,
    farmingLocationIds: null,
  },
  milestones: [],
  snapshot: null,
  dependsOn: [],
}

describe("InsightsPage", () => {
  beforeEach(async () => {
    await seedGameCatalog({
      "global-values": [globalValuesFixture],
      "progression-rules": [progressionRulesFixture],
      characters,
      upgrades,
      "campaign-battles": battles,
      // One row: an empty rewards dataset now reads as "catalog still loading" (daily-raids-today spec).
      "onslaught-rewards": [
        {
          id: "Stone-1",
          sector: "Stone",
          tier: 1,
          regular: new Array(5).fill({ min: 1, max: 1 }),
          mythic: { min: 1, max: 1 },
        },
      ],
    })
    await seedPlayerData({
      "campaign-events-progress": [],
      "campaign-progress": [],
    })
    projectList = []
    planGoals = []
    planIsError = false
    retryPlan.mockReset()
    listProjects.mockReset()
    listProjectGoals.mockReset()
    getGoal.mockReset()
  })

  it("shows the no-Active-goals empty state when the plan has nothing to report", async () => {
    listProjects.mockResolvedValue({ projects: [] })
    listProjectGoals.mockResolvedValue({ goals: [] })

    render(
      <TooltipProvider>
        <InsightsPage />
      </TooltipProvider>,
      { auth: { authenticated: true }, route: "/plan/insights" }
    )

    expect(await screen.findByTestId("insights-page-empty")).toBeInTheDocument()
  })

  it("shows a load error with retry, not the no-Active-goals state, when the goal list fails", async () => {
    listProjects.mockResolvedValue({ projects: [] })
    listProjectGoals.mockResolvedValue({ goals: [] })
    planIsError = true

    render(
      <TooltipProvider>
        <InsightsPage />
      </TooltipProvider>,
      { auth: { authenticated: true }, route: "/plan/insights" }
    )

    expect(await screen.findByTestId("insights-page-error")).toBeInTheDocument()
    expect(screen.queryByTestId("insights-page-empty")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(retryPlan).toHaveBeenCalledOnce()
  })

  it("defaults to every Active goal in the plan, with no project selected, and aggregates its Rank goal", async () => {
    projectList = [
      {
        projectId: "proj-1",
        name: "My Plan",
        description: null,
        color: null,
        status: "Active",
        isDefault: true,
        revision: 0,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ]
    listProjects.mockResolvedValue({ projects: projectList })
    // The goals list carries every goal in full; Insights reads no goal detail.
    planGoals = [
      { ...rankGoalDetail, globalPriority: 1, projectIds: [], revision: 1 },
    ]

    render(
      <TooltipProvider>
        <InsightsPage />
      </TooltipProvider>,
      { auth: { authenticated: true }, route: "/plan/insights" }
    )

    expect(await screen.findByTestId("insights-outlook")).toBeInTheDocument()
    expect((await screen.findAllByText("1")).length).toBeGreaterThan(0)
    expect(getGoal).not.toHaveBeenCalled()

    // The farming cards rank reached nodes until "All" is picked.
    expect(screen.getByTestId("insights-locations-reached")).toHaveAttribute(
      "data-state",
      "on"
    )
    await userEvent.click(screen.getByTestId("insights-locations-all"))
    expect(screen.getByTestId("insights-locations-all")).toHaveAttribute(
      "data-state",
      "on"
    )
    expect(screen.getByTestId("insights-outlook")).toBeInTheDocument()
  })

  it("preselects the project picked on another page, and all goals when it was deleted", async () => {
    projectList = [
      {
        projectId: "proj-1",
        name: "My Plan",
        description: null,
        color: null,
        status: "Active",
        isDefault: true,
        revision: 0,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ]
    listProjects.mockResolvedValue({ projects: projectList })
    planGoals = []
    window.localStorage.setItem("tp.user.project.selected", "proj-1")

    const first = render(
      <TooltipProvider>
        <InsightsPage />
      </TooltipProvider>,
      { auth: { authenticated: true }, route: "/plan/insights" }
    )
    expect(screen.getByTestId("insights-project-select")).toHaveTextContent(
      "My Plan"
    )
    first.unmount()

    window.localStorage.setItem("tp.user.project.selected", "deleted")
    render(
      <TooltipProvider>
        <InsightsPage />
      </TooltipProvider>,
      { auth: { authenticated: true }, route: "/plan/insights" }
    )
    expect(screen.getByTestId("insights-project-select")).toHaveTextContent(
      "All projects"
    )
  })

  it("opens on the project a card's Project summary link names, and remembers it", async () => {
    projectList = [
      {
        projectId: "proj-1",
        name: "My Plan",
        description: null,
        color: null,
        status: "Active",
        isDefault: true,
        revision: 0,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        projectId: "proj-2",
        name: "Event push",
        description: null,
        color: null,
        status: "Active",
        isDefault: false,
        revision: 0,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ]
    listProjects.mockResolvedValue({ projects: projectList })
    planGoals = []
    window.localStorage.setItem("tp.user.project.selected", "proj-1")

    render(
      <TooltipProvider>
        <InsightsPage />
      </TooltipProvider>,
      {
        auth: { authenticated: true },
        route: "/plan/insights",
        initialEntries: ["/plan/insights?project=proj-2"],
      }
    )

    expect(screen.getByTestId("insights-project-select")).toHaveTextContent(
      "Event push"
    )
    // The link's project becomes the shared selection, so Dailies and Schedule follow it too.
    await vi.waitFor(() =>
      expect(window.localStorage.getItem("tp.user.project.selected")).toBe(
        "proj-2"
      )
    )
    expect(screen.getByTestId("insights-project-select")).toHaveTextContent(
      "Event push"
    )
  })
})
