import userEvent from "@testing-library/user-event"
import type { i18n as I18n } from "i18next"
import { createMemoryRouter, RouterProvider } from "react-router"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import {
  clearPlanDraft,
  readPlanDraft,
} from "../../model/plan-wizard/plan-draft-storage"
import { utharEvent } from "@/test/fixtures/legendary-events"
import { usePlanningSettings } from "@/entities/planning-setting"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen, waitFor, within } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

import { PlanWizard } from "./plan-wizard"
import {
  EMPTY_PLAN,
  RUN_3_START_MS,
  planInputs,
} from "../../model/plan-wizard/plan.fixtures"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"

const MISSING_ONSLAUGHT = new Set<string>()
const FARMING: { status: string; estimate: () => unknown } = {
  status: "ready",
  estimate: Object.assign(() => ({ days: 10, date: "2026-10-16" }), {
    together: (requests: readonly unknown[]) =>
      requests.map((_, index) => ({
        days: (index + 1) * 10,
        date: "2026-10-16",
        energy: 310,
        scarcest: null,
      })),
    missingOnslaughtAlliances: MISSING_ONSLAUGHT,
    leftOutUnitIds: new Set<string>(),
    shardSources: () => undefined,
  }),
}
const FARMING_RAIDABLE_ONLY = {
  status: "ready",
  estimate: Object.assign(() => ({ days: 10, date: "2026-10-16" }), {
    together: (requests: readonly unknown[]) =>
      requests.map((_, index) => ({
        days: (index + 1) * 10,
        date: "2026-10-16",
        energy: 310,
        scarcest: null,
      })),
    missingOnslaughtAlliances: new Set<string>(),
    leftOutUnitIds: new Set(["ultraCalgar", "ultraTitus"]),
    shardSources: () => undefined,
  }),
}
vi.mock("@/features/upgrade-farming/model/use-upgrade-farming-days", () => ({
  useUpgradeFarmingDays: () => {
    // As the real one: another estimator once "Raidable only" changes.
    const { settings } = usePlanningSettings()
    return settings.preferences.includes("PlanRaidableOnly")
      ? FARMING_RAIDABLE_ONLY
      : FARMING
  },
}))
const api = vi.hoisted(() => ({ preferences: [] as string[] }))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path !== "/api/v1/settings")
        throw new Error(`Unexpected call ${call.method} ${call.path}`)
      return call.method === "GET"
        ? {
            dailyEnergy: 288,
            xpBookRarity: "Legendary",
            preferences: api.preferences,
            revision: 1,
          }
        : call.body
    }),
  }
})

vi.mock("@/features/player-data-sync", () => ({
  usePlayerDataSyncStatus: () => ({
    isSyncing: false,
    statusText: "Last synced 2 hours ago",
    syncDisabled: false,
    syncNow: vi.fn(),
  }),
}))

const run = vi.fn()
const createState: { items: { key: string; status: string }[] } = {
  items: [],
}
vi.mock("../../model/plan-wizard/use-plan-create", () => ({
  usePlanCreate: () => ({ items: createState.items, running: false, run }),
}))

let tourSteps: unknown
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => {
    tourSteps = steps
  },
}))

const capture = vi.fn()
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: capture }),
}))

const PROJECTS: { projects: unknown[]; loading: boolean } = {
  projects: [],
  loading: false,
}
vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  useProjects: () => PROJECTS,
}))

const placements = vi.hoisted(() => ({ units: [] as { length: number }[] }))
/** When each placement's goals are done, one date for all or "first others": undefined while it is
 *  worked out, null when it can't be. */
const PLACED: Record<"first" | "after", string | null | undefined> = {
  first: undefined,
  after: undefined,
}
const cleanupPlaced = () => {
  PLACED.first = "2026-10-20"
  PLACED.after = "2026-10-20"
}
vi.mock("@/features/goal-planning", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/goal-planning")>()
  const { useMemo } = await import("react")
  return {
    ...actual,
    useGoalPlacements: (
      units: Parameters<typeof actual.useGoalPlacements>[0]
    ) => {
      placements.units.push(units)
      const done = (dates: string | null | undefined) => {
        if (!dates) return dates as null | undefined
        const [early = dates, date = early] = dates.split(" ", 2)
        if (date === "needsOrbs")
          return new Map(
            actual
              .placedGoalIds(units)
              .map((goalId) => [goalId, { status: "NeedsOrbs" }])
          )
        return new Map(
          actual.placedGoalIds(units).map((goalId, index) => [
            goalId,
            {
              days: 1,
              date: index === 0 ? early : date,
              status: "Estimated" as const,
              energyTotal: 660,
              raidsTotal: 1,
            },
          ])
        )
      }
      const { first, after } = PLACED
      // Stable while nothing changes, like the real hook.
      return useMemo(
        () => ({
          first: done(first),
          after: done(after),
          pausedGoalIds: new Set<string>(),
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [units, first, after]
      )
    },
  }
})

const SOURCE: Extract<PlanSource, { status: "ready" }> = {
  status: "ready",
  event: utharEvent,
  inputs: planInputs(),
  runDates: {
    starts: [...planInputs().runStarts],
    deadlineMs: RUN_3_START_MS + 7 * 24 * 60 * 60 * 1000,
    deadlineEstimated: true,
  },
  masterTotal: () => 0,
  hordeMultiplier: () => 1,
  goalTargets: new Map(),
}

let i18n: I18n

beforeAll(async () => {
  i18n = await createTestI18n("en")
})

beforeEach(() => {
  run.mockReset()
  cleanupPlaced()
  FARMING.status = "ready"
  MISSING_ONSLAUGHT.clear()
  api.preferences = []
  createState.items = []
  PROJECTS.projects = []
  PROJECTS.loading = false
  capture.mockReset()
  run.mockResolvedValue({ ok: true, projectId: "project-1", failures: [] })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearPlanDraft(utharEvent.id)
})

const onStartOver = vi.fn()

function renderWizard(
  source = SOURCE,
  search = "",
  auth?: { authenticated: boolean }
) {
  const router = createMemoryRouter(
    [
      {
        path: "/legendary-events/:eventId/plan/edit",
        element: (
          <PlanWizard
            initialTarget={null}
            onStartOver={onStartOver}
            source={source}
          />
        ),
      },
      {
        path: "/legendary-events/:eventId",
        element: <div data-testid="event-page" />,
      },
    ],
    {
      initialEntries: [`/legendary-events/${utharEvent.id}/plan/edit${search}`],
    }
  )
  const view = render(<RouterProvider router={router} />, {
    wrapper: i18nWrapper(i18n),
    auth,
  })
  return Object.assign(router, { unmount: view.unmount })
}

const next = () => userEvent.click(screen.getByTestId("plan-wizard-next"))

const STORED_TEAM = {
  id: "mine",
  laneId: "alpha" as const,
  name: "Mine",
  sortOrder: 0,
  memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraApothecary"],
  reserveUnitId: null,
  objectiveIndexes: [0],
  runDepths: [],
}
const WITH_STORED_TEAM = {
  ...SOURCE,
  inputs: planInputs({ plan: { ...EMPTY_PLAN, teams: [STORED_TEAM] } }),
}

const searchOver = () =>
  waitFor(
    () =>
      expect(screen.getByTestId("plan-wizard-best-step")).not.toHaveTextContent(
        "Checking"
      ),
    { timeout: 5000 }
  )

describe("PlanWizard", () => {
  it("plans to the next run while one is live, with a verdict per step", async () => {
    renderWizard()
    expect(capture).toHaveBeenCalledWith({
      type: "legendary_event_plan_wizard_opened",
      eventId: utharEvent.id,
      source: "link",
    })
    // LE audit 4, X1: each step shown is reported, since page views drop `?step=`.
    expect(capture).toHaveBeenCalledWith({
      type: "legendary_event_plan_wizard_step_viewed",
      eventId: utharEvent.id,
      step: "target",
    })
    expect(tourSteps).toMatchObject({ desktop: expect.any(Array) })
    expect(screen.getByTestId("plan-wizard-run-inputs")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: /by the end of run 3\?/ })
    ).toBeInTheDocument()
    expect(screen.getByTestId("plan-wizard-deadline")).toHaveTextContent(
      "Run 3 ends maybe around Feb 28, 2027 (guessed from past runs)"
    )
    expect(screen.getByTestId("plan-wizard-horizon-3")).toBeChecked()
    expect(screen.getByTestId("plan-wizard-horizon-3")).toHaveTextContent(
      /^Run 3~Feb 2027 \(guess\)$/
    )
    expect(screen.getByTestId("plan-wizard-horizon-2")).toHaveTextContent(
      "Live now"
    )
    const options = screen.getAllByTestId("plan-wizard-target-option")
    expect(options[0]).toHaveAttribute("data-step", "unlock")
    expect(options[0]).toBeChecked()
    // The search shows its progress while it runs, and the bar goes once it ends.
    expect(
      within(screen.getByTestId("plan-wizard-search-progress")).getByRole(
        "progressbar",
        { name: "Upgrade search progress" }
      )
    ).toBeInTheDocument()
    // The exploration runs in chunks; give it room on a busy runner.
    await waitFor(
      () =>
        expect(
          screen.getByTestId("plan-wizard-best-step")
        ).not.toHaveTextContent("Checking"),
      { timeout: 5000 }
    )
    expect(
      screen
        .getAllByTestId("plan-wizard-verdict")
        .map((badge) => badge.textContent)
    ).not.toContain("Checking…")
    expect(
      screen.queryByTestId("plan-wizard-search-progress")
    ).not.toBeInTheDocument()
  })

  it("shows every lane's roster potential under Why this verdict?", async () => {
    renderWizard()
    await userEvent.click(screen.getByTestId("plan-wizard-potential-toggle"))
    const potential = screen.getByTestId("plan-wizard-potential")
    expect(within(potential).getByText("Roster potential")).toBeInTheDocument()
    expect(within(potential).getAllByTestId("roster-potential")).toHaveLength(3)
  })

  it("offers to swap a saved team a generated one beats", async () => {
    // No upgrades: on the synced roster only the saved units can score Melee.
    FARMING.status = "unavailable"
    renderWizard({
      ...SOURCE,
      inputs: planInputs({
        plan: {
          ...EMPTY_PLAN,
          teams: [
            {
              id: "mine",
              laneId: "alpha",
              name: "Mine",
              sortOrder: 0,
              memberUnitIds: ["ultraCalgar", "ultraTitus", "ultraApothecary"],
              reserveUnitId: null,
              objectiveIndexes: [0],
              runDepths: [],
            },
          ],
        },
      }),
    })
    await next()
    await next()
    const swap = await screen.findByTestId("plan-wizard-swap")
    expect(swap).toHaveTextContent(/Same units, also scoring .+: \+/)
    await userEvent.click(within(swap).getByTestId("plan-wizard-swap-accept"))
    expect(screen.queryByTestId("plan-wizard-swap")).not.toBeInTheDocument()
    expect(screen.getByText("1 team removed")).toBeInTheDocument()
    expect(
      screen
        .getAllByTestId("plan-wizard-team")
        .some((team) => team.dataset.stored === "true")
    ).toBe(false)
  })

  it("walks the four steps, creates the plan in a new project and says what to do next", async () => {
    renderWizard()
    expect(screen.getByTestId("plan-wizard-next")).toHaveTextContent(
      "Next: upgrades"
    )
    await next()
    expect(
      await screen.findByTestId("plan-wizard-upgrades")
    ).toBeInTheDocument()
    await next()
    expect(screen.getByTestId("plan-wizard-teams")).toBeInTheDocument()
    expect(
      within(
        screen
          .getAllByTestId("plan-wizard-lane")
          .find((lane) => lane.dataset.lane === "alpha")!
      ).getAllByTestId("plan-wizard-team").length
    ).toBeGreaterThan(0)
    await next()
    expect(screen.getByTestId("plan-wizard-review")).toBeInTheDocument()
    expect(screen.getByTestId("plan-wizard-runs")).toBeInTheDocument()
    expect(
      screen.queryByTestId("plan-wizard-run-inputs")
    ).not.toBeInTheDocument()
    // The project is asked for once the search has found goals to put in it.
    expect(await screen.findByTestId("plan-wizard-project-name")).toHaveValue(
      "votanUthar · Unlock"
    )

    // Create waits for the recommendations to be explored.
    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    expect(run).toHaveBeenCalledTimes(1)
    const call = run.mock.calls[0]![0]
    expect(call.destination).toEqual({
      kind: "new",
      name: "votanUthar · Unlock",
    })
    expect(call.targetEventId).toBe(utharEvent.id)
    // The project keeps the planned run and points, so its deadline holds once that run starts
    // (LE audit 4, A2).
    expect(call.projectTarget).toEqual({
      run: expect.any(Number),
      points: expect.any(Number),
    })
    expect(call.writes.lanes.length).toBeGreaterThan(0)
    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "legendary_event_plan_created",
        ok: true,
      })
    )
    expect(await screen.findByTestId("plan-wizard-created")).toHaveTextContent(
      "Plan created"
    )
    expect(screen.getByTestId("plan-wizard-created-event")).toHaveAttribute(
      "href",
      `/legendary-events/${utharEvent.id}`
    )
    expect(screen.getByTestId("plan-wizard-created-project")).toHaveAttribute(
      "href",
      "/plan/goals?project=project-1"
    )
    expect(screen.queryByTestId("plan-wizard-footer")).not.toBeInTheDocument()
    // Its own tour: the wizard's points at nothing here.
    expect(tourSteps).toMatchObject({
      desktop: [{ target: '[data-testid="plan-wizard-created-actions"]' }],
    })
    expect(
      screen.getByTestId("plan-wizard-created-actions")
    ).toBeInTheDocument()
  })

  it("opens the event page on Back from the finish screen, and keeps nothing of the written plan", async () => {
    const router = renderWizard()
    for (let step = 0; step < 3; step += 1) await next()
    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    await screen.findByTestId("plan-wizard-created")
    await waitFor(() => expect(router.state.location.search).toBe("?step=done"))
    capture.mockClear()
    await router.navigate(-1)
    expect(await screen.findByTestId("event-page")).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(
      `/legendary-events/${utharEvent.id}`
    )
    expect(capture).not.toHaveBeenCalled()
    expect(readPlanDraft(utharEvent.id)).toBeNull()
  })

  it.each([
    [
      "needsOrbs",
      "Ready for run 3",
      "No date yet",
      "No date: it still needs orbs",
      null,
    ],
    [
      null,
      "No date yet",
      "Ready for run 3",
      "Ready about",
      "Your other goals couldn’t be counted, so these dates may be too early.",
    ],
  ])(
    "says so on the Upgrades step when the goals' dates are %s",
    async (placed, notHeading, heading, onCard, note) => {
      PLACED.first = placed
      PLACED.after = placed
      renderWizard()
      await searchOver()
      await userEvent.click(
        screen.getAllByTestId("plan-wizard-target-option")[2]!
      )
      await next()
      const card = screen.getAllByTestId("plan-wizard-upgrade")[0]!
      await waitFor(() => expect(card).toHaveTextContent(onCard))
      expect(screen.getByRole("heading", { name: heading })).toBeVisible()
      expect(screen.queryByRole("heading", { name: notHeading })).toBeNull()
      expect(
        screen.queryByTestId("plan-wizard-upgrades-dates")?.textContent ?? null
      ).toBe(note)
    }
  )

  it("asks when to farm the goals, starts on First when only that is in time, and sends the order", async () => {
    renderWizard()
    const calls = placements.units
    PLACED.first = "2026-10-20"
    PLACED.after = "2027-05-01"
    await searchOver()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option")[2]!
    )
    await next()
    // The dates of the order Create will leave, with the energy the goals take there.
    const card = screen.getAllByTestId("plan-wizard-upgrade")[0]!
    await waitFor(() => expect(card).toHaveTextContent("Ready about Oct 20"))
    expect(screen.getByTestId("plan-wizard-upgrades-dates")).toHaveTextContent(
      "Dates put these goals before your other ones."
    )
    // Straight to Review, with the teams as suggested.
    expect(screen.getByTestId("plan-wizard-skip-teams")).toHaveTextContent(
      "Use the suggested teams and go to Review"
    )
    await userEvent.click(screen.getByTestId("plan-wizard-skip-teams"))
    const first = screen.getByTestId("plan-wizard-placement-first")
    const after = screen.getByTestId("plan-wizard-placement-after")
    expect(calls.at(-1)?.length).toBeGreaterThan(0)
    expect(within(first).getByRole("radio")).toBeChecked()
    expect(first).toHaveTextContent("All ready by Oct 20, in time for run 3.")
    expect(after).toHaveTextContent("Ready by May 1, 2027, after run 3.")
    expect(screen.queryByTestId("plan-wizard-final-undated")).toBeNull()
    await userEvent.click(within(after).getByRole("radio"))
    // Ready after the run, the upgrades add no points to it.
    const points = () =>
      screen.getByTestId("plan-wizard-review-runs").textContent
    const late = points()
    await userEvent.click(within(first).getByRole("radio"))
    // Pressing the picked one again keeps it.
    await userEvent.click(within(first).getByRole("radio"))
    expect(within(first).getByRole("radio")).toBeChecked()
    expect(points()).not.toBe(late)

    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    const units = run.mock.calls[0]![0].farmFirst
    expect(units.length).toBeGreaterThan(0)
    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "legendary_event_plan_created",
        goalPlacement: "first",
      })
    )
    expect(
      await screen.findByTestId("plan-wizard-created-next")
    ).toHaveTextContent(/^Its goals come first now\./)
    expect(screen.getByTestId("plan-wizard-created-raids")).toHaveAttribute(
      "href",
      "/dailies/raids"
    )
  })

  it("starts on First when the last goal is late either way but another makes the run", async () => {
    renderWizard()
    PLACED.first = "2026-10-20 2027-05-01"
    PLACED.after = "2027-04-20 2027-05-01"
    await searchOver()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option")[2]!
    )
    await next()
    await screen.findByTestId("plan-wizard-upgrades-dates")
    await userEvent.click(screen.getByTestId("plan-wizard-skip-teams"))
    const first = screen.getByTestId("plan-wizard-placement-first")
    const after = screen.getByTestId("plan-wizard-placement-after")
    expect(within(first).getByRole("radio")).toBeChecked()
    expect(first).toHaveTextContent(
      /Ready by May 1, 2027, after run 3\.1 of \d+ goals is ready before run 3\./
    )
    expect(after).toHaveTextContent("Ready by May 1, 2027, after run 3.")
    expect(
      within(after).queryByTestId("plan-wizard-placement-in-time")
    ).toBeNull()
  })

  it("waits for the dates before Create, and leaves the order alone when the goals come after", async () => {
    PLACED.first = undefined
    PLACED.after = undefined
    renderWizard()
    await searchOver()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option")[2]!
    )
    await next()
    await userEvent.click(screen.getByTestId("plan-wizard-skip-teams"))
    expect(screen.getByTestId("plan-wizard-create")).toBeDisabled()
    cleanupPlaced()
    await userEvent.click(screen.getByRole("button", { name: "Back" }))
    await next()
    // No other goals to farm: one date, nothing to choose.
    expect(
      screen.queryByTestId("plan-wizard-placement-first")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("plan-wizard-placement")).toHaveTextContent(
      "All ready by Oct 20, in time for run 3."
    )
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    expect(run.mock.calls[0]![0].farmFirst).toBeNull()
  })

  it("opens Review for a link to the former runs step", async () => {
    const router = renderWizard()
    for (let step = 0; step < 3; step += 1) await next()
    await router.navigate("?step=runs")
    await waitFor(() =>
      expect(router.state.location.search).toBe("?step=review")
    )
  })

  it("leaves without asking and continues the draft, step and team edits included, on return", async () => {
    FARMING.status = "unavailable"
    const router = renderWizard()
    await next()
    await next()
    await userEvent.click(screen.getAllByTestId("plan-wizard-team-remove")[0]!)
    const removed = screen.getByTestId("plan-wizard-removed-team").textContent
    await router.navigate(`/legendary-events/${utharEvent.id}`)
    expect(await screen.findByTestId("event-page")).toBeInTheDocument()
    router.unmount()

    renderWizard()
    expect(screen.getByTestId("plan-wizard-teams")).toBeInTheDocument()
    expect(screen.getByTestId("plan-wizard-removed-team")).toHaveTextContent(
      removed
    )
    await userEvent.click(
      within(screen.getByTestId("plan-wizard-restored")).getByRole("button", {
        name: "Start over",
      })
    )
    // Nothing is dropped before the confirm.
    expect(onStartOver).not.toHaveBeenCalled()
    await userEvent.click(screen.getByTestId("plan-wizard-start-over-confirm"))
    expect(onStartOver).toHaveBeenCalledOnce()
  })

  it("takes a link's target out of the URL, so a reload keeps a target chosen since", async () => {
    const router = renderWizard(SOURCE, "?target=fiveStars&from=home")
    await waitFor(() =>
      expect(router.state.location.search).toBe("?from=home&step=target")
    )
  })

  describe("without goals to file", () => {
    const EVENT_PROJECT = {
      projectId: "uthar-3",
      name: "Uthar run 3",
      status: "Active",
      isDefault: false,
      updatedAt: "2026-10-01T00:00:00Z",
      goalIds: [],
      target: { kind: "legendaryEvent", eventId: utharEvent.id },
    }
    const toReview = async () => {
      FARMING.status = "unavailable"
      renderWizard()
      for (let step = 0; step < 3; step += 1) await next()
    }

    it("waits for the projects, so the event's own one gets the plan's run and points", async () => {
      PROJECTS.loading = true
      await toReview()
      expect(screen.getByTestId("plan-wizard-create")).toBeDisabled()
    })

    it("keeps the project select after New project, which makes no project", async () => {
      PROJECTS.projects = [EVENT_PROJECT]
      await toReview()
      const select = screen.getByTestId("plan-wizard-destination")
      await userEvent.click(select)
      await userEvent.click(screen.getByRole("option", { name: "New project" }))
      expect(screen.getByTestId("plan-wizard-no-project")).toBeInTheDocument()
      expect(
        screen.queryByTestId("plan-wizard-project-name")
      ).not.toBeInTheDocument()
      await userEvent.click(screen.getByTestId("plan-wizard-destination"))
      await userEvent.click(screen.getByRole("option", { name: "Uthar run 3" }))
      await userEvent.click(screen.getByTestId("plan-wizard-create"))
      expect(run.mock.calls[0]![0].destination).toMatchObject({
        projectId: "uthar-3",
      })
    })
  })

  it("offers Update plan once a newer roster has synced", async () => {
    const update = vi.fn()
    renderWizard({ ...SOURCE, update })
    await userEvent.click(screen.getByRole("button", { name: "Update plan" }))
    expect(update).toHaveBeenCalledOnce()
  })

  it("retries the first attempt's items, not a re-derived draft", async () => {
    renderWizard()
    for (let step = 0; step < 3; step += 1) await next()
    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    run.mockImplementationOnce(async () => {
      createState.items = [{ key: "project", status: "failed" }]
      return { ok: false, projectId: null, failures: [] }
    })
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    expect(screen.getByTestId("plan-wizard-create")).toHaveTextContent(
      "Retry failed"
    )
    expect(screen.getByTestId("plan-wizard-destination")).toBeDisabled()
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    expect(run).toHaveBeenCalledTimes(2)
    const [first, second] = run.mock.calls.map((call) => call[0])
    expect(second.writes).toBe(first.writes)
    expect(second.destination).toBe(first.destination)
    expect(second.onlyFailed).toBe(true)
  })
  it("keeps the step in the URL, so the browser's Back moves one step", async () => {
    const router = renderWizard()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option")[1]!
    )
    await next()
    expect(router.state.location.search).toBe("?step=upgrades")
    await next()
    expect(router.state.location.search).toBe("?step=teams")
    await router.navigate(-1)
    expect(
      await screen.findByTestId("plan-wizard-upgrades")
    ).toBeInTheDocument()
    // Visited steps stay reachable from the stepper; later ones do not.
    expect(screen.getByTestId("plan-wizard-step-teams")).toBeEnabled()
    expect(screen.getByTestId("plan-wizard-step-review")).toBeDisabled()
    await userEvent.click(screen.getByTestId("plan-wizard-step-target"))
    expect(screen.getByTestId("plan-wizard-target")).toBeInTheDocument()
  })

  it("opens each new step at the top of the page", async () => {
    const scrollTo = vi.mocked(window.scrollTo)
    scrollTo.mockClear()
    renderWizard()
    expect(scrollTo).not.toHaveBeenCalled()
    await next()
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 })
  })

  it("opens a deep link to a step not visited yet on Target", async () => {
    const router = renderWizard(SOURCE, "?step=teams")
    expect(screen.getByTestId("plan-wizard-target")).toBeInTheDocument()
    await waitFor(() =>
      expect(router.state.location.search).toBe("?step=target")
    )
  })

  it("keeps Back / Next at the bottom of the viewport on desktop", () => {
    renderWizard()
    expect(screen.getByTestId("plan-wizard-footer")).toHaveClass("bottom-0")
  })

  it("shows the mobile layout below 768px: one progress line, the summary in the footer, no bottom navigation", () => {
    setViewportWidth(390)
    renderWizard()
    const footer = screen.getByTestId("plan-wizard-footer")
    // The app's bottom navigation hides while the wizard is open (mobile-layout.css), so the
    // wizard's own bar sits at the bottom.
    expect(footer).toHaveClass("bottom-0")
    expect(document.querySelector("[data-hides-mobile-nav]")).not.toBeNull()
    expect(screen.getByTestId("plan-wizard-progress")).toHaveTextContent(
      "Step 1 of 4 · Target"
    )
    expect(
      within(footer).getByTestId("plan-wizard-summary")
    ).toBeInTheDocument()
  })

  it("puts every tour target on the Target step at both widths", () => {
    for (const width of [1280, 390]) {
      setViewportWidth(width)
      const { unmount } = render(
        <RouterProvider
          router={createMemoryRouter(
            [
              {
                path: "/plan",
                element: (
                  <PlanWizard
                    initialTarget={null}
                    onStartOver={onStartOver}
                    source={SOURCE}
                  />
                ),
              },
            ],
            { initialEntries: ["/plan"] }
          )}
        />,
        { wrapper: i18nWrapper(i18n) }
      )
      const steps = (
        tourSteps as Record<"desktop" | "mobile", { target: string }[]>
      )[width < 768 ? "mobile" : "desktop"]
      for (const step of steps) {
        expect(document.querySelector(step.target)).not.toBeNull()
      }
      // The whole card list is taller than a phone screen, so mobile points at one card.
      expect(
        document.querySelector(steps[2]!.target)?.getAttribute("data-testid")
      ).toBe(
        width < 768 ? "plan-wizard-target-option" : "plan-wizard-target-cards"
      )
      unmount()
    }
  })

  it("moves the choice with the arrow keys", async () => {
    renderWizard()
    const options = screen.getAllByTestId("plan-wizard-target-option")
    options[0]!.focus()
    await userEvent.keyboard("{ArrowDown}")
    expect(options[1]).toBeChecked()
    expect(options[1]).toHaveFocus()
  })

  it("reports the chosen target once, with the verdict the search ended on", async () => {
    renderWizard()
    const chosen = () =>
      capture.mock.calls
        .map(([event]) => event as { type: string; verdict?: string })
        .filter((event) => event.type === "legendary_event_plan_target_chosen")
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option").at(-1)!
    )
    expect(chosen()).toEqual([])
    await searchOver()
    expect(chosen()).toHaveLength(1)
    expect(chosen()[0]!.verdict).toBe("tooAmbitious")
  })

  it("reports a target chosen just before leaving as still checking", async () => {
    const view = renderWizard()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option").at(-1)!
    )
    view.unmount()
    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "legendary_event_plan_target_chosen",
        verdict: "stillChecking",
      })
    )
  })

  it("moves the run with the arrow keys, one tab stop for the picker", async () => {
    renderWizard()
    const run2 = screen.getByTestId("plan-wizard-horizon-2")
    const run3 = screen.getByTestId("plan-wizard-horizon-3")
    expect(run3).toHaveAttribute("tabindex", "0")
    expect(run2).toHaveAttribute("tabindex", "-1")
    run3.focus()
    await userEvent.keyboard("{ArrowRight}")
    expect(run2).toBeChecked()
    expect(run2).toHaveFocus()
    expect(run2).toHaveAttribute("tabindex", "0")
    await userEvent.keyboard("{ArrowRight}")
    expect(run3).toBeChecked()
  })

  it("summarises the run inputs in the closed Assumptions panel", async () => {
    renderWizard()
    const of = utharEvent.regularMissions.length
    await userEvent.click(screen.getByTestId("plan-wizard-horizon-2"))
    expect(
      screen.getByTestId("plan-wizard-run-inputs-summary")
    ).toHaveTextContent(`Run 2: ${of} of ${of} missions`)
    await userEvent.click(screen.getByTestId("plan-wizard-horizon-3"))
    expect(
      screen.getByTestId("plan-wizard-run-inputs-summary")
    ).toHaveTextContent(
      `Run 2: ${of} of ${of} missions · Run 3: ${of} of ${of} missions`
    )
    expect(screen.queryByTestId("run-inputs-run")).not.toBeInTheDocument()
    await userEvent.click(screen.getByTestId("plan-wizard-run-inputs-toggle"))
    expect(screen.getAllByTestId("run-inputs-run").length).toBeGreaterThan(0)
  })

  it("selects the highest step within reach once the search ends, unless the user chose", async () => {
    renderWizard()
    await searchOver()
    const checked = screen
      .getAllByTestId("plan-wizard-target-option")
      .find((option) => option.getAttribute("aria-checked") === "true")!
    const best = screen.getByTestId("plan-wizard-best-step").textContent
    if (best.includes("is the highest step within reach")) {
      expect(best).toContain(within(checked).getAllByText(/\S/)[0]!.textContent)
    } else {
      expect(checked).toHaveAttribute("data-step", "unlock")
    }
  })

  it("never replaces an explicit choice", async () => {
    renderWizard()
    const options = screen.getAllByTestId("plan-wizard-target-option")
    const chosen = options.at(-1)!
    await userEvent.click(chosen)
    await searchOver()
    expect(
      screen
        .getAllByTestId("plan-wizard-target-option")
        .find((option) => option.getAttribute("aria-checked") === "true")
    ).toHaveAttribute("data-step", chosen.dataset.step)
    expect(screen.getByTestId("plan-wizard-summary-moved")).toHaveTextContent(
      ""
    )
  })

  it("stops promising the suggested teams once one was changed", async () => {
    renderWizard()
    await searchOver()
    await next()
    await next()
    await userEvent.click(screen.getAllByTestId("plan-wizard-team-remove")[0]!)
    await userEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(screen.getByTestId("plan-wizard-skip-teams")).toHaveTextContent(
      /^Go to Review$/
    )
  })

  it("undoes one removed team at a time", async () => {
    FARMING.status = "unavailable"
    renderWizard()
    await next()
    await next()
    const alpha = () =>
      screen
        .getAllByTestId("plan-wizard-lane")
        .find((lane) => lane.dataset.lane === "alpha")!
    const teams = within(alpha()).getAllByTestId("plan-wizard-team")
    expect(teams.length).toBeGreaterThanOrEqual(2)
    await userEvent.click(
      within(teams[0]!).getByTestId("plan-wizard-team-remove")
    )
    await userEvent.click(
      within(
        within(alpha()).getAllByTestId("plan-wizard-team")[0]!
      ).getByTestId("plan-wizard-team-remove")
    )
    const removed = within(alpha()).getAllByTestId("plan-wizard-removed-team")
    expect(removed).toHaveLength(2)
    const [first, second] = removed.map((row) => row.textContent)
    await userEvent.click(
      within(removed[0]!).getByTestId("plan-wizard-team-undo")
    )
    const left = within(alpha()).getAllByTestId("plan-wizard-removed-team")
    expect(left).toHaveLength(1)
    expect(left[0]!.textContent).toBe(second)
    expect(left[0]!.textContent).not.toBe(first)
    await userEvent.click(screen.getByTestId("plan-wizard-teams-restore-all"))
    expect(
      within(alpha()).queryAllByTestId("plan-wizard-removed-team")
    ).toHaveLength(0)
  })

  it("opens Edit on the team's objectives, its depth estimate and the Power sort", async () => {
    FARMING.status = "unavailable"
    renderWizard(WITH_STORED_TEAM)
    await next()
    await next()
    const stored = screen
      .getAllByTestId("plan-wizard-team")
      .find((team) => team.dataset.stored === "true")!
    await userEvent.click(within(stored).getByTestId("plan-wizard-team-edit"))
    await screen.findByTestId("team-editor-name")
    const chips = screen.getAllByTestId("team-picker-objective-chip")
    expect(
      chips.map((chip) => chip.getAttribute("aria-checked") === "true")
    ).toEqual(chips.map((_, index) => index === 0))
    expect(screen.getByTestId("team-picker-sort-power")).toBeEnabled()
    expect(screen.getByTestId("team-picker-sort-power")).toHaveAttribute(
      "data-state",
      "on"
    )
    expect(screen.getByTestId("team-editor-depth")).toHaveAttribute(
      "data-estimated",
      "true"
    )
  })

  it("sends an edited stored team's name with its update", async () => {
    FARMING.status = "unavailable"
    renderWizard(WITH_STORED_TEAM)
    await next()
    await next()
    const stored = screen
      .getAllByTestId("plan-wizard-team")
      .find((team) => team.dataset.stored === "true")!
    await userEvent.click(within(stored).getByTestId("plan-wizard-team-edit"))
    const name = await screen.findByTestId("team-editor-name")
    await userEvent.clear(name)
    await userEvent.type(name, "Renamed")
    await userEvent.click(screen.getByTestId("team-editor-save"))
    await next()
    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    const call = run.mock.calls[0]![0]
    const update = call.writes.lanes.flatMap(
      (lane: { update: { storedId: string | null }[] }) => lane.update
    )
    expect(
      update.map((team: { storedId: string | null }) => team.storedId)
    ).toEqual(["mine"])
    expect(call.teamName(update[0])).toBe("Renamed")
  })

  it("keeps a depth lowered in Edit on every run and sends it with the update", async () => {
    FARMING.status = "unavailable"
    renderWizard(WITH_STORED_TEAM)
    await next()
    await next()
    const stored = () =>
      screen
        .getAllByTestId("plan-wizard-team")
        .find((team) => team.dataset.stored === "true")!
    await userEvent.click(within(stored()).getByTestId("plan-wizard-team-edit"))
    const depth = await screen.findByTestId("team-editor-depth")
    const estimate = Number(
      (within(depth).getByTestId("number-stepper-input") as HTMLInputElement)
        .value
    )
    expect(estimate).toBeGreaterThan(1)
    await userEvent.click(within(depth).getByTestId("number-stepper-decrease"))
    await userEvent.click(screen.getByTestId("team-editor-save"))
    const rows = within(stored()).getByTestId("plan-wizard-team-depth")
    for (const row of within(rows).getAllByRole("listitem")) {
      expect(row).toHaveTextContent(`${estimate - 1}`)
    }
    await userEvent.click(within(stored()).getByTestId("plan-wizard-team-edit"))
    const reopened = await screen.findByTestId("team-editor-depth")
    expect(within(reopened).getByTestId("number-stepper-input")).toHaveValue(
      estimate - 1
    )
    await userEvent.click(screen.getByTestId("team-editor-save"))
    await next()
    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    const call = run.mock.calls[0]![0]
    const update = call.writes.lanes.flatMap(
      (lane: { update: { depthOverride?: number | null }[] }) => lane.update
    )
    expect(update[0].depthOverride).toBe(estimate - 1)
  })

  it("names every removed team on Review in destructive styling", async () => {
    FARMING.status = "unavailable"
    renderWizard(WITH_STORED_TEAM)
    await next()
    await next()
    expect(screen.getByTestId("plan-wizard-teams-keep")).toHaveTextContent(
      /^Keep my team1$/
    )
    await userEvent.click(screen.getByTestId("plan-wizard-teams-replace"))
    await next()
    const removal = screen.getByTestId("plan-wizard-review-remove")
    expect(removal).toHaveTextContent("Remove Mine from Alpha")
    expect(removal).toHaveClass("text-destructive")
    const created = screen.getAllByTestId("plan-wizard-review-create").length
    expect(screen.getByTestId("plan-wizard-create")).toHaveTextContent(
      created === 1 ? "Create 1 team" : `Create ${created} teams`
    )
    expect(
      screen.getByRole("button", { name: /^\d+ teams? in .+Removes 1 team/ })
    ).toHaveAttribute("aria-expanded", "false")
    // No run input changed: the line has nothing to open.
    expect(
      within(screen.getByTestId("plan-wizard-review-runs")).queryByRole(
        "button"
      )
    ).not.toBeInTheDocument()
  })

  it("names a removed lane-default team on Review as the Teams step shows it", async () => {
    FARMING.status = "unavailable"
    renderWizard({
      ...SOURCE,
      inputs: planInputs({
        plan: { ...EMPTY_PLAN, teams: [{ ...STORED_TEAM, name: "alpha" }] },
      }),
    })
    await next()
    await next()
    // The stored team is listed first in its lane.
    const alpha = screen
      .getAllByTestId("plan-wizard-lane")
      .find((lane) => lane.dataset.lane === "alpha")!
    await userEvent.click(
      within(within(alpha).getAllByTestId("plan-wizard-team")[0]!).getByTestId(
        "plan-wizard-team-remove"
      )
    )
    const shown = screen.getByTestId("plan-wizard-removed-team").textContent
    const name = shown.replace("Undo", "").trim()
    expect(name).toBeTruthy()
    expect(name).not.toBe("alpha")
    await next()
    // The name already starts with its lane, so Review adds no "from Alpha" (audit W6).
    expect(screen.getByTestId("plan-wizard-review-remove")).toHaveTextContent(
      `Remove ${name}`
    )
    // Replacing removes it without a manual removal: the same name.
    await userEvent.click(screen.getByTestId("plan-wizard-step-teams"))
    await userEvent.click(screen.getByTestId("plan-wizard-team-undo"))
    await userEvent.click(screen.getByTestId("plan-wizard-teams-replace"))
    await userEvent.click(screen.getByTestId("plan-wizard-step-review"))
    expect(screen.getByTestId("plan-wizard-review-remove")).toHaveTextContent(
      `Remove ${name}`
    )
  })

  it("offers Retry failed at once after a partial failure", async () => {
    renderWizard()
    for (let step = 0; step < 3; step += 1) await next()
    await waitFor(() =>
      expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
    )
    run.mockImplementationOnce(async () => {
      createState.items = [{ key: "goals:calgar", status: "failed" }]
      return { ok: false, projectId: null, failures: [] }
    })
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    expect(screen.getByTestId("plan-wizard-create")).toHaveTextContent(
      "Retry failed"
    )
    expect(screen.getByTestId("plan-wizard-create")).toBeEnabled()
  })
  it("groups upgrades by run and shows which of Just enough, All and None holds", async () => {
    renderWizard()
    await searchOver()
    await next()
    const boxes = () => screen.getAllByRole("checkbox")
    const mode = (name: string) => screen.getByRole("radio", { name })
    expect(
      screen.getAllByTestId("plan-wizard-upgrade-group")[0]
    ).toHaveTextContent(/Ready for run \d/)
    expect(mode("Just enough")).toBeChecked()
    await userEvent.click(mode("All"))
    expect(mode("All")).toBeChecked()
    expect(
      boxes().every((box) => box.getAttribute("aria-checked") === "true")
    ).toBe(true)
    // The last one: clearing a unit's first upgrade clears its later ones too.
    await userEvent.click(boxes().at(-1)!)
    for (const name of ["Just enough", "All", "None"]) {
      expect(mode(name)).not.toBeChecked()
    }
    await userEvent.click(mode("None"))
    expect(
      boxes().some((box) => box.getAttribute("aria-checked") === "true")
    ).toBe(false)
    await userEvent.click(mode("Just enough"))
    expect(
      screen.queryByTestId("plan-wizard-upgrades-new")
    ).not.toBeInTheDocument()
  })

  it("shows an upgrade's rank change, cost and objectives, and keeps its points when ticks change", async () => {
    renderWizard()
    await searchOver()
    await next()
    const card = () => screen.getAllByTestId("plan-wizard-upgrade").at(-1)!
    const gain = () => /\+[\d,]+ points/.exec(card().textContent)?.[0]
    expect(card()).toHaveTextContent("310 energy")
    expect(card()).toHaveTextContent(/Ready about/)
    expect(
      within(card()).getByTestId("plan-wizard-upgrade-helps")
    ).toHaveTextContent(/Alpha|Beta|Gamma/)
    // One control for every lane: wrapped rows of icons are too close for a tap target each.
    expect(
      within(card()).getByRole("button", { name: /^(Alpha|Beta|Gamma): / })
    ).toBeInTheDocument()
    const before = gain()
    expect(before).toBeDefined()
    await userEvent.click(screen.getByRole("radio", { name: "All" }))
    expect(screen.getByTestId("plan-wizard-summary-ceiling")).toHaveTextContent(
      /\+[\d,]+ from \d+ upgrades?/
    )
    await userEvent.click(screen.getAllByRole("checkbox")[0]!)
    expect(gain()).toBe(before)
  })

  it("adds an upgrade of the player's own, compared with the top suggestion, and takes it out again", async () => {
    renderWizard()
    await searchOver()
    await next()
    await userEvent.click(screen.getByTestId("plan-wizard-add-upgrade-open"))
    const dialog = screen.getByTestId("plan-wizard-add-upgrade")
    expect(
      within(dialog).getByTestId("plan-wizard-add-upgrade-confirm")
    ).toBeDisabled()
    await userEvent.click(
      within(dialog).getByRole("combobox", { name: "Pick a unit" })
    )
    await userEvent.click(
      await screen.findByRole("option", { name: "bloodDante" })
    )
    const preview = within(dialog).getByTestId(
      "plan-wizard-add-upgrade-preview"
    )
    expect(preview).toHaveTextContent(/^\+[\d,]+ points/)
    expect(
      within(preview).getByTestId("plan-wizard-add-upgrade-compare")
    ).toHaveTextContent(/^Top suggestion.+\+[\d,]+ points.*310 energy.*Ready /)
    const gain = /\+[\d,]+ points/.exec(preview.textContent)?.[0]
    await userEvent.click(
      within(dialog).getByTestId("plan-wizard-add-upgrade-confirm")
    )
    expect(screen.getByTestId("plan-wizard-add-upgrade-open")).toHaveFocus()
    const first = () => screen.getAllByTestId("plan-wizard-upgrade")[0]!
    await waitFor(() => expect(first()).toHaveTextContent("Yours"))
    expect(first()).toHaveAttribute("data-unit", "bloodDante")
    expect(first()).toHaveTextContent(gain!)
    expect(within(first()).getByRole("checkbox")).toBeChecked()

    await userEvent.click(
      within(first()).getByTestId("plan-wizard-upgrade-remove")
    )
    await waitFor(() =>
      expect(screen.queryByText("Yours")).not.toBeInTheDocument()
    )
  })

  it("lists an own upgrade that misses the chosen run after that run, not the last one", async () => {
    renderWizard()
    await userEvent.click(screen.getByTestId("plan-wizard-horizon-2"))
    await searchOver()
    await next()
    await userEvent.click(screen.getByTestId("plan-wizard-add-upgrade-open"))
    await userEvent.click(screen.getByRole("combobox", { name: "Pick a unit" }))
    await userEvent.click(
      await screen.findByRole("option", { name: "bloodDante" })
    )
    await userEvent.click(screen.getByTestId("plan-wizard-add-upgrade-confirm"))
    expect(
      await screen.findByRole("heading", { name: /^Ready after run 2/ })
    ).toBeInTheDocument()
  })

  it("searches again without a unit the player does not want, until it is brought back", async () => {
    renderWizard()
    await searchOver()
    await next()
    const units = () =>
      screen
        .queryAllByTestId("plan-wizard-upgrade")
        .map((card) => card.dataset.unit)
    const unwanted = units()[0]
    await userEvent.click(
      screen.getAllByRole("button", { name: /^Don't suggest / })[0]!
    )
    await waitFor(() => expect(units().length).toBeGreaterThan(0))
    expect(units()).not.toContain(unwanted)
    await userEvent.click(
      within(screen.getByTestId("plan-wizard-skipped-units")).getByRole(
        "button"
      )
    )
    await waitFor(() => expect(units()).toContain(unwanted))
    expect(
      screen.queryByTestId("plan-wizard-skipped-units")
    ).not.toBeInTheDocument()
  })

  it("marks upgraded team members at their planned rank and says why a lane has no team", async () => {
    renderWizard()
    await searchOver()
    await next()
    await userEvent.click(screen.getByRole("radio", { name: "All" }))
    await next()
    const upgraded = screen.getAllByTestId("plan-wizard-team-upgraded")
    expect(upgraded[0]).toHaveTextContent(/^Shown at the planned rank: ./)
    const beta = screen
      .getAllByTestId("plan-wizard-lane")
      .find((lane) => lane.dataset.lane === "beta")!
    const empty = within(beta).getByTestId("plan-wizard-lane-empty")
    expect(empty).toHaveTextContent(
      "No team for this laneIts battles can't be estimated yet."
    )
    expect(
      within(empty).getByRole("link", { name: "See the units for Beta" })
    ).toHaveAttribute("href", `/legendary-events/${utharEvent.id}/teams`)
  })

  it("opens on the plan just created, not on a new search from its teams", async () => {
    const first = renderWizard()
    await searchOver()
    await next()
    // One of the suggestions, so the plan differs from what the search would pick.
    await userEvent.click(screen.getByRole("radio", { name: "None" }))
    await userEvent.click(screen.getAllByRole("checkbox")[0]!)
    const chosen = screen.getAllByTestId("plan-wizard-upgrade")[0]!.dataset.unit
    await userEvent.click(screen.getByTestId("plan-wizard-skip-teams"))
    await userEvent.click(screen.getByTestId("plan-wizard-create"))
    await screen.findByTestId("plan-wizard-created")
    first.unmount()

    renderWizard()
    await searchOver()
    await next()
    const ticked = screen
      .getAllByTestId("plan-wizard-upgrade")
      .filter((card) => within(card).queryByRole("checkbox", { checked: true }))
    expect(ticked.map((card) => card.dataset.unit)).toEqual([chosen])
  })

  it("asks for the Onslaught sector when ascensions needed one", async () => {
    MISSING_ONSLAUGHT.add("Xenos")
    renderWizard()
    await searchOver()
    await next()
    const notice = screen.getByTestId("plan-wizard-upgrades-onslaught")
    // One line until opened, so the upgrades list leads (LE audit 4, W3).
    expect(notice).not.toHaveAttribute("open")
    await userEvent.click(
      within(notice).getByText("Onslaught shards not counted for 1 alliance")
    )
    expect(notice).toHaveAttribute("open")
    expect(notice).toHaveTextContent(/Xenos units are left out or look slower/)
    expect(
      within(notice).getByRole("link", { name: "Set Onslaught progress" })
    ).toHaveAttribute("href", "/my-game/onslaught")
  })

  it("says how many units the planning settings left out, until it is turned off from there", async () => {
    api.preferences = ["PlanRaidableOnly"]
    renderWizard(SOURCE, "", { authenticated: true })
    await userEvent.click(screen.getByTestId("plan-wizard-horizon-3"))
    await searchOver()
    await next()
    const note = screen.getByTestId("plan-wizard-upgrades-left-out")
    await userEvent.click(
      within(note).getByText(
        "Your planning settings left out upgrades for 2 units"
      )
    )
    await userEvent.click(
      within(note).getByRole("button", { name: "Open planning settings" })
    )
    const toggle = await screen.findByTestId("planning-settings-raidable-only")
    expect(toggle).toBeChecked()

    await userEvent.click(toggle)

    await waitFor(() =>
      expect(
        screen.queryByTestId("plan-wizard-upgrades-left-out")
      ).not.toBeInTheDocument()
    )
    // Still on the step, with the dialog open until the player closes it.
    expect(toggle).not.toBeChecked()
    expect(screen.getByTestId("plan-wizard-upgrades")).toBeInTheDocument()
  })

  it("plans anyway for a target out of reach, and back", async () => {
    renderWizard()
    await searchOver()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option").at(-1)!
    )
    await next()
    const offer = screen.getByTestId("plan-wizard-upgrades-anyway-offer")
    await userEvent.click(
      within(offer).getByRole("button", { name: "Plan anyway" })
    )
    expect(
      await screen.findByTestId("plan-wizard-upgrades-anyway")
    ).toHaveTextContent("Planning anyway")
    expect(
      screen.queryByTestId("plan-wizard-upgrades-anyway-offer")
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole("button", { name: "Show only upgrades ready in time" })
    )
    expect(
      screen.queryByTestId("plan-wizard-upgrades-anyway")
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId("plan-wizard-upgrades-anyway-offer")
    ).toBeInTheDocument()
  })

  it("says why the upgrades stop short of a target out of reach", async () => {
    renderWizard()
    await searchOver()
    await userEvent.click(
      screen.getAllByTestId("plan-wizard-target-option").at(-1)!
    )
    await next()
    expect(
      screen.getByTestId("plan-wizard-upgrades-shortfall")
    ).toHaveTextContent("No other upgrade adds points by the end of run 3.")
  })

  it("shows no Onslaught notice when nothing was left out", async () => {
    renderWizard()
    await searchOver()
    await next()
    expect(
      screen.queryByTestId("plan-wizard-upgrades-onslaught")
    ).not.toBeInTheDocument()
  })

  it("shows one lane at a time on narrow screens, picked with the event page's lane control", async () => {
    setViewportWidth(390)
    FARMING.status = "unavailable"
    renderWizard()
    await next()
    await next()
    const picker = screen.getByTestId("plan-wizard-lane-picker")
    const alpha = within(picker).getByRole("radio", { name: "Alpha" })
    expect(alpha).toBeChecked()
    const shown = () =>
      screen
        .getAllByTestId("plan-wizard-lane")
        .filter((lane) => !lane.classList.contains("hidden"))
        .map((lane) => lane.dataset.lane)
    expect(shown()).toEqual(["alpha"])
    await userEvent.click(within(picker).getByRole("radio", { name: "Beta" }))
    expect(shown()).toEqual(["beta"])
  })

  it("still plans to the live run when the user picks it", async () => {
    renderWizard()
    const run2 = screen.getByTestId("plan-wizard-horizon-2")
    await userEvent.click(run2)
    expect(run2).toBeChecked()
    expect(
      screen.getByRole("heading", { name: /reach by Oct 11\?/ })
    ).toBeInTheDocument()
    // The heading already names the announced date.
    expect(screen.queryByTestId("plan-wizard-deadline")).not.toBeInTheDocument()
    // Review names the same last playable day.
    await searchOver()
    await next()
    await next()
    await next()
    expect(screen.getByTestId("plan-wizard-review-summary")).toHaveTextContent(
      / by Oct 11/
    )
  })
})
