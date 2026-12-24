import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "@workspace/ui/lib/toast"
import { act, fireEvent, render, screen, within } from "@/test/render"
import userEvent from "@testing-library/user-event"

import { setTestAuth } from "@/test/auth"
import { progressionRulesFixture } from "@workspace/game-catalog/testing"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"

vi.mock("@/shared/tour", () => ({
  useTourPageSteps: () => undefined,
  PageTourButton: () => <button type="button">Tour this page</button>,
}))

// The dialog has its own tests; here only which goal the page hands it and how it closes matter.
vi.mock("@/features/goal-planning/ui/goal-edit/goal-edit-dialog", () => ({
  GoalEditDialog: ({
    goalId,
    onOpenChange,
    headerAction,
  }: {
    goalId: string | null
    onOpenChange: (open: boolean) => void
    headerAction?: ReactNode
  }) =>
    goalId ? (
      <div data-testid="goal-edit-dialog">
        {goalId}
        {headerAction}
        <button
          data-testid="goal-edit-close"
          onClick={() => onOpenChange(false)}
        >
          Close
        </button>
      </div>
    ) : null,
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

vi.mock("@/entities/planning-setting", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/entities/planning-setting")>()
  return {
    ...actual,
    xpBookRarityOptions: [
      "Common",
      "Uncommon",
      "Rare",
      "Epic",
      "Legendary",
      "Mythic",
    ],
    usePlanningSettings: () => ({
      settings: { dailyEnergy: 288, xpBookRarity: "Legendary", revision: 1 },
      save: vi.fn(),
    }),
  }
})

vi.mock("@workspace/ui/lib/toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

// Catalog record for the one unit every goal here targets.
const catalogCharacters = [
  {
    id: "hero1",
    name: "Hero One",
    faction: "Ultramarines",
    rankUpUpgrades: [{ rank: "Stone1", upgradeIds: ["h1"] }],
  },
]

/** A synced, owned hero1 (so a Rank goal has no missing-Unlock blocker). */
const ownedHero = (overrides: Record<string, unknown> = {}) => ({
  unitId: "hero1",
  rank: "Stone1",
  appliedUpgradeSlots: [],
  progressionIndex: "Mythic:MythicWings",
  xpLevel: 60,
  ...overrides,
})

/**
 * Holds every player-data read pending: an older-version connection that ignores `versionchange`
 * blocks Dexie's open (and so every live query over it) until the returned release closes it.
 */
async function holdPlayerData() {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("tacticus-planner-player-data", 1)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(
        request.error ?? new Error("Could not open the player-data database")
      )
  })
  db.onversionchange = () => undefined
  return () => db.close()
}

const listGoals = vi.fn()
const listProjects = vi.fn()
const createProject = vi.fn()
const updateGoalsStatus = vi.fn()
const deleteGoal = vi.fn()
const updateProjectGoals = vi.fn()

/** Project id → member goal ids. The API carries membership on both sides (each goal's `projectIds`,
 *  each project's `goalIds`), so the reads below join it in. */
let membership: Record<string, string[]> = {}
const projectIdsOf = (goalId: string) =>
  Object.keys(membership).filter((projectId) =>
    membership[projectId]!.includes(goalId)
  )

async function readGoals(archived: boolean) {
  const list = await listGoals({ archived })
  return {
    orderRevision: 0,
    ...list,
    goals: (list.goals as { goalId: string }[]).map((goal) => ({
      projectIds: projectIdsOf(goal.goalId),
      ...goal,
    })),
  }
}

async function readProjects() {
  const list = await listProjects()
  return {
    ...list,
    projects: (list.projects as { projectId: string }[]).map((project) => ({
      goalIds: membership[project.projectId] ?? [],
      ...project,
    })),
  }
}

vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  updateGoalsStatus: (...args: unknown[]) => updateGoalsStatus(...args),
  deleteGoal: (...args: unknown[]) => deleteGoal(...args),
}))

vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  createProject: (...args: unknown[]) => createProject(...args),
  // Calls the API module directly in the real code, so route it through the mock above.
  changeProjectMembership: async (
    projectId: string,
    current: readonly string[],
    change: (current: readonly string[]) => string[]
  ) => {
    const before = [...current]
    const after = [...new Set(change(before))]
    await updateProjectGoals(projectId, {
      goals: after.map((goalId) => ({ goalId })),
      expectedGoalIds: before,
    })
    return { before, after }
  },
}))

// Reads: the goals and project lists through the typed client.
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient(({ path, params }) =>
      path === "/api/v1/goals"
        ? readGoals(params?.query?.archived === true)
        : path === "/api/v1/projects"
          ? readProjects()
          : { goals: [] }
    ),
  }
})

// The plan run behind estimates is exercised by its own tests; the page only consumes its result.
// A mutable `.value` (not a static object) so a test that needs non-empty level-requirement maps
// (the available/needed book count) can override it before rendering.
const insightsResult = vi.hoisted(() => ({
  emptyResult: {
    estimates: new Map(),
    potentialProgressByGoalId: new Map(),
    levelPotentialProgressByGoalId: new Map(),
    levelChargedXpByGoalId: new Map(),
    levelPoolXpAvailableByGoalId: new Map(),
    rankSlotsByGoalId: new Map(),
  },
  value: {},
}))
insightsResult.value = insightsResult.emptyResult

vi.mock("@/features/goal-planning/model/insights/use-plan-insights", () => ({
  usePlanInsights: () => ({
    loading: false,
    result: insightsResult.value,
  }),
}))
vi.mock(
  "@/features/goal-planning/model/goal-order/use-goal-order-actions",
  async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/features/goal-planning")>()),
    useGoalOrderActions: () => ({
      moveGoal: vi.fn(),
      pending: false,
      conflict: null,
      retry: vi.fn(),
      dismissConflict: vi.fn(),
    }),
  })
)

const mobile = vi.hoisted(() => ({ value: false }))

vi.mock("@workspace/ui/hooks/use-mobile", () => ({
  useIsMobile: () => mobile.value,
}))

import { MemoryRouter, useLocation, useNavigate } from "react-router"

import { GoalsPage } from "./goals-page"
import { CreateGoalLauncherProvider } from "@/features/goal-planning"
import {
  compareCodeUnits,
  readPreference,
  storedPreference,
  writePreference,
} from "@/shared/lib"

const onLaunch = vi.fn()

// Shows where the router is and stands in for the browser's Back button.
function LocationProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <span data-testid="location-path">{location.pathname}</span>
      <span data-testid="location-search">{location.search}</span>
      <button data-testid="history-back" onClick={() => void navigate(-1)}>
        Back
      </button>
    </>
  )
}

// Seeded behind a `/home` entry so a test can tell a replaced scope from a pushed one.
function renderPage(initialEntry = "/plan/goals") {
  return render(
    <MemoryRouter initialEntries={["/home", initialEntry]} initialIndex={1}>
      <CreateGoalLauncherProvider onLaunch={onLaunch}>
        <GoalsPage />
        <LocationProbe />
      </CreateGoalLauncherProvider>
    </MemoryRouter>
  )
}

const activeGoal = {
  goalId: "goal-1",
  entityType: "Character",
  entityId: "hero1",
  goalType: "Rank",
  status: "Active",
  notes: null,
  dependsOn: [],
  config: {
    rank: {
      start: 0,
      startPointFive: false,
      startAppliedUpgrades: 0,
      end: 11,
      endPointFive: false,
      endAppliedUpgrades: 0,
    },
  },
  snapshot: null,
  revision: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}

const archivedGoal = {
  ...activeGoal,
  goalId: "goal-archived",
  status: "Archived",
}

const pausedGoal = {
  ...activeGoal,
  goalId: "goal-paused",
  status: "Paused",
}

const otherProject = {
  projectId: "proj-2",
  name: "Event Prep",
  description: null,
  color: null,
  status: "Active",
  isDefault: false,
  target: null,
  revision: 0,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}

const overviewProject = {
  projectId: "proj-1",
  name: "My Goals",
  description: null,
  color: null,
  status: "Active",
  isDefault: true,
  target: null,
  revision: 0,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
}

const scopeSelect = () =>
  screen.getByRole("combobox", { name: "Goal project filter" })
/** Picks a project (or "All goals") by name in the Find slot's project select. */
async function pickScope(
  user: ReturnType<typeof userEvent.setup>,
  name: string
) {
  await user.click(scopeSelect())
  // Each option's name ends with its goal count.
  await user.click(
    await screen.findByRole("option", { name: new RegExp(`^${name}\\d`) })
  )
}

describe("GoalsPage", () => {
  beforeEach(async () => {
    listGoals.mockReset()
    listProjects.mockReset()
    createProject.mockReset()
    membership = {}
    listProjects.mockResolvedValue({ projects: [] })
    setTestAuth({ authenticated: true })
    await seedGameCatalog({ characters: catalogCharacters })
    updateProjectGoals.mockReset()
    updateGoalsStatus.mockReset()
    mobile.value = false
    onLaunch.mockReset()
    insightsResult.value = insightsResult.emptyResult
    writePreference(storedPreference("goals", "view"), "Table")
  })

  it("does not render page-level creation actions", async () => {
    listGoals.mockResolvedValue({ goals: [] })
    renderPage()

    await screen.findByTestId("goals-page-empty")
    expect(
      screen.queryByTestId("goals-page-create-button")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("goals-page-empty-create-button")
    ).not.toBeInTheDocument()
  })

  it("renders Create goal as the toolbar's page action on desktop, opening creation with no prefill", async () => {
    listGoals.mockResolvedValue({ goals: [] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-page-empty")
    const button = screen.getByTestId("goals-create-goal")
    expect(button).toHaveAccessibleName("Create goal")
    expect(button).toHaveTextContent("Create goal")
    expect(
      screen
        .getByTestId("goals-toolbar")
        .querySelector('[data-slot="page-toolbar-actions"]')
    ).toContainElement(button)

    await user.click(button)
    expect(onLaunch).toHaveBeenCalledTimes(1)
    expect(onLaunch).toHaveBeenCalledWith()
  })

  it("keeps Create goal on the toolbar on mobile, where the bottom bar has none", async () => {
    mobile.value = true
    listGoals.mockResolvedValue({ goals: [] })
    renderPage()

    await screen.findByTestId("goals-page-empty")
    // An icon button there (the project select keeps row 1), still named Create goal.
    expect(screen.getByTestId("goals-create-goal")).toHaveAccessibleName(
      "Create goal"
    )
    expect(screen.getByTestId("goals-create-goal")).not.toHaveTextContent(
      "Create goal"
    )
  })

  it("renders a Planning Settings entry point that opens the dialog", async () => {
    listGoals.mockResolvedValue({ goals: [] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-page-empty")
    const settingsButton = screen.getByTestId("goals-planning-settings")
    // The page's one Settings button, in the page header.
    expect(settingsButton).toHaveAccessibleName("Settings")

    await user.click(settingsButton)
    expect(
      await screen.findByTestId("planning-settings-dialog")
    ).toBeInTheDocument()
  })

  it("offers Group by as the labelled segmented control, remembered on this device", async () => {
    listGoals.mockResolvedValue({ goals: [] })
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-page-empty")

    const group = screen.getByRole("radiogroup", { name: "Group by" })
    expect(within(group).getByRole("radio", { name: "None" })).toBeChecked()

    await user.click(within(group).getByRole("radio", { name: "Type" }))
    expect(within(group).getByRole("radio", { name: "Type" })).toBeChecked()
    expect(readPreference(storedPreference("goals", "group"))).toContain("type")
  })

  it("sorts by Priority by default, listing Active and Paused goals in global priority order", async () => {
    listGoals.mockResolvedValue({
      goals: [
        { ...activeGoal, goalId: "goal-b", globalPriority: 2 },
        { ...pausedGoal, goalId: "goal-c", globalPriority: 3 },
        { ...activeGoal, goalId: "goal-a", globalPriority: 1 },
      ],
    })
    renderPage()

    await screen.findAllByTestId("goal-row")

    expect(screen.getByTestId("goals-sort")).toHaveTextContent("Priority")
    expect(
      screen
        .getAllByTestId("goal-row")
        .map((row) => row.getAttribute("data-goal-id"))
    ).toEqual(["goal-a", "goal-b", "goal-c"])
  })

  it("shows a row for an active goal with lifecycle actions", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    renderPage()

    expect(await screen.findByTestId("goals-list-table")).toBeInTheDocument()
    // The unit name comes from the seeded catalog, read by a live query after mount.
    expect(await screen.findByText("Hero One")).toBeInTheDocument()
    expect(
      screen.getByTestId(`goal-row-menu-${activeGoal.goalId}`)
    ).toBeInTheDocument()
  })

  it("filters out the active goal when switching to the Reached status", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")

    await user.click(screen.getByTestId("goals-status-filter"))
    await user.click(await screen.findByRole("option", { name: "Reached (0)" }))

    const empty = await screen.findByTestId("goals-page-filtered-empty")
    await user.click(
      within(empty).getByRole("button", { name: "Clear filters" })
    )
    expect(await screen.findByText("Hero One")).toBeInTheDocument()
    expect(screen.getByTestId("goals-status-filter")).toHaveTextContent(
      /All statuses/
    )
  })

  it("lists every goal, reached or not, Active or Paused, under All statuses", async () => {
    const reachedGoal = {
      ...activeGoal,
      goalId: "goal-reached",
      config: {
        rank: {
          start: 0,
          startPointFive: false,
          startAppliedUpgrades: 0,
          end: 0,
          endPointFive: false,
          endAppliedUpgrades: 0,
        },
      },
    }
    listGoals.mockResolvedValue({
      goals: [activeGoal, pausedGoal, reachedGoal],
    })
    await seedPlayerData({ characters: [ownedHero()] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")

    await user.click(
      screen.getByRole("combobox", { name: "Goal status filter" })
    )
    await user.click(
      await screen.findByRole("option", { name: "All statuses (3)" })
    )

    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(3)
    )
  })

  describe("marking reached goals done", () => {
    const reachedConfig = { rank: { ...activeGoal.config.rank, end: 0 } }
    const reachedGoal = {
      ...activeGoal,
      goalId: "goal-reached",
      config: reachedConfig,
    }
    const reachedPaused = {
      ...pausedGoal,
      goalId: "goal-reached-paused",
      config: reachedConfig,
    }
    const completedGoal = {
      ...reachedGoal,
      goalId: "goal-completed",
      status: "Completed",
    }
    const rowIds = () =>
      screen
        .queryAllByTestId("goal-row")
        .map((row) => row.getAttribute("data-goal-id"))

    /** Answers a status change as the API does, and the lists refetched after it. */
    const serveStatusChanges = (initial: (typeof activeGoal)[]) => {
      let goals = initial
      listGoals.mockImplementation(() =>
        Promise.resolve({ goals, orderRevision: 7 })
      )
      updateGoalsStatus.mockImplementation(
        ({ goalIds, status }: { goalIds: string[]; status: string }) => {
          goals = goals.map((goal) =>
            goalIds.includes(goal.goalId) ? { ...goal, status } : goal
          )
          return Promise.resolve({
            goals: goals.filter((goal) => goalIds.includes(goal.goalId)),
            orderRevision: 8,
          })
        }
      )
    }

    beforeEach(() => seedPlayerData({ characters: [ownedHero()] }))

    it("keeps goals already done off the board and out of the counts", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal, completedGoal] })
      const user = userEvent.setup()
      renderPage()

      await screen.findByTestId("goals-list-table")
      expect(rowIds()).toEqual(["goal-1"])
      await user.click(
        screen.getByRole("combobox", { name: "Goal status filter" })
      )
      expect(
        await screen.findByRole("option", { name: "All statuses (1)" })
      ).toBeInTheDocument()
      expect(
        screen.getByRole("option", { name: "Reached (0)" })
      ).toBeInTheDocument()
    })

    it("says every goal is done, not that there are none", async () => {
      listGoals.mockResolvedValue({ goals: [completedGoal] })
      renderPage()

      const empty = await screen.findByTestId("goals-page-empty")
      expect(empty).toHaveTextContent("All goals done")

      await userEvent.click(
        within(empty).getByRole("button", { name: "Show done goals" })
      )
      await vi.waitFor(() => expect(rowIds()).toEqual(["goal-completed"]))
      expect(screen.queryByTestId("goals-page-empty")).toBeNull()
    })

    it("shows the done goals from the all-done card whatever the Type filter hides", async () => {
      listGoals.mockResolvedValue({ goals: [completedGoal] })
      renderPage("/plan/goals?type=Ability")

      const empty = await screen.findByTestId("goals-page-empty")
      await userEvent.click(
        within(empty).getByRole("button", { name: "Show done goals" })
      )

      await vi.waitFor(() => expect(rowIds()).toEqual(["goal-completed"]))
      expect(screen.getByTestId("goals-type-filter")).toHaveTextContent(
        "All goal types"
      )
    })

    it("offers Sort and Season fit on every status but Done", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal, completedGoal] })
      const user = userEvent.setup()
      renderPage("/plan/goals?status=done")

      await vi.waitFor(() => expect(rowIds()).toEqual(["goal-completed"]))
      expect(screen.queryByTestId("goals-sort")).toBeNull()
      expect(screen.queryByTestId("goals-season-fit")).toBeNull()

      await user.click(
        screen.getByRole("combobox", { name: "Goal status filter" })
      )
      await user.click(
        await screen.findByRole("option", { name: "All statuses (1)" })
      )
      expect(await screen.findByTestId("goals-sort")).toBeInTheDocument()
      expect(screen.getByTestId("goals-season-fit")).toBeInTheDocument()
    })

    it("lists done goals under Done only, where one can be reopened", async () => {
      // Its target is no longer met, as when an Upgrade goal's materials are spent.
      const spentGoal = {
        ...completedGoal,
        goalId: "goal-spent",
        config: activeGoal.config,
      }
      serveStatusChanges([activeGoal, completedGoal, spentGoal])
      const user = userEvent.setup()
      renderPage()

      await vi.waitFor(() => expect(rowIds()).toEqual(["goal-1"]))
      await user.click(
        screen.getByRole("combobox", { name: "Goal status filter" })
      )
      await user.click(await screen.findByRole("option", { name: "Done (2)" }))

      await vi.waitFor(() =>
        expect(new Set(rowIds())).toEqual(
          new Set(["goal-completed", "goal-spent"])
        )
      )
      for (const badge of screen.getAllByTestId("goal-status-badge"))
        expect(badge).toHaveTextContent("Done")
      await user.click(
        screen.getByTestId("goal-row-actions-trigger-goal-spent")
      )
      await user.click(await screen.findByRole("menuitem", { name: "Reopen" }))

      await vi.waitFor(() => expect(rowIds()).toEqual(["goal-completed"]))
      expect(updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["goal-spent"],
        status: "Active",
        expectedOrderRevision: 7,
      })
    })

    it("marks one goal done from its menu, which takes it off the board", async () => {
      serveStatusChanges([activeGoal, reachedGoal])
      const user = userEvent.setup()
      renderPage()

      await vi.waitFor(() => expect(rowIds()).toHaveLength(2))
      await user.click(
        screen.getByTestId("goal-row-actions-trigger-goal-reached")
      )
      await user.click(
        await screen.findByRole("menuitem", { name: "Mark done" })
      )

      await vi.waitFor(() => expect(rowIds()).toEqual(["goal-1"]))
      expect(updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["goal-reached"],
        status: "Completed",
        expectedOrderRevision: 7,
      })
    })

    it("offers Mark all done on the Reached status only, which clears the list in one request and offers Undo", async () => {
      serveStatusChanges([activeGoal, reachedGoal, reachedPaused])
      const user = userEvent.setup()
      renderPage()

      await vi.waitFor(() => expect(rowIds()).toHaveLength(3))
      expect(
        screen.queryByRole("button", { name: /^Mark all done/ })
      ).not.toBeInTheDocument()
      await user.click(
        screen.getByRole("combobox", { name: "Goal status filter" })
      )
      await user.click(
        await screen.findByRole("option", { name: "Reached (2)" })
      )

      await user.click(
        await screen.findByRole("button", { name: /^Mark all done/ })
      )
      await vi.waitFor(() => expect(rowIds()).toEqual([]))
      expect(updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["goal-reached", "goal-reached-paused"],
        status: "Completed",
        expectedOrderRevision: 7,
      })
      expect(
        screen.getByRole("button", { name: /^Mark all done/ })
      ).toBeDisabled()
      expect(document.getElementById("goals-list")).toHaveFocus()
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        "2 goals marked done.",
        expect.objectContaining({
          action: expect.objectContaining({ label: "Undo" }),
        })
      )
    })
  })

  it("filters to only the Paused goal when switching to the Paused status", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal, pausedGoal] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")

    await user.click(screen.getByTestId("goals-status-filter"))
    await user.click(await screen.findByRole("option", { name: /^Paused/ }))

    await screen.findByTestId("goals-list-table")
    expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    expect(
      screen.getByTestId(`goal-row-menu-${pausedGoal.goalId}`)
    ).toBeInTheDocument()
  })

  it("filters to only the Active goal when switching to the Active status", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal, pausedGoal] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")

    await user.click(screen.getByTestId("goals-status-filter"))
    await user.click(await screen.findByRole("option", { name: /^Active/ }))

    await screen.findByTestId("goals-list-table")
    expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    expect(
      screen.getByTestId(`goal-row-menu-${activeGoal.goalId}`)
    ).toBeInTheDocument()
  })

  it("selects the Blocked status without a live count and shows the filtered-empty state when nothing is blocked", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    // Owned, so the Rank goal has no missing-Unlock blocker.
    await seedPlayerData({ characters: [ownedHero()] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")

    await user.click(screen.getByTestId("goals-status-filter"))
    expect(screen.getByRole("option", { name: "Blocked" })).toBeInTheDocument()
    await user.click(screen.getByRole("option", { name: "Blocked" }))

    expect(
      await screen.findByTestId("goals-page-filtered-empty")
    ).toBeInTheDocument()
  })

  it("holds the default All statuses list in its loading state until every goal's attainment is known", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    const releasePlayerData = await holdPlayerData()
    renderPage()

    // The goals list has loaded, but the player-data read behind attainment has not.
    await vi.waitFor(() => expect(listGoals).toHaveBeenCalled())
    expect(await screen.findByTestId("goals-page-loading")).toBeInTheDocument()
    expect(screen.queryByTestId("goal-row")).toBeNull()
    expect(screen.queryByTestId("goals-page-filtered-empty")).toBeNull()

    await act(async () => {
      releasePlayerData()
      await Promise.resolve()
    })
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    )
    expect(screen.queryByTestId("goals-page-loading")).toBeNull()
  })

  it("renders the mobile reorder and select toggles disabled while goals load, so the control row does not shift", async () => {
    mobile.value = true
    listGoals.mockReturnValue(new Promise(() => undefined))
    renderPage()

    expect(await screen.findByTestId("goals-page-loading")).toBeInTheDocument()
    const row = screen
      .getByTestId("goals-toolbar")
      .querySelector('[data-slot="page-toolbar-find"]') as HTMLElement
    for (const id of ["goals-mobile-reorder-toggle", "goals-select-toggle"]) {
      const toggle = within(row).getByTestId(id)
      expect(toggle).toBeDisabled()
      expect(toggle).toHaveAccessibleName()
    }
  })

  it("keeps Layout, Group by and Season fit behind the mobile View button, so the toolbar fits a 390px phone", async () => {
    mobile.value = true
    listGoals.mockReturnValue(new Promise(() => undefined))
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByTestId("goals-page-loading")).toBeInTheDocument()
    expect(screen.queryByTestId("goals-season-fit")).toBeNull()
    // jsdom has no layout; the wrap class is what keeps the Find row inside 358px.
    expect(
      screen
        .getByTestId("goals-toolbar")
        .querySelector('[data-slot="page-toolbar-find"]')
    ).toHaveClass("flex-wrap")

    await user.click(screen.getByTestId("goals-view-options"))
    const sheet = screen.getByRole("dialog", { name: "View options" })
    expect(within(sheet).getByTestId("goals-season-fit")).toBeInTheDocument()
    expect(within(sheet).getByTestId("goals-view-toggle")).toBeInTheDocument()
    expect(within(sheet).getByTestId("goals-group-by")).toBeInTheDocument()
  })

  it("moves a goal to the Reached tab once its rank target is met", async () => {
    listGoals.mockResolvedValue({
      goals: [
        {
          ...activeGoal,
          config: {
            rank: {
              start: 0,
              startPointFive: false,
              startAppliedUpgrades: 0,
              end: 0,
              endPointFive: false,
              endAppliedUpgrades: 0,
            },
          },
        },
      ],
    })
    await seedPlayerData({ characters: [ownedHero()] })
    const user = userEvent.setup()
    renderPage("/plan/goals?status=toReach")

    // Unfulfilled holds its loading state until attainment is known, so the reached goal never
    // flashes there before dropping out: the tab goes straight to its filtered-empty state.
    await screen.findByTestId("goals-page-filtered-empty")
    expect(screen.queryByText("Hero One")).toBeNull()

    await user.click(screen.getByTestId("goals-status-filter"))
    // Attainment may already be resolved by the time the dropdown opens (this test's mocks
    // resolve the goal as already meeting its rank target), so match the option by its status
    // label alone rather than an exact, timing-dependent count.
    await user.click(await screen.findByRole("option", { name: /^Reached/ }))

    expect(await screen.findByText("Hero One")).toBeInTheDocument()
    await vi.waitFor(() => {
      expect(screen.getByTestId("goals-status-filter")).toHaveTextContent("(1)")
    })
  })

  it("shows the available/needed XP-book count on a Rank goal's row from the plan's priority-ordered allocation", async () => {
    listGoals.mockResolvedValue({
      goals: [
        {
          ...activeGoal,
          config: {
            rank: {
              start: 5,
              startPointFive: false,
              startAppliedUpgrades: 0,
              end: 11, // Silver3 — requires level 32 (94,200 XP threshold)
              endPointFive: false,
              endAppliedUpgrades: 0,
            },
          },
        },
      ],
    })
    await seedPlayerData({
      characters: [ownedHero({ xpLevel: 31, xp: 82_000 })],
    })
    await seedGameCatalog({ "progression-rules": [progressionRulesFixture] })
    // 94,200 - 82,000 = 12,200 XP charged; a 100,000-XP pool at the default Legendary rarity
    // (12,500/book) is floor(100,000 / 12,500) = 8 available against ceil(12,200 / 12,500) = 1 needed.
    insightsResult.value = {
      ...insightsResult.emptyResult,
      levelChargedXpByGoalId: new Map([[activeGoal.goalId, 12_200]]),
      levelPoolXpAvailableByGoalId: new Map([[activeGoal.goalId, 100_000]]),
    }
    renderPage()

    const books = await screen.findByTestId("level-requirement-books")
    expect(books).toHaveTextContent("8 of 1")
    expect(screen.queryByTestId("goal-resource-chip")).toBeNull()
  })

  it("offers no Archived option but still fetches archived goals for cascades", async () => {
    listGoals.mockImplementation((options?: { archived?: boolean }) =>
      Promise.resolve({
        goals: options?.archived ? [archivedGoal] : [activeGoal],
      })
    )
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")
    await user.click(screen.getByTestId("goals-status-filter"))
    expect(
      await screen.findByRole("option", { name: "Unfulfilled (1)" })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("option", { name: /^Archived/ })
    ).not.toBeInTheDocument()
    expect(listGoals).toHaveBeenCalledWith({ archived: true })
  })

  it("opens the Edit goal dialog for the goal whose Edit action is activated", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goal-row")
    await user.click(
      screen.getByTestId(`goal-row-actions-trigger-${activeGoal.goalId}`)
    )
    await user.click(
      await screen.findByTestId(`goal-row-edit-${activeGoal.goalId}`)
    )

    expect(await screen.findByTestId("goal-edit-dialog")).toHaveTextContent(
      activeGoal.goalId
    )
    // The page header's tour button sits behind the modal, so the dialog carries its own.
    expect(
      within(screen.getByTestId("goal-edit-dialog")).getByRole("button", {
        name: "Tour this page",
      })
    ).toBeInTheDocument()
  })

  it("opens nothing when the goal name or the row is clicked", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    const user = userEvent.setup()
    renderPage()

    const row = await screen.findByTestId("goal-row")
    await user.click(row.querySelector("td span.font-medium") as HTMLElement)
    await user.click(row)

    expect(screen.queryByTestId("goal-edit-dialog")).not.toBeInTheDocument()
  })

  it("does not open the Edit goal dialog when using another row action", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goal-row")
    await user.click(
      screen.getByTestId(`goal-row-actions-trigger-${activeGoal.goalId}`)
    )
    await user.click(
      await screen.findByTestId(`goal-row-delete-${activeGoal.goalId}`)
    )

    expect(screen.queryByTestId("goal-edit-dialog")).not.toBeInTheDocument()
  })

  it("opens ungrouped, unlike project detail", async () => {
    listGoals.mockResolvedValue({
      goals: [
        activeGoal,
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
      ],
    })
    renderPage()

    await screen.findByTestId(`goal-row-menu-${activeGoal.goalId}`)
    expect(
      screen.queryByRole("heading", { name: /^Rank/ })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: /^Ability/ })
    ).not.toBeInTheDocument()
  })

  it("groups goals by goal type", async () => {
    listGoals.mockResolvedValue({
      goals: [
        activeGoal,
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
      ],
    })
    renderPage()

    fireEvent.click(await screen.findByTestId("goals-group-by-type"))

    expect(
      await screen.findByRole("heading", { name: /^Rank/ })
    ).toBeInTheDocument()
    expect(
      await screen.findByRole("heading", { name: /^Ability/ })
    ).toBeInTheDocument()
  })

  it("gives the goals list one id, and each grouped list its own", async () => {
    listGoals.mockResolvedValue({
      goals: [
        activeGoal,
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
      ],
    })
    renderPage()
    const listIds = () =>
      screen.getAllByTestId("goals-list-table").map((list) => list.id)

    await screen.findByTestId("goals-list-table")
    expect(listIds()).toEqual(["goals-list-table"])
    expect(document.getElementById("goals-list")).toContainElement(
      screen.getByTestId("goals-list-table")
    )

    fireEvent.click(screen.getByTestId("goals-group-by-type"))
    await screen.findByRole("heading", { name: /^Ability/ })
    expect(listIds()).toEqual(["goals-list-table-1", "goals-list-table-2"])
  })

  it("leads with the type holding the top-priority goal under Group by type", async () => {
    writePreference(storedPreference("goals", "group"), "type")
    listGoals.mockResolvedValue({
      goals: [
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
        activeGoal,
      ],
    })
    renderPage()

    const ability = await screen.findByRole("button", {
      name: "Ability 1 goal",
    })
    const rank = screen.getByRole("button", { name: "Rank 1 goal" })
    expect(
      ability.compareDocumentPosition(rank) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("lists a Machine of War's Ability goal under Rank and Machines of War", async () => {
    writePreference(storedPreference("goals", "group"), "type")
    listGoals.mockResolvedValue({
      goals: [
        activeGoal,
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
        {
          ...activeGoal,
          goalId: "goal-3",
          entityType: "Mow",
          entityId: "mow1",
          goalType: "Ability",
        },
      ],
    })
    renderPage()

    expect(
      await screen.findByRole("button", {
        name: "Rank and Machines of War 2 goals",
      })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Ability 1 goal" })
    ).toBeInTheDocument()

    writePreference(storedPreference("goals", "group"), undefined)
  })

  it("collapses a goal type section and remembers it", async () => {
    writePreference(storedPreference("goals", "group"), "type")
    listGoals.mockResolvedValue({
      goals: [
        activeGoal,
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
      ],
    })
    const user = userEvent.setup()
    const { unmount } = renderPage()

    const rankToggle = await screen.findByRole("button", {
      name: "Rank 1 goal",
    })
    expect(rankToggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getAllByTestId("goal-row")).toHaveLength(2)

    await user.click(rankToggle)

    expect(rankToggle).toHaveAttribute("aria-expanded", "false")
    expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    expect(
      screen.queryByTestId(`goal-row-menu-${activeGoal.goalId}`)
    ).not.toBeInTheDocument()
    // Select-all only reaches the sections still open.
    const startSelect = screen.queryByTestId("goals-select-toggle")
    if (startSelect) await user.click(startSelect)
    await user.click(screen.getByTestId("goals-select-all"))
    expect(screen.getByTestId("goals-select-count")).toHaveTextContent(
      "1 selected"
    )

    unmount()
    renderPage()
    expect(
      await screen.findByRole("button", { name: "Rank 1 goal" })
    ).toHaveAttribute("aria-expanded", "false")

    writePreference(storedPreference("goals", "group"), undefined)
    window.localStorage.removeItem("tp.user.goals.collapsedGroups")
  })

  it("collapses and expands every section at once", async () => {
    writePreference(storedPreference("goals", "group"), "type")
    listGoals.mockResolvedValue({
      goals: [
        activeGoal,
        { ...activeGoal, goalId: "goal-2", goalType: "Ability" },
      ],
    })
    const user = userEvent.setup()
    renderPage()

    const rankToggle = await screen.findByRole("button", {
      name: "Rank 1 goal",
    })
    // One folded section is not all of them: the control still offers Collapse all.
    await user.click(rankToggle)
    await user.click(screen.getByRole("button", { name: "Collapse all" }))

    expect(rankToggle).toHaveAttribute("aria-expanded", "false")
    expect(
      screen.getByRole("button", { name: "Ability 1 goal" })
    ).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryAllByTestId("goal-row")).toHaveLength(0)

    await user.click(screen.getByRole("button", { name: "Expand all" }))

    expect(rankToggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeVisible()

    writePreference(storedPreference("goals", "group"), undefined)
    window.localStorage.removeItem("tp.user.goals.collapsedGroups")
  })

  it("offers no Collapse all while the list is not grouped", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    renderPage()

    await screen.findAllByTestId("goal-row")
    expect(screen.queryByTestId("goals-collapse-all")).not.toBeInTheDocument()
  })

  it("shows project membership without a project switcher", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    listProjects.mockResolvedValue({ projects: [overviewProject] })
    membership = { "proj-1": [activeGoal.goalId] }
    renderPage()

    expect(
      within(await screen.findByTestId("goal-project-memberships")).getByText(
        "My Goals"
      )
    ).toBeInTheDocument()
  })

  it("offers no project-removal action, because Overview has no project scope", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    listProjects.mockResolvedValue({ projects: [overviewProject] })
    membership = { "proj-1": [activeGoal.goalId] }
    renderPage()

    const user = userEvent.setup()
    await user.click(
      await screen.findByTestId(`goal-row-actions-trigger-${activeGoal.goalId}`)
    )
    await screen.findByTestId(`goal-row-delete-${activeGoal.goalId}`)
    expect(
      screen.queryByTestId(`goal-row-remove-from-project-${activeGoal.goalId}`)
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId(`goal-row-move-to-project-${activeGoal.goalId}`)
    ).not.toBeInTheDocument()
  })
  const goalB = { ...activeGoal, goalId: "goal-b", entityId: "hero2" }
  /** Two projects: proj-1 (Default) holds activeGoal, proj-2 holds goalB. */
  function twoProjects() {
    listGoals.mockResolvedValue({ goals: [activeGoal, goalB] })
    listProjects.mockResolvedValue({
      projects: [overviewProject, otherProject],
    })
    membership = { "proj-1": [activeGoal.goalId], "proj-2": [goalB.goalId] }
  }

  it("applies no project scope initially, listing goals from every project with counts per option", async () => {
    twoProjects()
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    )
    await vi.waitFor(() =>
      expect(scopeSelect()).toHaveTextContent("All goals2")
    )
    await user.click(scopeSelect())
    expect(
      (await screen.findAllByRole("option")).map((option) => option.textContent)
    ).toEqual(["All goals2", "My Goals (default)1", "Event Prep1"])
    await user.keyboard("{Escape}")
    expect(screen.getByTestId("location-search")).toHaveTextContent("")
  })

  it("narrows the list via a scope chip, replaces the URL in place, and restores on All goals", async () => {
    twoProjects()
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    )

    await pickScope(user, "Event Prep")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    )
    expect(screen.getByTestId("goal-row")).toHaveTextContent("hero2")
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "?project=proj-2"
    )
    expect(scopeSelect()).toHaveTextContent("Event Prep")
    // Narrowing a list is not selecting a project: nothing is written.
    expect(updateProjectGoals).not.toHaveBeenCalled()
    expect(updateGoalsStatus).not.toHaveBeenCalled()

    await pickScope(user, "All goals")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    )
    expect(screen.getByTestId("location-search")).toHaveTextContent("")
    await vi.waitFor(() =>
      expect(
        screen
          .getAllByTestId("goal-project-memberships")
          .some((node) => within(node).queryByText("My Goals"))
      ).toBe(true)
    )
  })

  it("opens scoped from a ?project= deep link and keeps status, type and group across scopes while counts follow the scope", async () => {
    twoProjects()
    writePreference(storedPreference("goals", "group"), "type")
    const user = userEvent.setup()
    renderPage("/plan/goals?project=proj-2")

    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    )
    expect(screen.getByTestId("goal-row")).toHaveTextContent("hero2")
    expect(screen.getByRole("heading", { name: /^Rank/ })).toBeInTheDocument()

    await user.click(screen.getByTestId("goals-type-filter"))
    await user.click(await screen.findByRole("option", { name: /^Rank/ }))
    await user.click(screen.getByTestId("goals-status-filter"))
    expect(
      await screen.findByRole("option", { name: "Unfulfilled (1)" })
    ).toBeInTheDocument()
    await user.keyboard("{Escape}")

    await pickScope(user, "All goals")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    )
    expect(screen.getByRole("heading", { name: /^Rank/ })).toBeInTheDocument()
    expect(
      document.getElementById("goals-type-filter-value")
    ).toHaveTextContent("Rank")
    await user.click(screen.getByTestId("goals-status-filter"))
    expect(
      await screen.findByRole("option", { name: "Unfulfilled (2)" })
    ).toBeInTheDocument()
    writePreference(storedPreference("goals", "group"), undefined)
  })

  it.each([
    ["unknown", "nope"],
    ["archived", "proj-old"],
  ])(
    "drops an %s project id from the URL and lists all goals",
    async (_, id) => {
      twoProjects()
      listProjects.mockResolvedValue({
        projects: [
          overviewProject,
          otherProject,
          { ...otherProject, projectId: "proj-old", status: "Archived" },
        ],
      })
      const user = userEvent.setup()
      renderPage(`/plan/goals?project=${id}`)

      await screen.findByTestId("goals-list-table")
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )
      await vi.waitFor(() =>
        expect(screen.getByTestId("location-search")).toHaveTextContent(/^$/)
      )
      expect(scopeSelect()).toHaveTextContent(/^All goals/)
      await user.click(scopeSelect())
      // All goals and the two live projects; the archived one isn't offered.
      expect(
        (await screen.findAllByRole("option")).map(
          (option) => option.textContent
        )
      ).toEqual(["All goals2", "My Goals (default)1", "Event Prep1"])
    }
  )

  it("keeps the param but lists all goals with only the All goals option while projects fail to load", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal, goalB] })
    listProjects.mockRejectedValue(new Error("boom"))
    const user = userEvent.setup()
    renderPage("/plan/goals?project=proj-1")

    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    )
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "?project=proj-1"
    )
    await user.click(scopeSelect())
    expect(await screen.findAllByRole("option")).toHaveLength(1)
  })

  it.each([false, true])(
    "puts the project select first in the toolbar's Find slot (mobile: %s)",
    async (isMobile) => {
      mobile.value = isMobile
      twoProjects()
      renderPage()

      await screen.findByTestId("goals-status-filter")
      const chips = scopeSelect()
      const find = screen
        .getByTestId("goals-toolbar")
        .querySelector<HTMLElement>('[data-slot="page-toolbar-find"]')
      expect(find).toContainElement(chips)
      // No other control in the Find slot comes before it.
      expect(
        find?.querySelector('button, input, select, [role="combobox"]')
      ).toBe(chips)
      expect(within(find!).getByTestId("goals-status-filter")).toBeVisible()
      expect(chips).toHaveTextContent("All goals")
      expect(screen.queryByTestId("goals-project-filter")).toBeNull()
      expect(
        screen.queryByTestId("overview-quicknav-create-project")
      ).toBeNull()
    }
  )

  it("has no order hint on the page: the tour explains the order", async () => {
    twoProjects()
    renderPage()
    await screen.findByTestId("goals-list-table")
    expect(screen.queryByTestId("goals-order-hint")).toBeNull()
  })

  it("preselects the scoped project when creating a goal from the control row", async () => {
    twoProjects()
    const user = userEvent.setup()
    renderPage("/plan/goals?project=proj-2")

    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    )
    await user.click(screen.getByTestId("goals-create-goal"))
    expect(onLaunch).toHaveBeenCalledWith({ projectIds: ["proj-2"] })
  })

  it("holds the loading state on a deep-linked scope until its projects load, never the filtered-empty line", async () => {
    twoProjects()
    let resolveProjects!: (value: unknown) => void
    listProjects.mockReturnValue(
      new Promise((resolve) => {
        resolveProjects = resolve
      })
    )
    renderPage("/plan/goals?project=proj-2")

    // Goals have loaded, but the project list that validates the scope has not: no unscoped rows.
    await vi.waitFor(() => expect(listGoals).toHaveBeenCalled())
    expect(await screen.findByTestId("goals-page-loading")).toBeInTheDocument()
    expect(screen.queryByTestId("goal-row")).toBeNull()
    expect(screen.queryByTestId("goals-page-filtered-empty")).toBeNull()

    await act(async () => {
      resolveProjects({ projects: [overviewProject, otherProject] })
      await Promise.resolve()
    })
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
    )
    expect(screen.queryByTestId("goals-page-loading")).toBeNull()
    expect(screen.queryByTestId("goals-page-filtered-empty")).toBeNull()
  })

  it("tells an empty project apart from a filter that matches nothing", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    listProjects.mockResolvedValue({
      projects: [overviewProject, otherProject],
    })
    membership = { "proj-1": [activeGoal.goalId] }
    const view = renderPage("/plan/goals?project=proj-2")

    expect(
      await screen.findByTestId("goals-page-empty-project")
    ).toHaveTextContent(
      "Use Manage goals on the Projects page to put existing goals into it"
    )
    expect(screen.queryByTestId("goals-page-filtered-empty")).toBeNull()
    expect(screen.queryByTestId("goals-page-empty")).toBeNull()
    view.unmount()

    // A project whose goals are all done does have goals.
    listGoals.mockResolvedValue({
      goals: [{ ...activeGoal, status: "Completed" }],
    })
    const done = renderPage("/plan/goals?project=proj-1")
    expect(
      await screen.findByTestId("goals-page-empty-project")
    ).toHaveTextContent("All goals in this project are done")
    expect(screen.queryByTestId("goals-page-empty")).toBeNull()
    done.unmount()
    listGoals.mockResolvedValue({ goals: [activeGoal] })

    const user = userEvent.setup()
    renderPage("/plan/goals?project=proj-1")
    await screen.findByTestId("goals-list-table")
    await user.click(screen.getByTestId("goals-status-filter"))
    await user.click(await screen.findByRole("option", { name: /^Reached/ }))
    expect(
      await screen.findByTestId("goals-page-filtered-empty")
    ).toBeInTheDocument()
    expect(screen.queryByTestId("goals-page-empty-project")).toBeNull()
  })

  describe("Season fit", () => {
    /** Battle Pass is Fixed (35 days from 2 Aug, season 40 there); Guild Raid has no dates. */
    const seasonDefinitions = [
      {
        id: "battle-pass",
        type: "BattlePass",
        recurrence: {
          kind: "Fixed",
          intervalDays: 35,
          durationDays: 34,
          anchorUtc: "2026-08-02T00:00:00Z",
        },
        requiredParameters: [],
        config: { seasonNumberAtAnchor: 40 },
      },
      {
        id: "guild-raid-season",
        type: "GuildRaidSeason",
        recurrence: {
          kind: "None",
          intervalDays: null,
          durationDays: null,
          anchorUtc: null,
        },
        requiredParameters: [],
        config: null,
      },
    ]

    beforeEach(async () => {
      await seedGameCatalog({
        "event-definitions": seasonDefinitions,
        "events-calendar": {},
      })
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(new Date("2026-10-27T12:00:00Z"))
      // goal-1 is done before Battle Pass season 42 ends on Nov 15, goal-b after it.
      insightsResult.value = {
        ...insightsResult.emptyResult,
        estimates: new Map([
          [
            activeGoal.goalId,
            { days: 14, date: "2026-11-09", energyTotal: 0, raidsTotal: 0 },
          ],
          [
            goalB.goalId,
            { days: 35, date: "2026-11-30", energyTotal: 0, raidsTotal: 0 },
          ],
        ]),
      }
      twoProjects()
    })

    afterEach(() => {
      vi.useRealTimers()
      writePreference(storedPreference("goals", "seasonFit"), undefined)
      writePreference(storedPreference("goals", "group"), undefined)
    })

    const fitOf = (goalId: string) =>
      document
        .querySelector(`[data-goal-id="${goalId}"]`)
        ?.getAttribute("data-season-fit")

    it("is off by default and shows no labels or divider", async () => {
      renderPage()

      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )
      expect(screen.getByTestId("goals-season-fit")).toHaveTextContent(
        "No season fit"
      )
      expect(screen.queryByTestId("goal-season-fit")).toBeNull()
      expect(screen.queryByTestId("goals-season-cutoff")).toBeNull()
    })

    it("labels each goal and marks the cut-off once Battle Pass is chosen, and remembers the choice", async () => {
      const user = userEvent.setup()
      const view = renderPage()
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )

      await user.click(screen.getByTestId("goals-season-fit"))
      expect(
        await screen.findByRole("option", { name: /Guild Raid/ })
      ).toHaveAttribute("aria-disabled", "true")
      expect(
        screen.getByRole("option", { name: /Guild Raid/ })
      ).toHaveTextContent("No season dates available yet")
      await user.click(screen.getByRole("option", { name: "Battle Pass" }))

      await vi.waitFor(() => expect(fitOf(activeGoal.goalId)).toBe("0"))
      expect(fitOf(goalB.goalId)).toBe("1")
      const labels = screen
        .getAllByTestId("goal-season-fit")
        .map((label) => label.textContent)
      expect(labels.toSorted(compareCodeUnits)).toEqual([
        "Next season",
        "This season",
      ])
      const cutoff = screen.getByTestId("goals-season-cutoff")
      expect(cutoff).toHaveTextContent(
        "Battle Pass season 42 ends Nov 15. The next goal finishes later."
      )
      expect(cutoff.nextElementSibling).toHaveAttribute(
        "data-goal-id",
        goalB.goalId
      )
      expect(within(cutoff).queryByRole("button")).toBeNull()

      view.unmount()
      renderPage()
      await vi.waitFor(() => expect(fitOf(goalB.goalId)).toBe("1"))
      expect(screen.getByTestId("goals-season-fit")).toHaveTextContent(
        "Battle Pass"
      )
    })

    it("keeps the fit in a project scope and places the divider among that project's goals", async () => {
      writePreference(storedPreference("goals", "seasonFit"), "battlePass")
      renderPage("/plan/goals?project=proj-2")

      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
      )
      await vi.waitFor(() => expect(fitOf(goalB.goalId)).toBe("1"))
      expect(
        screen.getByTestId("goals-season-cutoff").nextElementSibling
      ).toHaveAttribute("data-goal-id", goalB.goalId)
    })

    it("drops the divider but keeps the labels when the list is grouped", async () => {
      writePreference(storedPreference("goals", "seasonFit"), "battlePass")
      writePreference(storedPreference("goals", "group"), "type")
      renderPage()

      await vi.waitFor(() => expect(fitOf(goalB.goalId)).toBe("1"))
      expect(screen.getAllByTestId("goal-season-fit")).toHaveLength(2)
      expect(screen.queryByTestId("goals-season-cutoff")).toBeNull()
    })

    it("shows the same labels and divider on mobile cards", async () => {
      mobile.value = true
      writePreference(storedPreference("goals", "view"), "Cards")
      writePreference(storedPreference("goals", "seasonFit"), "battlePass")
      renderPage()

      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-season-fit")).toHaveLength(2)
      )
      const cutoff = screen.getByTestId("goals-season-cutoff")
      expect(cutoff.tagName).toBe("LI")
      expect(cutoff.nextElementSibling).toHaveAttribute("data-season-fit", "1")
    })

    describe("on the next Legendary Event", () => {
      const event = (id: string, name: string, starts: string[]) => ({
        id,
        name,
        eventStageStartDatesUtc: starts,
      })
      // Bile's run 1 is announced for Nov 8 to 15 and Uthar's run 3 for Nov 27 to Dec 4.
      const bile = event("lostaBile", "Fabius Bile", ["2026-11-08T00:00:00Z"])
      const uthar = event("votanUthar", "Ûthar", [
        "2026-03-08T00:00:00Z",
        "2026-10-04T00:00:00Z",
        "2026-11-27T00:00:00Z",
      ])
      const seedEvents = (lres: (typeof bile)[]) =>
        seedGameCatalog({
          "event-definitions": seasonDefinitions,
          "events-calendar": {},
          lres,
          characters: lres.map(({ id, name }) => ({ id, name })),
        })

      it("measures every goal against the earliest announced run and names it", async () => {
        await seedEvents([uthar, bile])
        const user = userEvent.setup()
        renderPage()
        await user.click(screen.getByTestId("goals-season-fit"))
        await user.click(
          await screen.findByRole("option", { name: "Next LE · Fabius Bile" })
        )

        // Done Nov 9 is during Bile's run; done Nov 30 is 16 days after it ends on Nov 15.
        await vi.waitFor(() => expect(fitOf(activeGoal.goalId)).toBe("1"))
        expect(fitOf(goalB.goalId)).toBe("2")
        expect(
          screen
            .getAllByTestId("goal-deadline-fit")
            .map((label) => label.textContent)
            .toSorted(compareCodeUnits)
        ).toEqual(["During event", "Misses by 16 d"])
        expect(screen.getByTestId("goals-season-cutoff")).toHaveTextContent(
          "LE · Fabius Bile starts Nov 8. The next goal finishes during the event."
        )
        expect(screen.getByTestId("goals-event-end-cutoff")).toHaveTextContent(
          "LE · Fabius Bile ends Nov 15. The next goal finishes after it."
        )
        const trigger = screen.getByTestId("goals-season-fit")
        expect(trigger).toHaveTextContent("Next LE · Fabius Bile")
        // The unit's portrait (decorative, so it has no role) shows in the trigger too.
        expect(within(trigger).getByAltText("")).toBeInTheDocument()
        expect(screen.queryByTestId("goals-deadline-fit")).toBeNull()
      })

      it("measures against the run after a live one", async () => {
        vi.setSystemTime(new Date("2026-11-10T12:00:00Z"))
        await seedEvents([bile, uthar])
        writePreference(
          storedPreference("goals", "seasonFit"),
          "legendaryEvent"
        )
        renderPage()

        await vi.waitFor(() => expect(fitOf(activeGoal.goalId)).toBe("0"))
        expect(fitOf(goalB.goalId)).toBe("1")
        expect(screen.getByTestId("goals-season-fit")).toHaveTextContent(
          "Next LE · Ûthar"
        )
      })

      it("is disabled, and shows no fits when stored, while no later run is announced", async () => {
        vi.setSystemTime(new Date("2026-11-10T12:00:00Z"))
        await seedEvents([bile])
        writePreference(
          storedPreference("goals", "seasonFit"),
          "legendaryEvent"
        )
        const user = userEvent.setup()
        renderPage()
        await vi.waitFor(() =>
          expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
        )

        await user.click(screen.getByTestId("goals-season-fit"))
        const option = await screen.findByRole("option", {
          name: /Next Legendary Event/,
        })
        expect(option).toHaveAttribute("aria-disabled", "true")
        expect(option).toHaveTextContent("Not announced yet")
        expect(fitOf(goalB.goalId)).toBeNull()
        expect(screen.queryByTestId("goals-season-cutoff")).toBeNull()
      })
    })

    describe("in a project targeting a Legendary Event", () => {
      // Uthar's run 3 runs Nov 27 to Dec 4; goal-b is done Nov 30, so it finishes during the run.
      const uthar = {
        id: "votanUthar",
        name: "Uthar",
        eventStageStartDatesUtc: [
          "2026-03-08T00:00:00Z",
          "2026-10-04T00:00:00Z",
          "2026-11-27T00:00:00Z",
        ],
      }

      beforeEach(async () => {
        await seedGameCatalog({
          "event-definitions": seasonDefinitions,
          "events-calendar": {},
          lres: [uthar],
        })
        listProjects.mockResolvedValue({
          projects: [
            overviewProject,
            {
              ...otherProject,
              target: {
                kind: "legendaryEvent",
                eventId: "votanUthar",
                run: null,
                points: null,
              },
            },
          ],
        })
        writePreference(storedPreference("goals", "seasonFit"), "battlePass")
      })

      it("defaults Season fit to the project deadline and keeps the stored choice elsewhere", async () => {
        const view = renderPage("/plan/goals?project=proj-2")

        const header = await screen.findByTestId("goals-deadline-fit")
        await vi.waitFor(() =>
          expect(header).toHaveTextContent(
            "runs Nov 27 – Dec 4 · 0 of 1 fit · 1 during the event"
          )
        )
        expect(screen.getByTestId("goals-season-fit")).toHaveTextContent(
          "Project deadline"
        )
        expect(screen.getByTestId("goal-deadline-fit")).toHaveTextContent(
          "During event"
        )
        expect(fitOf(goalB.goalId)).toBe("1")
        expect(
          screen.getByTestId("goals-season-cutoff").nextElementSibling
        ).toHaveAttribute("data-goal-id", goalB.goalId)

        view.unmount()
        renderPage()
        await vi.waitFor(() => expect(fitOf(goalB.goalId)).toBe("1"))
        expect(screen.queryByTestId("goals-deadline-fit")).toBeNull()
        expect(screen.getByTestId("goals-season-fit")).toHaveTextContent(
          "Battle Pass"
        )
      })

      it("switches the targeted scope to Off or a season from the Season fit select", async () => {
        const user = userEvent.setup()
        const view = renderPage("/plan/goals?project=proj-2")
        await screen.findByTestId("goals-deadline-fit")

        await user.click(screen.getByTestId("goals-season-fit"))
        await user.click(
          await screen.findByRole("option", { name: "No season fit" })
        )
        expect(screen.queryByTestId("goals-deadline-fit")).toBeNull()
        expect(screen.queryByTestId("goal-deadline-fit")).toBeNull()
        expect(screen.queryByTestId("goals-season-cutoff")).toBeNull()

        await user.click(screen.getByTestId("goals-season-fit"))
        await user.click(
          await screen.findByRole("option", { name: "Battle Pass" })
        )
        await vi.waitFor(() => expect(fitOf(goalB.goalId)).toBe("1"))
        expect(screen.queryByTestId("goals-deadline-fit")).toBeNull()

        // The choice sticks for targeted scopes; the unscoped choice is untouched.
        view.unmount()
        writePreference(storedPreference("goals", "seasonFit"), "off")
        const again = renderPage("/plan/goals?project=proj-2")
        await vi.waitFor(() => expect(fitOf(goalB.goalId)).toBe("1"))
        expect(screen.queryByTestId("goals-deadline-fit")).toBeNull()
        again.unmount()
        renderPage()
        await screen.findByTestId("goals-list-table")
        expect(screen.getByTestId("goals-season-fit")).toHaveTextContent(
          "No season fit"
        )
      })

      it("keeps Season fit in an untargeted project", async () => {
        renderPage("/plan/goals?project=proj-1")

        await vi.waitFor(() => expect(fitOf(activeGoal.goalId)).toBe("0"))
        expect(screen.queryByTestId("goals-deadline-fit")).toBeNull()
        expect(screen.getByTestId("goals-season-fit")).toBeInTheDocument()
      })
    })
  })

  describe("URL state", () => {
    const search = () => screen.getByTestId("location-search").textContent
    const back = () => fireEvent.click(screen.getByTestId("history-back"))

    it("keeps the status and Type filters across a reload", async () => {
      listGoals.mockResolvedValue({
        goals: [activeGoal, { ...pausedGoal, goalType: "Ability" }],
      })
      const user = userEvent.setup()
      const view = renderPage()
      await screen.findByTestId("goals-list-table")

      await user.click(screen.getByTestId("goals-status-filter"))
      await user.click(await screen.findByRole("option", { name: /^Paused/ }))
      await user.click(screen.getByTestId("goals-type-filter"))
      await user.click(await screen.findByRole("option", { name: "Ability" }))
      const params = new URLSearchParams(search())
      expect(params.get("status")).toBe("paused")
      expect(params.get("type")).toBe("Ability")
      view.unmount()

      renderPage(`/plan/goals?${params}`)
      await screen.findByTestId("goals-list-table")
      expect(screen.getByTestId("goals-status-filter")).toHaveTextContent(
        /^Paused/
      )
      expect(
        document.getElementById("goals-type-filter-value")
      ).toHaveTextContent("Ability")
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
      expect(
        screen.getByTestId(`goal-row-menu-${pausedGoal.goalId}`)
      ).toBeInTheDocument()
    })

    it("opens a shared project and status link with both applied", async () => {
      const pausedB = { ...pausedGoal, goalId: "goal-p2", entityId: "hero2" }
      listGoals.mockResolvedValue({ goals: [activeGoal, goalB, pausedB] })
      listProjects.mockResolvedValue({
        projects: [overviewProject, otherProject],
      })
      membership = {
        "proj-1": [activeGoal.goalId],
        "proj-2": [goalB.goalId, pausedB.goalId],
      }
      renderPage("/plan/goals?project=proj-2&status=paused")

      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
      )
      expect(screen.getByTestId("goal-row")).toHaveAttribute(
        "data-goal-id",
        pausedB.goalId
      )
      expect(screen.getByTestId("goals-status-filter")).toHaveTextContent(
        /^Paused/
      )
      expect(scopeSelect()).toHaveTextContent("Event Prep")
    })

    it("adds no history entry per filter change, so Back leaves the page", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal, pausedGoal] })
      const user = userEvent.setup()
      renderPage()
      await screen.findByTestId("goals-list-table")

      await user.click(screen.getByTestId("goals-status-filter"))
      await user.click(await screen.findByRole("option", { name: /^Paused/ }))
      await user.click(screen.getByTestId("goals-status-filter"))
      await user.click(await screen.findByRole("option", { name: /^Active/ }))
      expect(search()).toBe("?status=active")

      back()
      expect(screen.getByTestId("location-path")).toHaveTextContent("/home")
    })

    it("falls back to the defaults and drops unknown filter values from the URL", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal, pausedGoal] })
      renderPage("/plan/goals?status=nope&type=nope")

      await screen.findByTestId("goals-list-table")
      expect(screen.getByTestId("goals-status-filter")).toHaveTextContent(
        /^All statuses/
      )
      expect(
        document.getElementById("goals-type-filter-value")
      ).toHaveTextContent("All goal types")
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      await vi.waitFor(() => expect(search()).toBe(""))
    })

    it("uses the defaults on a fresh load without parameters", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal] })
      renderPage()

      await screen.findByTestId("goals-list-table")
      expect(screen.getByTestId("goals-status-filter")).toHaveTextContent(
        /^All statuses/
      )
      expect(
        document.getElementById("goals-type-filter-value")
      ).toHaveTextContent("All goal types")
      expect(search()).toBe("")
    })

    async function openEdit(goalId: string) {
      const user = userEvent.setup()
      await user.click(
        await screen.findByTestId(`goal-row-actions-trigger-${goalId}`)
      )
      await user.click(await screen.findByTestId(`goal-row-edit-${goalId}`))
      await screen.findByTestId("goal-edit-dialog")
    }

    it.each([
      ["Back", back],
      [
        "its close control",
        () => fireEvent.click(screen.getByTestId("goal-edit-close")),
      ],
    ])(
      "pushes ?goal= on Edit and %s closes the dialog keeping the other params",
      async (_, close) => {
        listGoals.mockResolvedValue({ goals: [activeGoal, pausedGoal] })
        renderPage("/plan/goals?status=paused")

        await openEdit(pausedGoal.goalId)
        expect(search()).toBe(`?status=paused&goal=${pausedGoal.goalId}`)

        close()
        await vi.waitFor(() =>
          expect(screen.queryByTestId("goal-edit-dialog")).toBeNull()
        )
        expect(screen.getByTestId("location-path")).toHaveTextContent(
          "/plan/goals"
        )
        expect(search()).toBe("?status=paused")
      }
    )

    it("reopens the dialog from ?goal= once the list has loaded, and its close control stays on the page", async () => {
      // Both the list and the archived (cascade) read wait on the same release.
      const pending: (() => void)[] = []
      const releaseGoals = () => pending.forEach((release) => release())
      listGoals.mockImplementation(
        () =>
          new Promise((resolve) => {
            pending.push(() => resolve({ goals: [activeGoal] }))
          })
      )
      renderPage(`/plan/goals?goal=${activeGoal.goalId}`)

      await vi.waitFor(() => expect(listGoals).toHaveBeenCalled())
      expect(screen.queryByTestId("goal-edit-dialog")).toBeNull()
      expect(search()).toBe(`?goal=${activeGoal.goalId}`)

      await act(async () => releaseGoals())
      expect(await screen.findByTestId("goal-edit-dialog")).toHaveTextContent(
        activeGoal.goalId
      )

      // Restored, not pushed by this page: closing replaces the param away instead of going Back.
      fireEvent.click(screen.getByTestId("goal-edit-close"))
      await vi.waitFor(() =>
        expect(screen.queryByTestId("goal-edit-dialog")).toBeNull()
      )
      expect(screen.getByTestId("location-path")).toHaveTextContent(
        "/plan/goals"
      )
      expect(search()).toBe("")
      back()
      expect(screen.getByTestId("location-path")).toHaveTextContent("/home")
    })

    it("opens nothing for an unknown ?goal= and drops it from the URL", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal] })
      renderPage("/plan/goals?goal=not-a-goal")

      await screen.findByTestId("goals-list-table")
      expect(screen.getAllByTestId("goal-row")).toHaveLength(1)
      await vi.waitFor(() => expect(search()).toBe(""))
      expect(screen.queryByTestId("goal-edit-dialog")).toBeNull()
    })
  })
})

describe("GoalsPage bulk actions", () => {
  const goalB = { ...activeGoal, goalId: "goal-b", entityId: "hero1" }
  const pausedB = { ...pausedGoal, goalId: "goal-p", entityId: "hero1" }

  beforeEach(async () => {
    listGoals.mockReset()
    listProjects.mockReset()
    membership = {}
    listProjects.mockResolvedValue({ projects: [] })
    setTestAuth({ authenticated: true })
    await seedGameCatalog({ characters: catalogCharacters })
    updateGoalsStatus
      .mockReset()
      .mockResolvedValue({ goals: [], orderRevision: 0 })
    deleteGoal.mockReset().mockResolvedValue({})
    mobile.value = false
    onLaunch.mockReset()
    insightsResult.value = insightsResult.emptyResult
    writePreference(storedPreference("goals", "view"), "Table")
    listGoals.mockResolvedValue({
      goals: [
        { ...activeGoal, globalPriority: 1 },
        { ...goalB, globalPriority: 2 },
        { ...pausedB, globalPriority: 3 },
      ],
    })
  })

  /** Starts select mode from the toolbar's Select goals when it is not on yet. */
  const startSelect = async (user: ReturnType<typeof userEvent.setup>) => {
    const start = screen.queryByTestId("goals-select-toggle")
    if (start) await user.click(start)
  }
  const select = async (
    user: ReturnType<typeof userEvent.setup>,
    id: string
  ) => {
    await startSelect(user)
    await user.click(screen.getByTestId(`goal-row-select-${id}`))
  }
  /** The top select bar's select-all checkbox. */
  const selectAll = async (user: ReturnType<typeof userEvent.setup>) => {
    await startSelect(user)
    await user.click(screen.getByTestId("goals-select-all"))
  }

  it("lays out the toolbar slots: Find, View, then Create goal", async () => {
    renderPage()
    await screen.findByTestId("goals-list-table")

    const toolbar = screen.getByTestId("goals-toolbar")
    const slot = (name: string) =>
      toolbar.querySelector(`[data-slot="page-toolbar-${name}"]`) as HTMLElement
    expect(slot("find")).toContainElement(
      screen.getByTestId("goals-status-filter")
    )
    expect(slot("find")).toContainElement(
      screen.getByTestId("goals-type-filter")
    )
    expect(slot("view")).toContainElement(
      screen.getByTestId("goals-view-toggle")
    )
    expect(slot("view")).toContainElement(screen.getByTestId("goals-group-by"))
    expect(slot("actions")).toContainElement(
      screen.getByTestId("goals-create-goal")
    )
    expect(
      slot("find").compareDocumentPosition(slot("actions")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("keeps the desktop table's checkboxes up without a select mode, select-all in the header, and shows the bar from the first pick", async () => {
    const user = userEvent.setup()
    renderPage()
    const table = await screen.findByTestId("goals-list-table")

    expect(screen.queryByTestId("goals-select-toggle")).toBeNull()
    expect(screen.queryByTestId("goals-select-bar")).toBeNull()
    expect(within(table).getByTestId("goals-select-all")).not.toBeChecked()
    expect(screen.getByTestId("goal-row-select-goal-p")).not.toBeChecked()

    await select(user, "goal-p")
    const bar = screen.getByTestId("goals-select-bar")
    expect(bar).toHaveAttribute("data-placement", "top")
    expect(bar).toContainElement(screen.getByTestId("goals-bulk-actions"))
    expect(within(bar).queryByTestId("goals-select-all")).toBeNull()
    expect(screen.queryByTestId("goals-select-menu")).toBeNull()
    expect(screen.queryByTestId("goals-select-done")).toBeNull()
    expect(screen.getByTestId("goals-select-count")).toHaveTextContent(
      "1 selected"
    )
    expect(screen.getByTestId("goals-bulk-pause")).toBeDisabled()
    expect(screen.getByTestId("goals-bulk-resume")).toBeEnabled()
    expect(screen.getByTestId("goals-bulk-delete")).toBeEnabled()
    expect(within(table).getByTestId("goals-select-all")).toHaveAttribute(
      "data-state",
      "indeterminate"
    )
  })

  it("clears the table selection from Clear selection and from Escape", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")

    await select(user, "goal-1")
    await user.click(screen.getByTestId("goals-select-clear"))
    expect(screen.getByTestId("goal-row-select-goal-1")).not.toBeChecked()
    expect(screen.queryByTestId("goals-select-bar")).toBeNull()

    await select(user, "goal-1")
    await user.keyboard("{Escape}")
    expect(screen.getByTestId("goal-row-select-goal-1")).not.toBeChecked()
  })

  it("selects a range with Shift-click from the last ticked goal", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")

    await select(user, "goal-1")
    await user.keyboard("{Shift>}")
    await user.click(screen.getByTestId("goal-row-select-goal-p"))
    await user.keyboard("{/Shift}")

    for (const id of ["goal-1", "goal-b", "goal-p"])
      expect(screen.getByTestId(`goal-row-select-${id}`)).toBeChecked()
  })

  it("bulk pause acts on the selected active goals only, then clears the selection", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")

    await selectAll(user)
    await user.click(screen.getByTestId("goals-bulk-pause"))

    // One atomic request for every selected active goal.
    await vi.waitFor(() =>
      expect(updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["goal-1", "goal-b"],
        status: "Paused",
      })
    )
    await vi.waitFor(() =>
      expect(screen.getByTestId("goals-select-all")).not.toBeChecked()
    )
  })

  it("bulk pause acts on goals selected from their cards in Cards view", async () => {
    writePreference(storedPreference("goals", "view"), "Cards")
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-cards")

    await select(user, "goal-1")
    await select(user, "goal-b")
    await user.click(screen.getByTestId("goals-bulk-pause"))

    await vi.waitFor(() =>
      expect(updateGoalsStatus).toHaveBeenCalledExactlyOnceWith({
        goalIds: ["goal-1", "goal-b"],
        status: "Paused",
      })
    )
  })

  it("selects every visible goal from the top bar's select-all in Cards view, ending with Stop selecting", async () => {
    writePreference(storedPreference("goals", "view"), "Cards")
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-cards")

    expect(screen.queryByTestId("goals-select-bar")).toBeNull()
    await startSelect(user)
    // The bar and its actions show at once, disabled until a goal is picked.
    const bar = screen.getByTestId("goals-select-bar")
    expect(bar).toHaveAttribute("data-placement", "top")
    expect(within(bar).getByTestId("goals-select-count")).toHaveTextContent(
      "0 selected"
    )
    expect(within(bar).getByTestId("goals-bulk-delete")).toBeDisabled()
    expect(within(bar).getByTestId("goals-select-clear")).toBeDisabled()
    expect(within(bar).queryByTestId("goals-select-menu")).toBeNull()
    await user.click(within(bar).getByTestId("goals-select-all"))

    for (const id of ["goal-1", "goal-b", "goal-p"])
      expect(screen.getByTestId(`goal-row-select-${id}`)).toBeChecked()
    expect(screen.getByTestId("goals-bulk-delete")).toBeEnabled()

    await user.click(screen.getByTestId("goals-select-done"))
    expect(screen.queryByTestId("goals-select-bar")).toBeNull()
    expect(screen.queryByTestId("goal-row-select-goal-1")).toBeNull()
  })

  it("clears the selection when the status filter changes", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")
    await select(user, "goal-p")
    expect(screen.getByTestId("goals-bulk-delete")).toBeEnabled()

    await user.click(screen.getByTestId("goals-status-filter"))
    await user.click(await screen.findByRole("option", { name: /^Paused/ }))

    await vi.waitFor(() =>
      expect(screen.queryByTestId("goals-bulk-actions")).toBeNull()
    )
    expect(screen.getByTestId("goal-row-select-goal-p")).not.toBeChecked()
  })

  it("confirms bulk delete once, removes the rows before the requests resolve and empties the selection; cancel keeps it", async () => {
    deleteGoal.mockReturnValue(new Promise(() => undefined))
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")
    await selectAll(user)

    await user.click(screen.getByTestId("goals-bulk-delete"))
    expect(await screen.findByTestId("delete-goal-dialog")).toBeInTheDocument()
    await user.click(screen.getByText("Cancel"))
    expect(deleteGoal).not.toHaveBeenCalled()
    expect(screen.getByTestId("goal-row-select-goal-1")).toBeChecked()

    await user.click(screen.getByTestId("goals-bulk-delete"))
    await user.click(await screen.findByTestId("delete-goal-confirm"))

    await vi.waitFor(() =>
      expect(screen.queryAllByTestId("goal-row")).toHaveLength(0)
    )
    // No roster was ever synced, so the page can't say whether the goal was reached.
    expect(deleteGoal).toHaveBeenCalledWith("goal-1", {
      attainment: "Unknown",
      source: "Bulk",
    })
  })

  it("reports each goal's own attainment when a bulk delete mixes reached and unreached goals", async () => {
    await seedPlayerData({ characters: [ownedHero()] })
    const reachedGoal = {
      ...activeGoal,
      goalId: "goal-reached",
      globalPriority: 2,
      config: { rank: { ...activeGoal.config.rank, end: 0 } },
    }
    listGoals.mockResolvedValue({
      goals: [{ ...activeGoal, globalPriority: 1 }, reachedGoal],
    })
    const user = userEvent.setup()
    renderPage("/plan/goals?status=all")
    await vi.waitFor(() =>
      expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
    )
    await selectAll(user)

    await user.click(screen.getByTestId("goals-bulk-delete"))
    await user.click(await screen.findByTestId("delete-goal-confirm"))

    await vi.waitFor(() => expect(deleteGoal).toHaveBeenCalledTimes(2))
    expect(deleteGoal.mock.calls).toEqual([
      ["goal-1", { attainment: "NotReached", source: "Bulk" }],
      ["goal-reached", { attainment: "Reached", source: "Bulk" }],
    ])
  })

  it("adds the selection to the chosen project keeping existing memberships", async () => {
    listProjects.mockResolvedValue({
      projects: [overviewProject, otherProject],
    })
    membership = { "proj-1": [activeGoal.goalId] }
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getByTestId("goal-row-menu-goal-1")).toBeInTheDocument()
    )
    await select(user, "goal-1")

    await user.click(screen.getByTestId("goals-bulk-addToProject"))
    await user.click(await screen.findByTestId("project-picker-option-proj-2"))
    await user.click(screen.getByTestId("project-picker-confirm"))

    await vi.waitFor(() =>
      expect(updateProjectGoals).toHaveBeenCalledExactlyOnceWith("proj-2", {
        goals: [{ goalId: "goal-1" }],
        expectedGoalIds: [],
      })
    )
  })

  it("adds the selection to every checked project, one request each", async () => {
    listProjects.mockResolvedValue({
      projects: [overviewProject, otherProject],
    })
    membership = {}
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")
    await vi.waitFor(() =>
      expect(screen.getByTestId("goal-row-menu-goal-1")).toBeInTheDocument()
    )
    await select(user, "goal-1")

    await user.click(screen.getByTestId("goals-bulk-addToProject"))
    expect(screen.getByTestId("project-picker-confirm")).toBeDisabled()
    await user.click(await screen.findByTestId("project-picker-option-proj-1"))
    await user.click(screen.getByTestId("project-picker-option-proj-2"))
    await user.click(screen.getByTestId("project-picker-confirm"))

    await vi.waitFor(() => expect(updateProjectGoals).toHaveBeenCalledTimes(2))
    expect(updateProjectGoals).toHaveBeenNthCalledWith(1, "proj-1", {
      goals: [{ goalId: "goal-1" }],
      expectedGoalIds: [],
    })
    expect(updateProjectGoals).toHaveBeenNthCalledWith(2, "proj-2", {
      goals: [{ goalId: "goal-1" }],
      expectedGoalIds: [],
    })
  })

  describe("scoped to a project", () => {
    /** proj-1 holds goal-1 (its only project) and goal-b, which is also in proj-2. */
    function scopedMemberships() {
      listProjects.mockResolvedValue({
        projects: [overviewProject, otherProject],
      })
      membership = {
        "proj-1": [activeGoal.goalId, goalB.goalId],
        "proj-2": [goalB.goalId],
      }
      updateProjectGoals.mockReset().mockResolvedValue({ goals: [] })
    }

    it("offers no project removal when the page is not scoped", async () => {
      scopedMemberships()
      const user = userEvent.setup()
      renderPage()
      await screen.findByTestId("goals-list-table")
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(3)
      )

      expect(screen.queryByTestId("goals-bulk-removeFromProject")).toBeNull()
      await user.click(screen.getByTestId("goal-row-actions-trigger-goal-b"))
      await screen.findByTestId("goal-row-delete-goal-b")
      expect(
        screen.queryByTestId("goal-row-remove-from-project-goal-b")
      ).toBeNull()
    })

    it("removes a row with another project straight from its menu", async () => {
      scopedMemberships()
      const user = userEvent.setup()
      renderPage("/plan/goals?project=proj-1")
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )

      await user.click(screen.getByTestId("goal-row-actions-trigger-goal-b"))
      const item = await screen.findByTestId(
        "goal-row-remove-from-project-goal-b"
      )
      expect(item).toHaveTextContent("Remove from this project")
      await user.click(item)

      await vi.waitFor(() =>
        expect(updateProjectGoals).toHaveBeenCalledExactlyOnceWith("proj-1", {
          goals: [{ goalId: "goal-1" }],
          expectedGoalIds: ["goal-1", "goal-b"],
        })
      )
      expect(screen.queryByTestId("project-picker-dialog")).toBeNull()
    })

    it("asks where to move a row whose only project is the scoped one", async () => {
      scopedMemberships()
      const user = userEvent.setup()
      renderPage("/plan/goals?project=proj-1")
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )

      await user.click(screen.getByTestId("goal-row-actions-trigger-goal-1"))
      const item = await screen.findByTestId(
        "goal-row-remove-from-project-goal-1"
      )
      expect(item).toHaveTextContent("Move to project")
      await user.click(item)
      await user.click(
        await screen.findByTestId("project-picker-option-proj-2")
      )

      await vi.waitFor(() =>
        expect(updateProjectGoals).toHaveBeenCalledTimes(2)
      )
      expect(updateProjectGoals).toHaveBeenNthCalledWith(1, "proj-2", {
        goals: [{ goalId: "goal-b" }, { goalId: "goal-1" }],
        expectedGoalIds: ["goal-b"],
      })
      expect(updateProjectGoals).toHaveBeenNthCalledWith(2, "proj-1", {
        goals: [{ goalId: "goal-b" }],
        expectedGoalIds: ["goal-1", "goal-b"],
      })
    })

    it("bulk-removes the selection, moving only the goals with no other project", async () => {
      scopedMemberships()
      const user = userEvent.setup()
      renderPage("/plan/goals?project=proj-1")
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )
      await select(user, "goal-1")
      await select(user, "goal-b")

      await user.click(screen.getByTestId("goals-bulk-removeFromProject"))
      await user.click(
        await screen.findByTestId("project-picker-option-proj-2")
      )

      await vi.waitFor(() =>
        expect(updateProjectGoals).toHaveBeenCalledTimes(2)
      )
      expect(updateProjectGoals).toHaveBeenNthCalledWith(1, "proj-2", {
        goals: [{ goalId: "goal-b" }, { goalId: "goal-1" }],
        expectedGoalIds: ["goal-b"],
      })
      expect(updateProjectGoals).toHaveBeenNthCalledWith(2, "proj-1", {
        goals: [],
        expectedGoalIds: ["goal-1", "goal-b"],
      })
      // Both goals left the scoped project, so their rows leave its list.
      await vi.waitFor(() =>
        expect(screen.queryAllByTestId("goal-row")).toHaveLength(0)
      )
    })

    it("names removal as the alternative in the delete confirmation", async () => {
      scopedMemberships()
      const user = userEvent.setup()
      renderPage("/plan/goals?project=proj-1")
      await vi.waitFor(() =>
        expect(screen.getAllByTestId("goal-row")).toHaveLength(2)
      )

      await user.click(screen.getByTestId("goal-row-actions-trigger-goal-b"))
      await user.click(await screen.findByTestId("goal-row-delete-goal-b"))

      expect(
        await screen.findByTestId("delete-goal-project-alternative")
      ).toHaveTextContent(
        "To take it out of My Goals only, cancel and use “Remove from this project” instead."
      )
    })
  })

  it("opens project creation instead of a picker when there is no project", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId("goals-list-table")
    await select(user, "goal-1")

    await user.click(screen.getByTestId("goals-bulk-addToProject"))

    expect(await screen.findByTestId("manage-projects-sheet")).toBeVisible()
    expect(screen.queryByTestId("project-picker-dialog")).toBeNull()
  })

  describe("on mobile", () => {
    beforeEach(() => {
      mobile.value = true
      writePreference(storedPreference("goals", "view"), "Cards")
    })

    it("enters select mode with a bar showing zero selected and disabled actions, and Stop selecting clears it", async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByTestId("goals-list-cards")

      await user.click(screen.getByTestId("goals-select-toggle"))
      const bar = await screen.findByTestId("goals-select-bar")
      expect(within(bar).getByTestId("goals-select-count")).toHaveTextContent(
        "0 selected"
      )
      expect(screen.getByTestId("goals-bulk-delete")).toBeDisabled()

      await user.click(screen.getByTestId("goal-row-select-goal-1"))
      expect(screen.getByTestId("goals-bulk-delete")).toBeEnabled()

      await user.click(screen.getByTestId("goals-select-done"))
      expect(screen.queryByTestId("goals-select-bar")).toBeNull()
      expect(screen.queryByTestId("goal-row-select-goal-1")).toBeNull()
    })

    it("leaves select mode when reorder mode is entered", async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByTestId("goals-list-cards")
      await user.click(screen.getByTestId("goals-select-toggle"))
      await screen.findByTestId("goals-select-bar")

      await user.click(screen.getByTestId("goals-mobile-reorder-toggle"))

      expect(screen.queryByTestId("goals-select-bar")).toBeNull()
      expect(screen.getByTestId("mobile-reorder-bar")).toBeInTheDocument()
    })
  })
})

describe("GoalsPage Goals view", () => {
  beforeEach(async () => {
    listGoals.mockReset()
    listProjects.mockReset()
    membership = {}
    listProjects.mockResolvedValue({ projects: [] })
    setTestAuth({ authenticated: true })
    await seedGameCatalog({ characters: catalogCharacters })
    mobile.value = false
    insightsResult.value = insightsResult.emptyResult
    writePreference(storedPreference("goals", "view"), "Cards")
  })

  it("opens in the cards grid with Cards pressed", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    renderPage()

    expect(await screen.findByTestId("goals-list-cards")).toBeInTheDocument()
    expect(screen.queryByTestId("goals-list-table")).not.toBeInTheDocument()
    expect(
      screen
        .getByTestId("goals-toolbar")
        .querySelector('[data-slot="page-toolbar-view"]')
    ).toContainElement(screen.getByTestId("goals-view-toggle"))
    expect(screen.getByTestId("goals-view-cards")).toHaveAttribute(
      "data-state",
      "on"
    )
  })

  it("renders the table for a stored Table view", async () => {
    writePreference(storedPreference("goals", "view"), "Table")
    listGoals.mockResolvedValue({ goals: [activeGoal] })
    renderPage()

    expect(await screen.findByTestId("goals-list-table")).toBeInTheDocument()
    expect(screen.queryByTestId("goals-list-cards")).not.toBeInTheDocument()
  })

  it("switches to the table at once and stores the choice on this device, keeping the selection", async () => {
    listGoals.mockResolvedValue({ goals: [activeGoal, pausedGoal] })
    const user = userEvent.setup()
    renderPage()

    await screen.findByTestId("goals-list-cards")
    await user.click(screen.getByTestId("goals-select-toggle"))
    await user.click(
      await screen.findByTestId(`goal-row-select-${activeGoal.goalId}`)
    )
    await user.click(screen.getByTestId("goals-view-table"))

    expect(await screen.findByTestId("goals-list-table")).toBeInTheDocument()
    expect(readPreference(storedPreference("goals", "view"))).toBe("Table")
    expect(
      screen.getByTestId(`goal-row-select-${activeGoal.goalId}`)
    ).toBeChecked()
    expect(
      screen.getByTestId(`goal-row-select-${pausedGoal.goalId}`)
    ).not.toBeChecked()
  })

  it.each(["Cards", "Table"] as const)(
    "finds every desktop tour target in %s view",
    async (view) => {
      writePreference(storedPreference("goals", "view"), view)
      listGoals.mockResolvedValue({
        goals: [
          { ...activeGoal, globalPriority: 1 },
          { ...pausedGoal, globalPriority: 2 },
        ],
      })
      renderPage()
      await screen.findByTestId(
        view === "Cards" ? "goals-list-cards" : "goals-list-table"
      )

      for (const id of [
        "goals-project-scope",
        "goals-status-filter",
        "goals-type-filter",
        "goals-season-fit",
        "goals-view-toggle",
        view === "Cards" ? "goals-select-toggle" : "goals-select-all",
        "goals-create-goal",
        "goals-planning-settings",
        "goals-page",
      ])
        expect(screen.getByTestId(id)).toBeInTheDocument()
      expect(
        screen.getAllByTestId("goal-row-drag-handle").length
      ).toBeGreaterThan(0)
    }
  )

  describe("on mobile", () => {
    beforeEach(() => {
      mobile.value = true
    })

    it("opens in cards with the toggle in the View sheet", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal] })
      const user = userEvent.setup()
      renderPage()

      expect(await screen.findByTestId("goals-list-cards")).toBeInTheDocument()
      expect(screen.queryByTestId("goals-view-toggle")).toBeNull()
      await user.click(screen.getByTestId("goals-view-options"))
      expect(
        within(
          screen.getByRole("dialog", { name: "View options" })
        ).getByTestId("goals-view-toggle")
      ).toBeInTheDocument()
    })

    it("switches to the table and restores it from this device", async () => {
      listGoals.mockResolvedValue({ goals: [activeGoal] })
      const user = userEvent.setup()
      const first = renderPage()

      await screen.findByTestId("goals-list-cards")
      await user.click(screen.getByTestId("goals-view-options"))
      await user.click(screen.getByTestId("goals-view-table"))
      expect(await screen.findByTestId("goals-list-table")).toBeInTheDocument()

      first.unmount()
      renderPage()
      expect(await screen.findByTestId("goals-list-table")).toBeInTheDocument()
    })

    it("offers no drag handle or checkbox in the table until select mode", async () => {
      writePreference(storedPreference("goals", "view"), "Table")
      listGoals.mockResolvedValue({ goals: [activeGoal] })
      const user = userEvent.setup()
      renderPage()

      await screen.findByTestId("goals-list-table")
      expect(
        screen.queryByTestId("goal-row-drag-handle")
      ).not.toBeInTheDocument()
      expect(screen.queryByTestId("goals-select-all")).not.toBeInTheDocument()
      expect(
        screen.queryByTestId(`goal-row-select-${activeGoal.goalId}`)
      ).not.toBeInTheDocument()

      await user.click(screen.getByTestId("goals-select-toggle"))

      expect(
        await screen.findByTestId(`goal-row-select-${activeGoal.goalId}`)
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId("goal-row-drag-handle")
      ).not.toBeInTheDocument()
    })

    it("uses the collapsed reorder cards in reorder mode from the table", async () => {
      writePreference(storedPreference("goals", "view"), "Table")
      listGoals.mockResolvedValue({
        goals: [
          { ...activeGoal, globalPriority: 1 },
          { ...pausedGoal, globalPriority: 2 },
        ],
      })
      const user = userEvent.setup()
      renderPage()

      await screen.findByTestId("goals-list-table")
      await user.click(screen.getByTestId("goals-mobile-reorder-toggle"))

      expect(
        await screen.findByTestId("goals-list-reorder-cards")
      ).toBeInTheDocument()
      expect(screen.queryByTestId("goals-list-table")).not.toBeInTheDocument()
      // The list ignores the view in this mode, so switching it can't look like it worked.
      await user.click(screen.getByTestId("goals-view-options"))
      expect(screen.getByTestId("goals-view-cards")).toBeDisabled()
      expect(screen.getByTestId("goals-view-table")).toBeDisabled()
    })
  })
})
