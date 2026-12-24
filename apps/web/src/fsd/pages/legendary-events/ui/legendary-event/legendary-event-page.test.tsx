import { toast } from "@workspace/ui/lib/toast"
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router"
import type { i18n as I18n } from "i18next"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { catalogManifestMetadataKey } from "@workspace/game-catalog"
import { replaceGameCatalogDataset } from "@workspace/game-catalog/testing"
import { playerDataManifestMetadataKey } from "@workspace/player-data"
import { replacePlayerDataChunk } from "@workspace/player-data/testing"

import { CreateGoalLauncherContext } from "@/entities/goal"
import { required, storedPreference, writePreference } from "@/shared/lib"
import { setTestAuth } from "@/test/auth"
import { spyOnIndexedDbReads } from "@/test/fixtures/indexeddb-failure"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import {
  utharRun1Record,
  utharRun1Snapshot,
} from "@/test/fixtures/legendary-event-run-records"
import { lysanderEvent, utharEvent } from "@/test/fixtures/legendary-events"
import {
  lysanderBattleNpcs,
  lysanderBattles,
} from "@/test/fixtures/lysander-battles"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, fireEvent, render, screen, waitFor, within } from "@/test/render"
import {
  resetTestDatabases,
  seedGameCatalog,
  seedPlayerData,
} from "@/test/seed"
import { setViewportWidth } from "@/test/viewport"

import { LegendaryEventPage } from "./legendary-event-page"

const events = [
  lysanderEvent,
  utharEvent,
  {
    ...lysanderEvent,
    id: "archivedLysander",
    eventStageStartDatesUtc: [
      "2025-05-04T00:00:00Z",
      "2025-09-07T00:00:00Z",
      "2026-01-01T00:00:00Z",
    ],
  },
]
const tour = vi.hoisted(() => ({ steps: undefined as unknown }))
// Dante owned, everyone else locked; no synced entry for any event unless a test seeds one.
const roster = [
  {
    unitId: "bloodDante",
    rank: "Diamond1",
    progressionIndex: "Legendary:RedFiveStars",
  },
]
/** Seeds the catalog the page reads: the events (unless `lres` is false), every character, the
 *  battles' enemies, and the served `lre-battles` (none unless given). With the events it also
 *  completes the first sync, without a served `unit-power` dataset (no clear estimate shows). */
async function seedCatalog({
  lres = true,
  battles = [] as unknown[],
}: { lres?: boolean; battles?: unknown[] } = {}) {
  await seedGameCatalog({
    ...(lres ? { lres: events } : {}),
    characters: legendaryEventCharacters,
    npcs: lysanderBattleNpcs,
    "lre-battles": battles,
  })
  if (!lres) return
  // A real sync writes the manifest row last; the dataset writer stores whichever row it is handed.
  await replaceGameCatalogDataset("unit-power", [], {
    key: catalogManifestMetadataKey,
    hash: "manifest-test",
    catalogVersion: "test",
    gameVersion: "test",
    schemaHash: "test",
    updatedAt: "2026-01-01T00:00:00Z",
  })
}
const seedProgress = (progress: unknown) =>
  seedPlayerData({ "lre-progress": [progress] })
// The instant of the last sync: the manifest row a real sync writes last.
const seedSyncedAt = (syncedAt: string) =>
  replacePlayerDataChunk(
    "inventory",
    {},
    {
      key: playerDataManifestMetadataKey,
      hash: "manifest-test",
      schemaVersion: 1,
      updatedAt: syncedAt,
    }
  )
// A synced Lysander entry with Alpha's first battle cleared, so the lane tabs render the grid.
const lysanderProgress = {
  id: "astarLysander",
  alpha: {
    encounters: [
      { objectivesCleared: [0, 2], highScore: 31, encounterPoints: 31 },
    ],
  },
  beta: { encounters: [] },
  gamma: null,
}
// Signed in, with an empty plan per event (the Teams section's own states are covered in
// teams-section.test.tsx).
// The goal list is empty unless a test sets Active goals (summaries and details by goal id).
const goals = vi.hoisted(() => ({
  summaries: [] as unknown[],
  details: new Map<string, unknown>(),
}))
const launchCreateGoal = vi.hoisted(() => vi.fn())
const planApi = vi.hoisted(() => ({
  teams: [] as unknown[],
  put: vi.fn(),
}))
// The event's run records (newest first); `failRecords` makes the read fail.
const history = vi.hoisted(() => ({
  records: [] as unknown[],
  failRecords: false,
}))
const analytics = vi.hoisted(() => ({ capture: vi.fn() }))
// The run tab's sync line reads the app's sync status (LE audit 4, R3).
const sync = vi.hoisted(() => ({
  isSyncing: false,
  statusText: "Last synced 5 minutes ago",
  syncDisabled: false,
  syncNow: vi.fn(),
}))
vi.mock("@/features/player-data-sync", () => ({
  usePlayerDataSyncStatus: () => sync,
}))
vi.mock("@/shared/player-data-status", () => ({
  usePlayerDataStatus: () => ({ status: "ready" }),
}))
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: analytics.capture }),
}))
vi.mock("@/shared/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api")>()),
  apiClient: (await import("@/test/fake-api-client")).fakeApiClient(
    ({ method, path, params, body }) => {
      const eventId = params?.path?.eventId ?? ""
      switch (path) {
        case "/api/v1/goals":
          return { goals: goals.summaries, orderRevision: 0 }
        case "/api/v1/goals/{goalId}":
          return goals.details.get(params?.path?.goalId ?? "")
        case "/api/v1/legendary-event-plans/{eventId}/run-records":
          if (history.failRecords) throw new Error("run records unavailable")
          return { eventId, records: history.records, nextAfter: null }
        case "/api/v1/legendary-event-plans/{eventId}/run-records/{recordId}/roster":
          return utharRun1Snapshot
      }
      if (method === "PUT") return planApi.put({ path, params, body })
      return {
        eventId,
        revision: 0,
        catalogVersion: "1",
        notes: null,
        showPaidOptions: false,
        teams: planApi.teams,
        runs: [],
        annotations: [],
      }
    }
  ),
}))
// An Active Unlock goal for Cyrus, an Alpha unit the roster does not own.
function giveCyrusUnlockGoal() {
  goals.summaries = [
    {
      goalId: "goal-cyrus",
      entityId: "astarCyrus",
      entityType: "Character",
      goalType: "Unlock",
      status: "Active",
      globalPriority: 1,
    },
  ]
  goals.details.set("goal-cyrus", {
    goalId: "goal-cyrus",
    entityId: "astarCyrus",
    entityType: "Character",
    goalType: "Unlock",
    status: "Active",
    config: { rank: null, progression: null, ability: null },
  })
}
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => {
    tour.steps = steps
  },
}))

let i18n: I18n
let reads: ReturnType<typeof spyOnIndexedDbReads>

function Controls() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <span data-testid="current-path">{pathname}</span>
      <span data-testid="current-search">{search}</span>
      <button
        data-testid="back"
        onClick={() => void navigate(-1)}
        type="button"
      >
        Back
      </button>
      <button
        data-testid="open-uthar"
        onClick={() => void navigate("/legendary-events/votanUthar")}
        type="button"
      >
        Uthar
      </button>
      <button
        data-testid="open-lysander"
        onClick={() => void navigate("/legendary-events/astarLysander")}
        type="button"
      >
        Lysander
      </button>
    </>
  )
}

function renderPage(path: string) {
  return render(
    <MemoryRouter initialEntries={["/home", path]} initialIndex={1}>
      <Controls />
      <Routes>
        <Route element={<div data-testid="home" />} path="/home" />
        <Route element={<div data-testid="hub" />} path="/legendary-events" />
        <Route
          element={<LegendaryEventPage />}
          path="/legendary-events/:eventId/:tab?"
        />
      </Routes>
    </MemoryRouter>,
    {
      wrapper: ({ children }) => {
        const I18nWrapper = i18nWrapper(i18n)
        return (
          <CreateGoalLauncherContext.Provider value={launchCreateGoal}>
            <I18nWrapper>{children}</I18nWrapper>
          </CreateGoalLauncherContext.Provider>
        )
      },
    }
  )
}

const selectTab = (tab: string) => {
  const trigger = screen.getByTestId(`legendary-event-tab-${tab}`)
  // Radix tabs activate on mousedown.
  fireEvent.mouseDown(trigger, { button: 0 })
}
// Mobile's lane picker.
const pickLane = (lane: string) => {
  fireEvent.click(screen.getByTestId(`legendary-event-lane-pick-${lane}`))
}
// Desktop's lane toggles.
const laneSwitch = (lane: string) =>
  screen
    .getAllByTestId("legendary-event-lane-switch")
    .find((element) => element.dataset.lane === lane)!
const switchLane = (lane: string) => fireEvent.click(laneSwitch(lane))
// Each switch is its own act: a toggle reads the selection the previous one left.
const showOnlyLane = (lane: string) => {
  if (laneSwitch(lane).getAttribute("aria-pressed") !== "true") switchLane(lane)
  for (const other of ["alpha", "beta", "gamma"]) {
    if (
      other !== lane &&
      laneSwitch(other).getAttribute("aria-pressed") === "true"
    )
      switchLane(other)
  }
}
const selectedTab = () =>
  within(screen.getByTestId("legendary-event-tab-list")).getByRole("tab", {
    selected: true,
  })
const pickedLane = () =>
  within(screen.getByTestId("legendary-event-lane-picker")).getByRole("radio", {
    checked: true,
  })
// The Overview's lane summary renders once the event has loaded.
const overviewReady = () => screen.findAllByTestId("lane-summary-row")
// The run tab (an active event's default) shows its run status line once the event has loaded.
const runReady = () => screen.findAllByTestId("legendary-event-run-status")
// The Progress tab shows its grid once the event has loaded.
const progressReady = () => screen.findAllByTestId("progress-lane")
const lanesOf = (testId: string) =>
  screen.getAllByTestId(testId).map((element) => element.dataset.lane)
const lockedRows = () =>
  screen
    .getAllByTestId("leaderboard-row")
    .filter((row) => row.dataset.ownership === "locked")
// The leaderboard filters live in its Filters dialog: open it before reaching one, and close it
// before reaching the page behind it.
const openFilters = () => {
  if (!screen.queryByTestId("leaderboard-filters-panel"))
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }))
}
const closeFilters = () => {
  if (screen.queryByTestId("leaderboard-filters-panel"))
    fireEvent.click(screen.getByRole("button", { name: "Done" }))
}
const filterSwitch = (name: string) => {
  openFilters()
  return screen.getByRole("switch", { name })
}
/** A Units or Points option in the Filters panel, by its group and name. */
const filterOption = (group: string, name: string) => {
  openFilters()
  return within(
    within(screen.getByTestId("leaderboard-filters-panel")).getByRole(
      "radiogroup",
      { name: group, hidden: true }
    )
  ).getByRole("radio", { name, hidden: true })
}
const toggleOnlyUnlocked = () => {
  fireEvent.click(filterOption("Units", "Unlocked"))
  closeFilters()
}
const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
  )

// Whole-page renders (three lanes of progress grid, each not-cleared cell a mark menu) run close to
// the 5s default under coverage instrumentation in CI.
describe("LegendaryEventPage", { timeout: 15_000 }, () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(async () => {
    await seedCatalog()
    await seedPlayerData({ characters: roster })
    reads = spyOnIndexedDbReads()
    writePreference(
      storedPreference("legendaryEvents", "eventBoardLanes"),
      undefined
    )
    // Signed in, with an empty plan per event.
    setTestAuth({ authenticated: true })
    goals.summaries = []
    goals.details.clear()
    launchCreateGoal.mockReset()
    planApi.teams = []
    planApi.put.mockReset()
    history.records = []
    history.failRecords = false
    analytics.capture.mockReset()
    setViewportWidth(1280)
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-09-02T12:00:00Z"))
  })
  afterEach(() => {
    reads.restore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("opens an active event on Current run: one action row, the tabs, Next token, the run status line, progress grid", async () => {
    renderPage("/legendary-events/astarLysander")
    const page = await screen.findByTestId("legendary-event-page")

    // The page header (shell) names the event and carries the countdown; the page itself has no
    // header block of its own, and its actions sit at the end of the tab strip (audit E1, E3;
    // feedback Dec 10).
    expect(screen.queryByTestId("legendary-event-title")).toBeNull()
    expect(screen.queryByTestId("legendary-event-header")).toBeNull()
    expect(screen.queryByTestId("event-timing")).toBeNull()
    expect(selectedTab()).toHaveTextContent("Current run")
    expect(
      within(screen.getByTestId("legendary-event-tab-list"))
        .getAllByRole("tab")
        .map((tab) => tab.textContent)
    ).toEqual([
      "Overview",
      "Teams",
      "Progress",
      "Plan",
      "Current run",
      "Leaderboards",
    ])
    await runReady()
    const tabs = screen.getByTestId("legendary-event-tabs")
    expect(tabs).toContainElement(screen.getByTestId("legendary-event-actions"))
    const runStatus = screen.getByTestId("legendary-event-run-status")
    expect(page).toContainElement(runStatus)
    expect(follows(tabs, runStatus)).toBe(true)
    // Synced progress has its own tab (feedback Dec 9), as do the other tabs' sections.
    expect(screen.queryByTestId("legendary-event-progress-grid")).toBeNull()
    expect(screen.queryByTestId("legendary-event-lane-summary")).toBeNull()
    expect(screen.queryByTestId("legendary-event-board")).toBeNull()
    expect(screen.queryByTestId("legendary-event-token-plan")).toBeNull()
    // The run tab shows the full Run status tiles (Plan + Next run visuals, Dec 10).
    // No synced entry for this event in this test's chunk.
    expect(
      await within(runStatus).findByTestId("run-status-no-entry")
    ).toBeInTheDocument()
  })

  it("shows Synced progress on its own tab, with its estimates note after the heading", async () => {
    renderPage("/legendary-events/astarLysander/progress")
    await progressReady()
    const tabs = screen.getByTestId("legendary-event-tabs")
    const disclaimer = screen.getByTestId(
      "legendary-event-estimates-disclaimer"
    )
    // The estimates note (with the marks legend, audit 3 R3) is a labelled info button right after
    // the heading of what it explains, not a row of its own or part of the tab strip (audit E4).
    expect(disclaimer).toHaveAccessibleName("About marks and estimates")
    expect(tabs).not.toContainElement(disclaimer)
    expect(
      screen.getByTestId("legendary-event-progress-grid")
    ).toContainElement(disclaimer)
    expect(lanesOf("progress-lane")).toEqual(["alpha", "beta", "gamma"])
    expect(selectedTab()).toHaveTextContent("Progress")
  })

  it("opens an upcoming event on Overview, with the lane summary and a Next run tab", async () => {
    renderPage("/legendary-events/votanUthar")
    await overviewReady()

    expect(selectedTab()).toHaveTextContent("Overview")
    expect(screen.getByTestId("legendary-event-tab-run")).toHaveTextContent(
      "Next run"
    )
    expect(
      screen.getByTestId("legendary-event-lane-summary")
    ).toBeInTheDocument()
    // Overview repeats the Run status card, with a jump to the next run.
    expect(screen.getByTestId("legendary-event-run-status")).toBeInTheDocument()
    expect(screen.getByTestId("run-status-go-to-run")).toHaveTextContent(
      "Go to next run"
    )
  })

  it("replaces an unknown event id with the hub", async () => {
    renderPage("/legendary-events/notAnEvent")

    expect(await screen.findByTestId("hub")).toBeInTheDocument()
    expect(screen.getByTestId("current-path")).toHaveTextContent(
      /^\/legendary-events$/
    )
  })

  it("keeps loading a deep link until the catalog has synced", async () => {
    // No `lres` dataset has synced yet.
    await resetTestDatabases()
    await seedCatalog({ lres: false })
    renderPage("/legendary-events/notYetSynced")

    // Let every read resolve (only Date is faked), then check nothing redirected.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(screen.getByTestId("legendary-event-loading")).toBeInTheDocument()
    expect(screen.queryByTestId("hub")).toBeNull()
    expect(screen.getByTestId("current-path")).toHaveTextContent(
      /^\/legendary-events\/notYetSynced$/
    )
  })

  it("opens a Teams deep link whose event arrives with the first catalog sync", async () => {
    await resetTestDatabases()
    await seedCatalog({ lres: false })
    await seedPlayerData({ characters: roster })
    const { queryClient } = renderPage("/legendary-events/astarLysander/teams")
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(screen.getByTestId("legendary-event-loading")).toBeInTheDocument()

    // The first sync stores the events. Its composite reads (the synced flag) refresh before the
    // events read does, which still holds its pre-sync (empty) value: the page keeps loading.
    await seedCatalog()
    await act(() =>
      queryClient.invalidateQueries({ queryKey: ["local", "composite"] })
    )
    expect(screen.getByTestId("legendary-event-loading")).toBeInTheDocument()
    expect(screen.queryByTestId("hub")).toBeNull()

    await act(() =>
      queryClient.invalidateQueries({ queryKey: ["local", "catalog"] })
    )
    expect(
      await screen.findByTestId("legendary-event-teams-tab")
    ).toBeInTheDocument()
    expect(screen.getByTestId("current-path")).toHaveTextContent(
      /^\/legendary-events\/astarLysander\/teams$/
    )
  })

  it("shows the Teams board on Teams, each lane with its figures and Teams section, and a way to the leaderboards", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()

    act(() => selectTab("teams"))
    await screen.findByTestId("legendary-event-board")
    expect(lanesOf("event-board-lane")).toEqual(["alpha", "beta", "gamma"])
    expect(lanesOf("legendary-event-lane-figures")).toEqual([
      "alpha",
      "beta",
      "gamma",
    ])
    expect(lanesOf("legendary-event-teams")).toEqual(["alpha", "beta", "gamma"])
    expect(
      await screen.findAllByTestId("legendary-event-teams-empty")
    ).toHaveLength(3)
    // The leaderboards have their own tab (feedback Dec 9).
    expect(
      screen.queryByTestId("legendary-event-overview-leaderboard")
    ).toBeNull()
    expect(screen.queryByTestId("legendary-event-lane-summary")).toBeNull()

    // The last shown lane cannot be switched off.
    switchLane("gamma")
    switchLane("alpha")
    expect(lanesOf("event-board-lane")).toEqual(["beta"])
    switchLane("beta")
    expect(lanesOf("event-board-lane")).toEqual(["beta"])
    expect(laneSwitch("beta")).toHaveAttribute("aria-pressed", "true")

    act(() => {
      fireEvent.click(screen.getByTestId("event-board-open-leaderboards"))
    })
    expect(selectedTab()).toHaveTextContent("Leaderboards")
    await screen.findByTestId("legendary-event-leaderboard")
    expect(lanesOf("leaderboard-lane")).toEqual(["beta"])
  })

  it("shows the cross-lane leaderboard on Leaderboards while two or more lanes show", async () => {
    renderPage("/legendary-events/astarLysander/leaderboards")
    await screen.findByTestId("legendary-event-overview-leaderboard")
    expect(screen.queryByTestId("legendary-event-board")).toBeNull()

    // Two lanes still compare across lanes; one lane shows its own leaderboard.
    switchLane("gamma")
    expect(
      screen.getByTestId("legendary-event-overview-leaderboard")
    ).toBeInTheDocument()
    switchLane("alpha")
    await screen.findByTestId("legendary-event-leaderboard")
    expect(lanesOf("leaderboard-lane")).toEqual(["beta"])
    expect(
      screen.queryByTestId("legendary-event-overview-leaderboard")
    ).toBeNull()
  })

  it("shows one empty state on Plan while the event has no teams", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()

    act(() => selectTab("plan"))
    const empty = screen.getByTestId("plan-tab-empty")
    expect(empty).toHaveTextContent("No plan yet")
    // The empty state offers Plan this event itself (LE audit 2, P3).
    expect(
      within(empty).getByRole("link", { name: "Plan this event" })
    ).toHaveAttribute(
      "href",
      "/legendary-events/astarLysander/plan/edit?from=plan"
    )
    expect(screen.queryByTestId("legendary-event-run-forecast")).toBeNull()
    expect(
      screen.queryByTestId("legendary-event-upgrade-impact-section")
    ).toBeNull()
  })

  it("reports the default tab and each tab change (LE audit 4, X1)", async () => {
    renderPage("/legendary-events/votanUthar")
    await overviewReady()
    expect(analytics.capture).toHaveBeenCalledWith({
      type: "legendary_event_tab_viewed",
      eventId: "votanUthar",
      tab: "overview",
      isDefault: true,
    })
    act(() => selectTab("teams"))
    await waitFor(() =>
      expect(analytics.capture).toHaveBeenCalledWith({
        type: "legendary_event_tab_viewed",
        eventId: "votanUthar",
        tab: "teams",
        isDefault: false,
      })
    )
  })

  it("keeps the shown lanes across tabs and page views", async () => {
    const view = renderPage("/legendary-events/astarLysander/progress")
    await progressReady()
    switchLane("beta")
    expect(lanesOf("progress-lane")).toEqual(["alpha", "gamma"])

    act(() => selectTab("teams"))
    expect(lanesOf("event-board-lane")).toEqual(["alpha", "gamma"])
    view.unmount()

    renderPage("/legendary-events/astarLysander/progress")
    await progressReady()
    expect(lanesOf("progress-lane")).toEqual(["alpha", "gamma"])
  })

  // Three full page renders, each with the Stage 6 goal reads; under coverage instrumentation in CI
  // this exceeds the suite's 15s.
  it("resets the tab to the event's default on another event", async () => {
    renderPage("/legendary-events/astarLysander")
    await screen.findByTestId("legendary-event-page")
    act(() => selectTab("plan"))

    fireEvent.click(screen.getByTestId("open-uthar"))
    await waitFor(() =>
      expect(screen.getByTestId("legendary-event-page")).toHaveAttribute(
        "data-event-id",
        "votanUthar"
      )
    )
    expect(selectedTab()).toHaveTextContent("Overview")

    fireEvent.click(screen.getByTestId("open-lysander"))
    await waitFor(() =>
      expect(screen.getByTestId("legendary-event-page")).toHaveAttribute(
        "data-event-id",
        "astarLysander"
      )
    )
    expect(selectedTab()).toHaveTextContent("Current run")
  }, 30_000)

  it("warns on every tab that synced figures may belong to the live event", async () => {
    await seedProgress({ ...lysanderProgress, id: "votanUthar" })
    renderPage("/legendary-events/votanUthar")
    const notice = await screen.findByRole("note")
    expect(notice).toHaveTextContent(/Lysander's event is live.*Ûthar's/)
    act(() => selectTab("plan"))
    expect(selectedTab()).toHaveTextContent("Plan")
    expect(screen.getByRole("note")).toBeInTheDocument()
  })

  it("keeps the warning after the live event ends until the next sync", async () => {
    await seedProgress({ ...lysanderProgress, id: "votanUthar" })
    await seedSyncedAt("2026-09-02T12:00:00Z")
    vi.setSystemTime(new Date("2026-09-08T12:00:00Z"))
    const before = renderPage("/legendary-events/votanUthar")
    expect(await screen.findByRole("note")).toHaveTextContent(
      /synced while Lysander's event was live.*Ûthar's/
    )
    before.unmount()

    await seedSyncedAt("2026-09-08T11:00:00Z")
    renderPage("/legendary-events/votanUthar")
    await screen.findByTestId("run-status-current")
    await waitFor(() =>
      expect(screen.queryByRole("note")).not.toBeInTheDocument()
    )
  })

  it("keeps the warning when progress synced during the live event but the sync did not finish", async () => {
    await seedSyncedAt("2026-08-01T00:00:00Z")
    await replacePlayerDataChunk(
      "lre-progress",
      [{ ...lysanderProgress, id: "votanUthar" }],
      {
        key: "lre-progress",
        hash: "lre-progress-test",
        schemaVersion: 1,
        updatedAt: "2026-09-02T12:00:00Z",
      }
    )
    vi.setSystemTime(new Date("2026-09-08T12:00:00Z"))
    renderPage("/legendary-events/votanUthar")
    expect(await screen.findByRole("note")).toHaveTextContent(
      /synced while Lysander's event was live/
    )
  })

  it("shows no such warning on the live event or without synced progress", async () => {
    await seedProgress(lysanderProgress)
    // Synced today, during Lysander's own run (the seeded chunk dates from January).
    await seedSyncedAt("2026-09-02T11:00:00Z")
    const live = renderPage("/legendary-events/astarLysander")
    await runReady()
    expect(screen.queryByRole("note")).not.toBeInTheDocument()
    live.unmount()
    renderPage("/legendary-events/votanUthar")
    await screen.findByTestId("run-status-no-entry")
    expect(screen.queryByRole("note")).not.toBeInTheDocument()
  })

  describe("tab path segment", () => {
    const currentPath = () => screen.getByTestId("current-path")

    it("writes the selected tab to the path so a reload keeps it", async () => {
      renderPage("/legendary-events/astarLysander")
      await runReady()

      act(() => selectTab("teams"))
      expect(currentPath()).toHaveTextContent(
        /^\/legendary-events\/astarLysander\/teams$/
      )
      act(() => selectTab("plan"))
      expect(currentPath()).toHaveTextContent(
        /^\/legendary-events\/astarLysander\/plan$/
      )
      act(() => selectTab("run"))
      expect(currentPath()).toHaveTextContent(
        /^\/legendary-events\/astarLysander\/run$/
      )
    })

    it("restores the tab from the path on reload", async () => {
      renderPage("/legendary-events/astarLysander/plan")
      await screen.findByTestId("legendary-event-page")

      expect(selectedTab()).toHaveTextContent("Plan")
    })

    it("keeps the query string when switching tabs", async () => {
      renderPage("/legendary-events/astarLysander?keep=1")
      await runReady()

      act(() => selectTab("teams"))
      expect(screen.getByTestId("current-search")).toHaveTextContent(
        /^\?keep=1$/
      )
    })

    it("shows the default tab on an unknown segment", async () => {
      renderPage("/legendary-events/astarLysander/delta")
      await screen.findByTestId("legendary-event-page")

      expect(selectedTab()).toHaveTextContent("Current run")
    })

    it("adds a history entry per tab switch, so Back returns to the previous tab", async () => {
      renderPage("/legendary-events/astarLysander")
      await runReady()

      act(() => selectTab("teams"))
      act(() => selectTab("plan"))
      act(() => {
        fireEvent.click(screen.getByTestId("back"))
      })

      await waitFor(() =>
        expect(screen.getByTestId("current-path")).toHaveTextContent(
          "/legendary-events/astarLysander/teams"
        )
      )
    })
  })

  it("opens a board lane's battle count in the battle info dialog at its first open battle", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()
    act(() => selectTab("teams"))

    const betaBattles = screen
      .getAllByTestId("legendary-event-lane-battles")
      .find((link) => link.closest("[data-lane='beta']"))!
    act(() => {
      fireEvent.click(betaBattles)
    })
    // With no synced progress the first battle not fully cleared is Beta's first.
    const dialog = await screen.findByTestId("battle-info-dialog")
    expect(within(dialog).getByRole("heading")).toHaveTextContent(
      "Beta · Battle 1"
    )
    // The dialog opens over Teams rather than switching to Plan.
    expect(screen.getByTestId("legendary-event-tab-teams")).toHaveAttribute(
      "aria-selected",
      "true"
    )
  })

  it("jumps from a lane summary row to the Progress tab with that lane shown, at its grid heading", async () => {
    // The setup file stubs scrollIntoView on HTMLElement.prototype, which shadows Element's.
    const scrollIntoView = vi
      .spyOn(HTMLElement.prototype, "scrollIntoView")
      .mockImplementation(() => {})
    renderPage("/legendary-events/astarLysander/progress")
    await progressReady()
    switchLane("beta")
    act(() => selectTab("overview"))
    await overviewReady()

    const betaRow = screen
      .getAllByTestId("lane-summary-row")
      .find((row) => row.dataset.lane === "beta")!
    act(() => {
      fireEvent.click(betaRow)
    })
    expect(selectedTab()).toHaveTextContent("Progress")
    expect(lanesOf("progress-lane")).toEqual(["alpha", "beta", "gamma"])
    // Earlier tests' open selects can still scroll their options, so only headings count here.
    const headings = scrollIntoView.mock.instances.filter(
      (element) => (element as HTMLElement).tagName === "H3"
    )
    expect(headings).toEqual([
      document.getElementById("legendary-event-progress-beta"),
    ])
    scrollIntoView.mockRestore()
  })

  it("keeps Only unlocked, Deduct scored points and the objective filter across lane selections, resetting them on leaving", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()
    act(() => selectTab("leaderboards"))
    await screen.findByTestId("legendary-event-overview-leaderboard")
    expect(lockedRows().length).toBeGreaterThan(0)
    expect(filterOption("Points", "Remaining")).toHaveAttribute(
      "aria-checked",
      "true"
    )

    toggleOnlyUnlocked()
    fireEvent.click(filterOption("Points", "All"))
    expect(lockedRows()).toHaveLength(0)
    closeFilters()

    showOnlyLane("alpha")
    await screen.findByTestId("legendary-event-leaderboard")
    expect(filterOption("Units", "Unlocked")).toHaveAttribute(
      "aria-checked",
      "true"
    )
    expect(filterOption("Points", "Remaining")).toHaveAttribute(
      "aria-checked",
      "false"
    )
    // Dante is Imperial and owned: the one row on Alpha, per battle.
    expect(lockedRows()).toHaveLength(0)
    expect(screen.getAllByTestId("leaderboard-row")).toHaveLength(1)
    expect(screen.getByTestId("leaderboard-points")).toHaveTextContent("152")
    closeFilters()

    fireEvent.click(screen.getByTestId("open-uthar"))
    await waitFor(() =>
      expect(screen.getByTestId("legendary-event-page")).toHaveAttribute(
        "data-event-id",
        "votanUthar"
      )
    )
    await overviewReady()
    act(() => selectTab("leaderboards"))
    await screen.findByTestId("legendary-event-leaderboard")
    expect(filterOption("Units", "Unlocked")).toHaveAttribute(
      "aria-checked",
      "false"
    )
    expect(filterOption("Points", "Remaining")).toHaveAttribute(
      "aria-checked",
      "true"
    )
    expect(lockedRows().length).toBeGreaterThan(0)
  })

  // Two full page renders with goal reads; slow under coverage instrumentation in CI.
  it("previews goal targets on the leaderboards, shared across lane selections and reset on leaving", async () => {
    giveCyrusUnlockGoal()
    renderPage("/legendary-events/astarLysander")
    await runReady()
    act(() => selectTab("leaderboards"))
    await screen.findByTestId("legendary-event-overview-leaderboard")
    openFilters()
    const previewSwitch = screen.getByRole("switch", { name: "Goals preview" })
    await vi.waitFor(() => expect(previewSwitch).toBeEnabled())
    toggleOnlyUnlocked()
    showOnlyLane("alpha")
    await screen.findByTestId("legendary-event-leaderboard")
    expect(screen.getAllByTestId("leaderboard-row")).toHaveLength(1)

    fireEvent.click(filterSwitch("Goals preview"))
    // Cyrus's Unlock goal makes him owned in the preview, so Only unlocked keeps his row.
    const rows = screen.getAllByTestId("leaderboard-row")
    expect(rows).toHaveLength(2)
    expect(screen.getAllByTestId("leaderboard-preview-marker")).toHaveLength(1)
    closeFilters()

    switchLane("beta")
    await screen.findByTestId("legendary-event-overview-leaderboard")
    expect(filterSwitch("Goals preview")).toHaveAttribute(
      "aria-checked",
      "true"
    )
    closeFilters()

    fireEvent.click(screen.getByTestId("open-uthar"))
    await waitFor(() =>
      expect(screen.getByTestId("legendary-event-page")).toHaveAttribute(
        "data-event-id",
        "votanUthar"
      )
    )
    await overviewReady()
    act(() => selectTab("leaderboards"))
    await screen.findByTestId("legendary-event-overview-leaderboard")
    expect(filterSwitch("Goals preview")).toHaveAttribute(
      "aria-checked",
      "false"
    )
  }, 30_000)

  it("launches goal creation from a leaderboard row with the unit prefilled", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()
    act(() => selectTab("leaderboards"))
    await screen.findByTestId("legendary-event-overview-leaderboard")
    toggleOnlyUnlocked()
    showOnlyLane("alpha")
    await screen.findByTestId("legendary-event-leaderboard")

    const menu = screen.getByTestId("leaderboard-row-menu")
    fireEvent.pointerDown(menu, { button: 0, ctrlKey: false })
    fireEvent.click(await screen.findByTestId("leaderboard-create-goal"))
    expect(launchCreateGoal).toHaveBeenCalledWith({
      entityType: "Character",
      entityId: "bloodDante",
    })
  })

  describe("Add to new team (design D4: one editor for the page)", () => {
    const openDanteMenu = async () => {
      const dante = screen
        .getAllByTestId("leaderboard-row")
        .find((row) => row.dataset.unit === "bloodDante")!
      fireEvent.pointerDown(within(dante).getByTestId("leaderboard-row-menu"), {
        button: 0,
        ctrlKey: false,
      })
      await screen.findByTestId("leaderboard-create-goal")
    }
    const editorMembers = () =>
      within(screen.getByTestId("team-editor"))
        .getAllByTestId("team-picker-tile")
        .filter((element) => element.dataset.selected === "true")
        .map((element) => element.dataset.unit)

    it("opens the editor from the cross-lane leaderboard on the chosen lane", async () => {
      renderPage("/legendary-events/astarLysander")
      await runReady()
      act(() => selectTab("leaderboards"))
      await screen.findByTestId("legendary-event-overview-leaderboard")
      await openDanteMenu()
      const items = await screen.findAllByTestId("leaderboard-add-to-team")
      expect(items.map((item) => item.textContent)).toEqual([
        "Add to new team on Alpha",
        "Add to new team on Gamma",
      ])
      fireEvent.click(items[1]!)

      const editor = await screen.findByTestId("team-editor")
      expect(
        within(editor).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Create team on Gamma")
      expect(editorMembers()).toEqual(["bloodDante"])
      // The editor opens over the leaderboards, which stay where they were.
      expect(
        screen.getByTestId("legendary-event-leaderboards-tab")
      ).toBeInTheDocument()
    })

    it("opens the editor from a lane leaderboard covering the unit's objectives", async () => {
      renderPage("/legendary-events/astarLysander")
      await runReady()
      act(() => selectTab("leaderboards"))
      showOnlyLane("alpha")
      await screen.findByTestId("legendary-event-leaderboard")
      await openDanteMenu()
      fireEvent.click(await screen.findByTestId("leaderboard-add-to-team"))

      const editor = await screen.findByTestId("team-editor")
      expect(
        within(editor).getByRole("heading", { level: 2 })
      ).toHaveTextContent("Create team on Alpha")
      expect(editorMembers()).toEqual(["bloodDante"])
      // The default name lists the objectives the unit covers.
      expect(within(editor).getByTestId("team-editor-name")).toHaveValue(
        "Alpha · Flying · No Resilient"
      )
    })
  })

  it("names Create goal and Add to new team in the eligibility tour step", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()
    const { desktop } = tour.steps as {
      desktop: { target: string; content: string }[]
    }
    const step = desktop.find((entry) =>
      entry.target.includes('[data-testid="legendary-event-leaderboard"]')
    )!
    expect(step.content).toContain("Create goal")
    expect(step.content).toContain("Add to new team")
  })

  it("registers the same tour on both forms, each step on its tab", async () => {
    renderPage("/legendary-events/astarLysander")
    await runReady()

    const { desktop, mobile } = tour.steps as {
      desktop: { target: string; before?: () => Promise<void> }[]
      mobile: { target: string }[]
    }
    expect(mobile).toBe(desktop)
    // No teams here, so Plan is its empty state and the tour leaves out its steps.
    expect(desktop.map((step) => step.target)).toEqual([
      '[data-testid="legendary-event-tabs"]',
      '[data-testid="legendary-event-lane-summary"]',
      '[data-testid="legendary-event-run-status"]',
      '[data-testid="legendary-event-board"]',
      '[data-testid="legendary-event-teams"]',
      '[data-testid="legendary-event-progress-grid"]',
      '[data-testid="legendary-event-next-token"]',
      '[data-testid="legendary-event-run-inputs"]',
      '[data-testid="legendary-event-overview-leaderboard"], [data-testid="legendary-event-leaderboard"]',
    ])
    // `before` resolves only once the step's section is in the document, which an `act` scope
    // would withhold until it resolves, so it runs as Joyride runs it: outside act.
    const actGlobal = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    const actEnvironment = actGlobal.IS_REACT_ACT_ENVIRONMENT
    actGlobal.IS_REACT_ACT_ENVIRONMENT = false
    try {
      for (const step of desktop) {
        await step.before!()
        expect(document.querySelector(step.target), step.target).not.toBeNull()
      }
    } finally {
      actGlobal.IS_REACT_ACT_ENVIRONMENT = actEnvironment
    }
    expect(selectedTab()).toHaveTextContent("Leaderboards")
  })

  describe("run history", () => {
    // Lysander is active and synced in run 2, so its run 1 record is the previous run.
    const lastRunRecord = { ...utharRun1Record, teams: [] }
    const runTwoProgress = { ...lysanderProgress, currentEventRun: 2 }

    it("hides the card on an active event with no synced progress (the newest record may be the current run)", async () => {
      history.records = [utharRun1Record]
      renderPage("/legendary-events/astarLysander")
      await runReady()
      expect(screen.queryByTestId("legendary-event-last-run")).toBeNull()
      expect(screen.queryByTestId("legendary-event-history-note")).toBeNull()
    })

    it("shows the one-line note where the card would be when there are no records, and no tour step", async () => {
      renderPage("/legendary-events/astarLysander")
      expect(
        await screen.findByTestId("legendary-event-history-note")
      ).toHaveTextContent("History starts with your next synced run")
      expect(screen.queryByTestId("legendary-event-last-run")).toBeNull()
      const { desktop } = tour.steps as { desktop: { target: string }[] }
      expect(
        desktop.some((step) => step.target.includes("legendary-event-last-run"))
      ).toBe(false)
    })

    it.each([
      ["desktop", 1280],
      ["mobile", 390],
    ])(
      "%s: the Last run card sits under the run status line, the tour highlights it last on the run tab, and it is reported once",
      async (_form, width) => {
        setViewportWidth(width)
        history.records = [lastRunRecord]
        await seedProgress(runTwoProgress)
        renderPage("/legendary-events/astarLysander")
        // The card mounts loading and is replaced once its reads settle.
        await screen.findByTestId("last-run-run")
        const lastRun = screen.getByTestId("legendary-event-last-run")
        expect(within(lastRun).getByTestId("last-run-run")).toBeInTheDocument()
        expect(
          follows(screen.getByTestId("legendary-event-run-status"), lastRun)
        ).toBe(true)
        // Synced progress has its own tab (feedback Dec 9).
        expect(screen.queryByTestId("legendary-event-progress-grid")).toBeNull()

        const { desktop, mobile } = tour.steps as {
          desktop: { target: string }[]
          mobile: { target: string }[]
        }
        for (const steps of [desktop, mobile]) {
          expect(steps.at(-2)?.target).toBe(
            '[data-testid="legendary-event-last-run"]'
          )
        }

        const viewed = () =>
          analytics.capture.mock.calls.filter(
            ([event]) => event.type === "legendary_event_last_run_viewed"
          )
        expect(viewed()).toEqual([
          [
            {
              type: "legendary_event_last_run_viewed",
              eventId: "astarLysander",
              run: 1,
              teamCount: 0,
              deltaCount: 0,
            },
          ],
        ])
        // Leaving the run tab and coming back is the same page view.
        selectTab("teams")
        await screen.findByTestId("legendary-event-teams-tab")
        selectTab("run")
        await screen.findByTestId("legendary-event-last-run")
        expect(viewed()).toHaveLength(1)
      }
    )

    it("shows History unavailable with Retry when the read fails, the rest of the run tab intact", async () => {
      history.failRecords = true
      renderPage("/legendary-events/astarLysander")
      expect(await screen.findByTestId("last-run-error")).toHaveTextContent(
        "History unavailable"
      )
      expect(
        screen.getByTestId("legendary-event-run-status")
      ).toBeInTheDocument()
      expect(
        await screen.findByTestId("legendary-event-next-token")
      ).toBeInTheDocument()
    })

    it("shows each lane team's last-run clear on its card", async () => {
      planApi.teams = [
        {
          id: "team-melee",
          laneId: "alpha",
          name: "Melee",
          sortOrder: 0,
          memberUnitIds: ["bloodDante"],
          reserveUnitId: null,
          objectiveIndexes: [3],
          runDepths: [],
        },
        {
          id: "team-new",
          laneId: "alpha",
          name: "New",
          sortOrder: 1,
          memberUnitIds: ["bloodDante"],
          reserveUnitId: null,
          objectiveIndexes: [],
          runDepths: [],
        },
      ]
      history.records = [utharRun1Record]
      await seedProgress(runTwoProgress)
      renderPage("/legendary-events/astarLysander")
      await screen.findByTestId("legendary-event-last-run")
      selectTab("teams")
      const line = await screen.findByTestId("team-card-last-run")
      expect(line).toHaveTextContent("Last run: cleared up to battle 3")
      expect(screen.getAllByTestId("team-card-last-run")).toHaveLength(1)
    })
  })

  describe("Next token on the run tab, Token plan on Plan", () => {
    // Lysander run 1: Alpha battle 1 won, one Alpha team that clears defeat-all three battles
    // deep, so the plan is Alpha battle 2, battle 3, then battle 1's remaining kill score.
    const runOneProgress = {
      ...lysanderProgress,
      currentEventRun: 1,
      currentEventTokens: {
        current: 3,
        max: 12,
        nextTokenInSeconds: 5400,
        regenDelayInSeconds: 10_800,
      },
      hasUsedAdForExtraTokenToday: false,
      extraCurrencyPerPayout: null,
      currentPoints: 100,
      currentCurrency: 0,
      currentClaimedChestIndex: 0,
      currentShards: 0,
    }
    const deepTeam = {
      id: "deep",
      laneId: "alpha",
      name: "Deep",
      sortOrder: 0,
      // A team needs three characters for the plan to play it.
      memberUnitIds: ["bloodDante", "bloodMephiston", "bloodTerminator"],
      reserveUnitId: null,
      objectiveIndexes: [],
      runDepths: [
        {
          run: 1,
          expectedBattleClears: 3,
          expectedBattleClearsSource: "manual",
          recordedAt: "2026-09-01T00:00:00Z",
        },
      ],
    }

    it("shows Plan's Run forecast, then every lane's Upgrade impact, with no lane toggles and no Battles", async () => {
      planApi.teams = [deepTeam]
      renderPage("/legendary-events/astarLysander/progress")
      await progressReady()
      showOnlyLane("beta")

      act(() => selectTab("plan"))
      expect(screen.getByTestId("legendary-event-plan-tab")).toBeInTheDocument()
      expect(screen.queryByTestId("legendary-event-lane-switches")).toBeNull()
      // Battles live in the battle info dialog (Teams board, tokens), not on Plan (audit E12).
      expect(screen.queryByTestId("legendary-event-battles")).toBeNull()
      const section = await screen.findByTestId(
        "legendary-event-upgrade-impact-section"
      )
      const impacts = within(section).getAllByTestId(
        "legendary-event-upgrade-impact"
      )
      expect(impacts.map((lane) => lane.dataset.lane)).toEqual([
        "alpha",
        "beta",
        "gamma",
      ])
      expect(
        follows(screen.getByTestId("legendary-event-run-forecast"), section)
      ).toBe(true)
      expect(screen.queryByTestId("legendary-event-next-token")).toBeNull()
    })

    it("orders the run tab (Next token with the tokens up next, Run status) and Plan (Run forecast, Token plan)", async () => {
      const scrollIntoView = vi
        .spyOn(HTMLElement.prototype, "scrollIntoView")
        .mockImplementation(() => {})
      await seedProgress(runOneProgress)
      planApi.teams = [deepTeam]
      renderPage("/legendary-events/astarLysander")
      const card = await screen.findByTestId("next-token-view")
      await runReady()

      // The run tab shows the Run status tiles under Next token (Plan + Next run visuals, Dec 10).
      const order = [
        screen.getByTestId("legendary-event-next-token"),
        screen.getByTestId("legendary-event-run-status"),
      ]
      for (const [index, element] of order.slice(1).entries()) {
        expect(follows(order[index]!, element)).toBe(true)
      }
      expect(card).toHaveAttribute("data-lane", "alpha")
      expect(card).toHaveAttribute("data-battle", "1")
      const upNext = screen.getByTestId("next-token-up-next")
      expect(within(upNext).getAllByTestId("up-next-row")).toHaveLength(2)

      act(() => {
        fireEvent.click(within(upNext).getByTestId("next-token-view-plan"))
      })
      expect(selectedTab()).toHaveTextContent("Plan")
      const tokenPlan = screen.getByTestId("legendary-event-token-plan")
      expect(scrollIntoView.mock.instances.at(-1)).toBe(tokenPlan)
      expect(
        follows(screen.getByTestId("legendary-event-run-forecast"), tokenPlan)
      ).toBe(true)
      expect(screen.getByTestId("token-plan-summary")).toHaveTextContent(
        /^3 tokens/
      )
      // The tour's Token plan step highlights this header row, not the whole card.
      expect(
        within(tokenPlan).getByTestId("legendary-event-token-plan-header")
      ).toContainElement(screen.getByTestId("token-plan-summary"))
      scrollIntoView.mockRestore()
    })

    it("opens a token's battle in the battle info dialog", async () => {
      await seedCatalog({ battles: lysanderBattles })
      await seedProgress(runOneProgress)
      planApi.teams = [deepTeam]
      renderPage("/legendary-events/astarLysander")
      const card = await screen.findByTestId("next-token-view")

      act(() => {
        fireEvent.click(
          within(card).getByRole("button", {
            name: "Battle info: Alpha battle 2",
          })
        )
      })
      const dialog = await screen.findByTestId("battle-info-dialog")
      expect(
        within(dialog).getByRole("heading", { name: "Alpha · Battle 2" })
      ).toBeInTheDocument()
      expect(
        await within(dialog).findByTestId("battle-title")
      ).toHaveTextContent("Battle 2")
      expect(
        within(within(dialog).getByTestId("battle-map-image")).getByRole(
          "img",
          { name: "Map of Alpha battle 2" }
        )
      ).toBeInTheDocument()
    })

    it("re-plans at once when a card action lowers the token's team depth", async () => {
      await seedProgress(runOneProgress)
      planApi.teams = [deepTeam]
      planApi.put.mockReturnValue(new Promise(() => {}))
      const success = vi.spyOn(toast, "success")
      renderPage("/legendary-events/astarLysander")
      await screen.findByTestId("next-token-view")

      act(() => {
        fireEvent.click(screen.getByTestId("next-token-could-not"))
      })
      // The message says the battle got marked too, since no other team reaches it (REQ-305).
      expect(success).toHaveBeenCalledWith(
        "Deep now plays up to battle 1. No other team reaches Alpha battle 2, so it is marked Stop here",
        expect.anything()
      )
      success.mockRestore()

      // Deep fell short on battle 2 and no other Alpha team reaches it: its depth drops to 1 (the
      // battles before), then the cells are marked; the first write is still in flight.
      await vi.waitFor(() => expect(planApi.put).toHaveBeenCalledTimes(1))
      expect(planApi.put).toHaveBeenCalledWith(
        expect.objectContaining({
          path: "/api/v1/legendary-event-plans/{eventId}/teams/{teamId}",
          params: { path: { eventId: "astarLysander", teamId: "deep" } },
          body: expect.objectContaining({ expectedBattleClears: 1 }),
        })
      )
      expect(analytics.capture).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "legendary_event_token_result",
          eventId: "astarLysander",
          laneId: "alpha",
          battleIndex: 1,
          outcome: "couldNotClear",
          depthBefore: 3,
          depthBeforeManual: true,
          depthAfter: 1,
          otherTeamReaches: false,
          memberCount: 3,
          unitIds: expect.arrayContaining([expect.any(String)]),
          objectiveIndexes: expect.any(Array),
          curveVersion: expect.any(String),
        })
      )
      // Alpha now stops at battle 1, leaving battle 1's kill score.
      const card = await screen.findByTestId("next-token-view")
      await vi.waitFor(() => expect(card).toHaveAttribute("data-battle", "0"))
      act(() => selectTab("plan"))
      expect(screen.getByTestId("token-plan-summary")).toHaveTextContent(
        /^1 token /
      )
    })

    it("ends the planned team before a battle the grid marks Stop here (apps#1102)", async () => {
      await seedProgress(runOneProgress)
      planApi.teams = [deepTeam]
      planApi.put.mockReturnValue(new Promise(() => {}))
      const success = vi.spyOn(toast, "success")
      renderPage("/legendary-events/astarLysander")
      const card = await screen.findByTestId("next-token-view")
      expect(card).toHaveAttribute("data-battle", "1")

      act(() => selectTab("progress"))
      await progressReady()
      const alpha = required(
        screen
          .getAllByTestId("progress-lane")
          .find((lane) => lane.dataset.lane === "alpha"),
        "the Alpha grid"
      )
      act(() => {
        fireEvent.pointerDown(
          within(alpha).getByRole("button", { name: "Mark battle 2" }),
          { button: 0, ctrlKey: false }
        )
      })
      act(() => {
        fireEvent.click(screen.getByRole("menuitem", { name: "Stop here" }))
      })

      // Deep is the plan's team on battle 2: its depth drops to 1 (the battles before), then the
      // battle's cells are marked; the first write is still in flight.
      await vi.waitFor(() => expect(planApi.put).toHaveBeenCalledTimes(1))
      expect(planApi.put).toHaveBeenCalledWith(
        expect.objectContaining({
          path: "/api/v1/legendary-event-plans/{eventId}/teams/{teamId}",
          params: { path: { eventId: "astarLysander", teamId: "deep" } },
          body: expect.objectContaining({ expectedBattleClears: 1 }),
        })
      )
      expect(success).toHaveBeenCalledWith(
        "Deep now plays up to battle 1 this run",
        expect.objectContaining({
          action: expect.objectContaining({ label: "Undo" }),
        })
      )
      act(() => selectTab("run"))
      await vi.waitFor(() =>
        expect(screen.getByTestId("next-token-view")).toHaveAttribute(
          "data-battle",
          "0"
        )
      )
      success.mockRestore()
    })

    it("leads to a first team when there are no teams and none to suggest", async () => {
      await seedProgress(runOneProgress)
      renderPage("/legendary-events/astarLysander")

      const empty = await screen.findByTestId("starter-teams-empty")
      expect(
        within(empty).getByRole("button", { name: "Create team" })
      ).toBeInTheDocument()
      // Plan this event is on the tab strip.
      expect(
        within(empty).queryByRole("link", { name: "Plan this event" })
      ).toBeNull()
      expect(
        screen.getByTestId("legendary-event-plan-wizard")
      ).toBeInTheDocument()
    })

    it("asks for a sync when there are no teams and no roster", async () => {
      await resetTestDatabases()
      await seedCatalog()
      renderPage("/legendary-events/astarLysander")

      const empty = await screen.findByTestId("starter-teams-not-synced")
      expect(
        within(empty).getByRole("button", { name: "Sync with Tacticus" })
      ).toBeInTheDocument()
    })

    it("opens an archived event on Overview, with a Last run tab and no token sections", async () => {
      renderPage("/legendary-events/archivedLysander")
      await overviewReady()

      expect(selectedTab()).toHaveTextContent("Overview")
      act(() => selectTab("run"))
      expect(selectedTab()).toHaveTextContent("Last run")
      expect(screen.queryByTestId("legendary-event-next-token")).toBeNull()
      act(() => selectTab("plan"))
      expect(screen.queryByTestId("legendary-event-token-plan")).toBeNull()
      expect(screen.queryByTestId("legendary-event-run-forecast")).toBeNull()
      // No Plan this event on an archived event, so the empty state asks for nothing.
      expect(screen.queryByTestId("legendary-event-plan-wizard")).toBeNull()
      expect(await screen.findByTestId("plan-tab-empty")).toHaveTextContent(
        "No teams were planned for this event."
      )
    })
  })

  describe("desktop (1280px)", () => {
    it("renders a static strip, lane switches, the cross-lane table and the lane table", async () => {
      await seedProgress(lysanderProgress)
      renderPage("/legendary-events/astarLysander/progress")
      await progressReady()

      expect(screen.getByTestId("legendary-event-tabs")).not.toHaveAttribute(
        "data-sticky"
      )
      expect(screen.getAllByTestId("progress-grid").length).toBeGreaterThan(0)
      expect(screen.queryByTestId("legendary-event-lane-picker")).toBeNull()
      act(() => selectTab("leaderboards"))
      expect(await screen.findByTestId("cross-lane-table")).toBeInTheDocument()
      showOnlyLane("alpha")
      expect(await screen.findByTestId("leaderboard-table")).toBeInTheDocument()
    })
  })

  describe("mobile (390px)", () => {
    beforeEach(() => setViewportWidth(390))

    it("renders the strip sticky under the header, one lane at a time, row cards and compact rows", async () => {
      await seedProgress(lysanderProgress)
      renderPage("/legendary-events/astarLysander/progress")
      await progressReady()

      const strip = screen.getByTestId("legendary-event-tabs")
      expect(strip).toHaveAttribute("data-sticky", "true")
      expect(strip).toHaveClass("sticky", "top-(--mobile-sticky-top)")
      expect(screen.getByTestId("progress-rows")).toBeInTheDocument()
      expect(lanesOf("progress-lane")).toEqual(["alpha"])
      expect(screen.queryByTestId("legendary-event-lane-switches")).toBeNull()

      act(() => selectTab("leaderboards"))
      expect(await screen.findByTestId("leaderboard-list")).toBeInTheDocument()
      expect(screen.queryByTestId("leaderboard-table")).toBeNull()
      act(() => selectTab("teams"))
      expect(lanesOf("event-board-lane")).toEqual(["alpha"])
      // The lane picker sticks under the tab strip, so a lane can be switched far down the tab.
      expect(
        screen.getByTestId("legendary-event-lane-picker-bar")
      ).toHaveAttribute("data-sticky", "true")
      expect(screen.getByTestId("legendary-event-lane-picker-bar")).toHaveClass(
        "sticky"
      )
      act(() => pickLane("beta"))
      expect(pickedLane()).toHaveTextContent("Beta")
      expect(lanesOf("event-board-lane")).toEqual(["beta"])
      act(() => selectTab("leaderboards"))
      expect(lanesOf("leaderboard-lane")).toEqual(["beta"])
    })
  })
})
