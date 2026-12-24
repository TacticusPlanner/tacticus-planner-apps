import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { act, render, screen, within } from "@/test/render"
import {
  battle,
  offPlanBattle,
  raidedPlan,
  ready,
} from "@/test/fixtures/daily-raids"

import { PageHeaderSettingsSlot, PageHeaderSlotProvider } from "@/shared/ui"

import { SchedulePage } from "./schedule-page"
import { setVisitRaidOptions } from "@/features/daily-raids"
import { storedPreference, writePreference } from "@/shared/lib"

const useDailyRaids = vi.fn()
const useProjects = vi.fn()
const registeredTours: unknown[] = []
const defaultRaidSettings = {
  fewerRaids: false,
  combineGoals: false,
  raidableOnly: false,
}
const raidSettings = { account: defaultRaidSettings }
const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(() => false),
}))

vi.mock("@/features/daily-raids", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/daily-raids")>()
  return {
    ...actual,
    useDailyRaids: (projectId?: string, options?: unknown) =>
      useDailyRaids(projectId, options),
  }
})
vi.mock("@/entities/project", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/entities/project")>()
  return { ...actual, useProjects: () => useProjects() }
})
vi.mock("@/entities/planning-setting", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/entities/planning-setting")>()
  return {
    ...actual,
    useStoredPlanRaidSettings: () => ({
      raid: raidSettings.account,
      ready: true,
    }),
    usePlanningSettings: () => ({
      settings: { dailyEnergy: 288, revision: 1 },
      save: vi.fn(),
    }),
  }
})
// Goals' unlock paths read the whole catalog; the details popover only needs their wording.
const { lockedNodes } = vi.hoisted(() => ({
  lockedNodes: new Map<
    string,
    { battleId: string; distance: string; notes: string[] }[]
  >(),
}))
vi.mock("@/features/goal-planning", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-planning")>()),
  LockedNodesOf: ({
    resourceId,
    children,
  }: {
    resourceId: string
    children: (nodes: unknown[]) => React.ReactNode
  }) => children(lockedNodes.get(resourceId) ?? []),
}))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => registeredTours.push(steps),
}))
vi.mock("@workspace/ui/hooks/use-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

const projects = [
  {
    projectId: "p1",
    name: "Active project",
    color: null,
    status: "Active",
    isDefault: false,
  },
  {
    projectId: "p2",
    name: "Default project",
    color: null,
    status: "Active",
    isDefault: true,
  },
]
const loadedProjects = {
  projects,
  defaultProjectId: "p2",
  fetchState: { status: "success" },
  loading: false,
}

describe("Schedule page", () => {
  beforeEach(() => {
    registeredTours.length = 0
    raidSettings.account = defaultRaidSettings
    setVisitRaidOptions({})
    useDailyRaids.mockReset()
    useDailyRaids.mockReturnValue(ready())
    useProjects.mockReset()
    useProjects.mockReturnValue(loadedProjects)
    useIsMobileMock.mockReturnValue(false)
  })

  it("defaults its own project selection to all goals and narrows on selection", async () => {
    const user = userEvent.setup()
    render(<SchedulePage />)

    expect(useDailyRaids.mock.lastCall?.[0]).toBeUndefined()
    await user.click(screen.getByTestId("schedule-project-select"))
    await user.click(
      await screen.findByRole("option", { name: /Active project/ })
    )
    expect(useDailyRaids.mock.lastCall?.[0]).toBe("p1")
  })

  it("plans with the account's raid order and offers to change it", async () => {
    raidSettings.account = { ...raidSettings.account, combineGoals: true }
    useDailyRaids.mockReturnValue({ ...ready(), combineGoals: true })
    const user = userEvent.setup()
    render(<SchedulePage />, { route: "/plan/schedule" })

    expect(useDailyRaids).toHaveBeenLastCalledWith(undefined, {
      quickFilters: raidSettings.account,
    })
    expect(screen.queryByTestId("schedule-visit-note")).not.toBeInTheDocument()
    await user.click(
      within(screen.getByTestId("schedule-combined-note")).getByRole("button", {
        name: "Change it in Planning settings",
      })
    )
    expect(
      await screen.findByTestId("planning-settings-dialog")
    ).toBeInTheDocument()
  })

  it("names the combined projects when only some goals are combined", () => {
    const block = (
      poolId: string,
      project?: { name: string; color: null }
    ) => ({
      poolId,
      project,
      resourceTotals: new Map(),
      progressByDay: new Map(),
      urgencyByResource: new Map(),
    })
    const event = block("p1", { name: "Event prep", color: null })
    useDailyRaids.mockReturnValue({
      ...ready(),
      combineGoals: false,
      poolsByGoalId: new Map([
        ["a", event],
        ["b", event],
        ["c", block("account")],
      ]),
    })
    render(<SchedulePage />, { route: "/plan/schedule" })

    expect(screen.getByTestId("schedule-combined-note")).toHaveTextContent(
      "Each of these is farmed as its own list, and its counts cover all of its goals: Event prep, Combined goals."
    )
  })

  it("follows the options picked in Raids for this visit, with a note", () => {
    const { unmount } = render(<SchedulePage />, { route: "/plan/schedule" })
    expect(screen.queryByTestId("schedule-visit-note")).not.toBeInTheDocument()
    unmount()

    setVisitRaidOptions({ fewerRaids: true, combineGoals: true })
    render(<SchedulePage />, { route: "/plan/schedule" })

    expect(useDailyRaids).toHaveBeenLastCalledWith(undefined, {
      quickFilters: {
        fewerRaids: true,
        combineGoals: true,
        raidableOnly: false,
      },
    })
    expect(screen.getByTestId("schedule-visit-note")).toHaveTextContent(
      "Fewer raids, Combine goals"
    )
    expect(
      screen.getByRole("link", { name: "Change it in Raids" })
    ).toHaveAttribute("href", "/dailies/raids")
  })

  it("renders the account-wide plan when the project list fails or is empty", () => {
    useProjects.mockReturnValue({
      projects: [],
      defaultProjectId: undefined,
      fetchState: { status: "error", message: "boom" },
      loading: false,
    })
    const { unmount } = render(<SchedulePage />)
    expect(screen.getByTestId("plan-day-1")).toBeInTheDocument()
    expect(screen.queryByTestId("dailies-error")).not.toBeInTheDocument()
    unmount()

    useProjects.mockReturnValue({ ...loadedProjects, projects: [] })
    render(<SchedulePage />)
    expect(screen.getByTestId("plan-day-1")).toBeInTheDocument()
  })

  it("renders the raid states from the goals, not the project list", () => {
    useDailyRaids.mockReturnValue({ status: "no-goals" })
    render(<SchedulePage />)
    expect(screen.getByTestId("dailies-no-goals")).toBeInTheDocument()
    expect(screen.getByTestId("schedule-project-select")).toBeInTheDocument()
  })

  it("has no Raids Filters trigger and shows the unfiltered plan whatever filter Today applied", () => {
    writePreference(storedPreference("dailies", "raidsFilters"), { slots: [5] })
    render(<SchedulePage />)

    expect(screen.queryByTestId("raids-filters")).not.toBeInTheDocument()
    expect(screen.getByTestId("plan-day-1")).toBeInTheDocument()
  })

  it("puts the project selector in the toolbar and opens Planning Settings from the header's Settings button", async () => {
    const user = userEvent.setup()
    render(
      <PageHeaderSlotProvider>
        <PageHeaderSettingsSlot />
        <SchedulePage />
      </PageHeaderSlotProvider>
    )

    expect(
      within(screen.getByTestId("schedule-toolbar")).getByTestId(
        "schedule-project-select"
      )
    ).toBeInTheDocument()
    const trigger = within(
      screen.getByTestId("page-header-settings")
    ).getByRole("button", { name: "Settings" })

    await user.click(trigger)
    expect(
      await screen.findByTestId("planning-settings-dialog")
    ).toBeInTheDocument()
  })

  it("keeps the project selector's text label on mobile", () => {
    useIsMobileMock.mockReturnValue(true)
    render(<SchedulePage />)

    expect(screen.getByTestId("schedule-project-select")).toHaveTextContent(
      /\S/
    )
  })

  describe("partial plan on Raids Plan", () => {
    const page = <SchedulePage />

    it("lists each blocker with its reason and remaining quantity", () => {
      useDailyRaids.mockReturnValue(
        ready({
          blockedGoals: [
            {
              goalId: "g1",
              partial: true,
              blockers: [
                {
                  resourceId: "U2" as never,
                  reason: "NoFarmLocation",
                  remaining: 6,
                },
              ],
            },
          ],
        })
      )
      render(page)

      const blocker = within(screen.getByTestId("plan-blocker-g1"))
      // The unit leads with its portrait and the target shows as icons (names for assistive tech).
      expect(blocker.getByRole("img", { name: "Bellator" })).toBeInTheDocument()
      expect(blocker.getByRole("img", { name: "Gold I" })).toBeInTheDocument()
      expect(
        blocker.getByText(
          /Obtainable work is scheduled; the rest has no supported source/
        )
      ).toBeInTheDocument()
      expect(blocker.getByText(/Day 2.*×6/)).toBeInTheDocument()
      expect(
        blocker.getByText(
          /No accessible farming location provides a required resource\./
        )
      ).toBeInTheDocument()
    })

    it("shows no blocker panel when nothing is blocked", () => {
      render(page)
      expect(screen.queryByTestId("plan-blockers")).not.toBeInTheDocument()
    })
  })

  it("shows no completion date on Raids Plan while a goal is blocked", () => {
    useDailyRaids.mockReturnValue(
      ready({
        blockedGoals: [{ goalId: "g1", partial: false, blockers: [] }],
        planSummary: {
          totalDays: 5,
          totalEnergy: 200,
          totalRaids: 30,
          daysWithUnusedEnergy: 2,
          completionDate: null,
          excludedGoalIds: [],
        },
      })
    )
    render(<SchedulePage />)

    const summary = within(screen.getByTestId("plan-summary"))
    expect(summary.getByText("Not available")).toBeInTheDocument()
    expect(summary.queryByText("Jan 6")).not.toBeInTheDocument()
  })

  it("says which shop-only unlock goals the completion date ignores", () => {
    const base = ready()
    const [goalId, goal] = [...base.goalsById][0]!
    useDailyRaids.mockReturnValue(
      ready({
        planSummary: {
          ...base.planSummary,
          excludedGoalIds: [goalId],
        },
      })
    )
    render(<SchedulePage />)

    const summary = within(screen.getByTestId("plan-summary"))
    expect(summary.getByText("Jan 6")).toBeInTheDocument()
    expect(
      summary.getByText(
        `Completion date ignores 1 shop-only unlock goal (${goal.unitLabel}): its shards come from shops, not raids.`
      )
    ).toBeInTheDocument()
  })

  describe("Raids Plan day strip", () => {
    it("starts with Today, Day 2 and Day 3, and reveals the rest from the strip end", async () => {
      const user = userEvent.setup()
      render(<SchedulePage />)

      expect(screen.getByTestId("plan-day-1")).toBeInTheDocument()
      expect(screen.getByText("Today")).toBeInTheDocument()
      expect(screen.getByTestId("plan-day-3")).toBeInTheDocument()
      expect(screen.queryByTestId("plan-day-4")).not.toBeInTheDocument()
      expect(screen.getByText("200")).toBeInTheDocument()
      expect(screen.getByTestId("plan-days")).toHaveClass("overflow-x-auto")
      // No density toggle, and "Show all days" lives in the strip rather than the summary.
      expect(
        screen.queryByTestId("plan-density-toggle")
      ).not.toBeInTheDocument()
      expect(
        within(screen.getByTestId("plan-summary")).queryByRole("button")
      ).not.toBeInTheDocument()

      const strip = within(screen.getByTestId("plan-days"))
      await user.click(strip.getByRole("button", { name: "Show all days" }))
      expect(screen.getByTestId("plan-day-5")).toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: "Show all days" })
      ).not.toBeInTheDocument()
    })

    it("grows each day card to its contents instead of scrolling inside it", () => {
      render(<SchedulePage />)

      const card = screen.getByTestId("plan-day-1")
      // The viewport-fill height is a floor, not a fixed height, so the page scrolls once.
      expect(card).toHaveClass("min-h-(--plan-card-h,28rem)")
      expect(card).not.toHaveClass("h-(--plan-card-h,28rem)")
      expect(screen.getByTestId("plan-day-1-body")).not.toHaveClass(
        "overflow-y-auto"
      )
      // A long day doesn't stretch its neighbours.
      expect(screen.getByTestId("plan-days")).toHaveClass("items-start")
    })

    it("uses the same strip on mobile", () => {
      useIsMobileMock.mockReturnValue(true)
      render(<SchedulePage />)

      expect(
        within(screen.getByTestId("plan-days")).getByRole("button", {
          name: "Show all days",
        })
      ).toBeInTheDocument()
    })

    it("shows each day's localized date, energy total and energy bar", () => {
      vi.useFakeTimers({ toFake: ["Date"] })
      vi.setSystemTime(new Date(2026, 8, 30, 12))
      try {
        const base = ready({ dailyEnergy: 738 })
        useDailyRaids.mockReturnValue({
          ...base,
          planDays: base.planDays.map((day, index) => ({
            ...day,
            energyTotal: [738, 700, 500, 12, 12][index]!,
          })),
        })
        render(<SchedulePage />)

        expect(
          within(screen.getByTestId("plan-day-1")).getByText("September 30")
        ).toBeInTheDocument()
        expect(
          within(screen.getByTestId("plan-day-2")).getByText("October 1")
        ).toBeInTheDocument()
        const bar = (day: number) =>
          screen.getByTestId(`plan-day-${day}-energy-bar`)
        expect(bar(1)).toHaveStyle({ width: "100%" })
        expect(bar(1)).toHaveClass("bg-success-foreground")
        // Browsers (and jsdom 31+) round the serialized percentage, so compare the number.
        expect(bar(2).style.width).toMatch(/%$/)
        expect(Number.parseFloat(bar(2).style.width)).toBeCloseTo(
          (700 / 738) * 100,
          3
        )
        expect(bar(2)).toHaveClass("bg-warning-foreground")
        expect(bar(3)).toHaveClass("bg-warning-foreground")
      } finally {
        vi.useRealTimers()
      }
    })

    it("mounts a card's grid only once it nears the strip", async () => {
      const user = userEvent.setup()
      const callbacks: IntersectionObserverCallback[] = []
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: IntersectionObserverCallback) {
            callbacks.push(callback)
          }
          observe() {}
          disconnect() {}
        }
      )
      try {
        render(<SchedulePage />)
        await user.click(screen.getByRole("button", { name: "Show all days" }))

        expect(screen.getByTestId("plan-day-4")).toBeInTheDocument()
        expect(screen.queryByTestId("plan-day-4-raids")).not.toBeInTheDocument()
        expect(screen.getByTestId("plan-day-1-raids")).toBeInTheDocument()

        act(() =>
          callbacks.at(-1)!(
            [
              {
                isIntersecting: true,
                target: screen.getByTestId("plan-day-4"),
              } as unknown as IntersectionObserverEntry,
            ],
            {} as IntersectionObserver
          )
        )
        expect(screen.getByTestId("plan-day-4-raids")).toBeInTheDocument()
        expect(screen.queryByTestId("plan-day-5-raids")).not.toBeInTheDocument()
      } finally {
        vi.unstubAllGlobals()
      }
    })

    it("cancels native image dragging so a drag that starts on a cell can scroll the strip", () => {
      render(<SchedulePage />)

      const dragStart = new Event("dragstart", {
        bubbles: true,
        cancelable: true,
      })
      screen.getByTestId("plan-cell-1-U1").dispatchEvent(dragStart)

      expect(dragStart.defaultPrevented).toBe(true)
    })

    it("names the material on hover and opens its details on click", async () => {
      const user = userEvent.setup()
      render(<SchedulePage />)

      const cell = screen.getByTestId("plan-cell-1-U1")
      expect(cell).toHaveAccessibleName("Ceramite, 265 of 500 owned")
      await user.hover(cell)
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Ceramite")

      await user.click(cell)
      const details = await screen.findByRole("dialog", { name: "Ceramite" })
      expect(details).toHaveTextContent("265 of 500 owned")
      expect(details).toHaveTextContent("Needed by Bellator")
      expect(
        within(details).getByRole("list", { name: "Raids" })
      ).toHaveTextContent("Indomitus")
      expect(
        screen.queryByTestId("plan-cell-1-U1-alternatives")
      ).not.toBeInTheDocument()
    })

    it("groups the material's other sources into campaign events and shops, marking locked nodes", async () => {
      const user = userEvent.setup()
      const base = ready()
      const locationsByBattleId = new Map(base.locationsByBattleId)
      locationsByBattleId.set(offPlanBattle, {
        ...locationsByBattleId.get(offPlanBattle)!,
        isEvent: true,
      })
      lockedNodes.set("U1", [
        {
          battleId: offPlanBattle,
          distance: "during the campaign event",
          notes: [],
        },
      ])
      useDailyRaids.mockReturnValue(
        ready({
          locationsByBattleId,
          sourcesByResource: new Map([
            [
              "U1",
              {
                battleIds: [battle, offPlanBattle],
                shops: [
                  {
                    shopId: "arena",
                    rewardQty: 2,
                    currency: "arenaTokens",
                    cost: 150,
                  },
                ],
              },
            ],
          ]),
          eligibleBattleIds: new Set([battle]),
        })
      )
      render(<SchedulePage />)

      await user.click(screen.getByTestId("plan-cell-1-U1"))
      const alternatives = await screen.findByTestId(
        "plan-cell-1-U1-alternatives"
      )
      lockedNodes.clear()
      expect(alternatives).toHaveTextContent("Also available from")
      expect(alternatives).not.toHaveTextContent("Indomitus")
      expect(
        screen.queryByTestId("plan-cell-1-U1-alternatives-campaigns")
      ).not.toBeInTheDocument()
      const events = screen.getByTestId("plan-cell-1-U1-alternatives-events")
      expect(events).toHaveTextContent("Campaign events")
      expect(events).toHaveTextContent("Death Guard")
      expect(events).toHaveTextContent("during the campaign event")
      expect(
        within(events).getByRole("img", { name: "Locked" })
      ).toBeInTheDocument()
      const shops = screen.getByTestId("plan-cell-1-U1-alternatives-shops")
      expect(shops).toHaveTextContent("Shops")
      expect(shops).toHaveTextContent("2× for")
      expect(
        within(shops).getByRole("img", { name: /^2 for 150 / })
      ).toBeInTheDocument()
    })

    it("lists locked nodes closest first and folds a long list behind Show more", async () => {
      const user = userEvent.setup()
      const far = Array.from(
        { length: 5 },
        (_, index) => `far${index}` as never
      )
      const closest = "closest" as never
      lockedNodes.set("U1", [
        { battleId: closest, distance: "3 battles to go", notes: [] },
        {
          battleId: "far0",
          distance: "20 battles to go",
          notes: ["Reach Power Level 50 (you're at 40)"],
        },
      ])
      useDailyRaids.mockReturnValue(
        ready({
          sourcesByResource: new Map([
            ["U1", { battleIds: [battle, ...far, closest], shops: [] }],
          ]),
          eligibleBattleIds: new Set([battle]),
        })
      )
      render(<SchedulePage />)

      await user.click(screen.getByTestId("plan-cell-1-U1"))
      const campaigns = await screen.findByTestId(
        "plan-cell-1-U1-alternatives-campaigns"
      )
      lockedNodes.clear()
      // Four shown, the closest locked node first, then the known one, then the rest in catalog order.
      expect(
        within(campaigns).getAllByRole("img", { name: "Locked" })
      ).toHaveLength(4)
      const text = campaigns.textContent
      expect(text).toMatch(
        /closest.*3 battles to go.*far0.*20 battles to go.*Reach Power Level 50.*far1.*far2/
      )
      expect(text).not.toContain("far3")

      await user.click(
        within(campaigns).getByRole("button", { name: "Show 2 more" })
      )
      expect(
        within(campaigns).getAllByRole("img", { name: "Locked" })
      ).toHaveLength(6)
      expect(
        within(campaigns).getByRole("button", { name: "Show fewer" })
      ).toHaveAttribute("aria-expanded", "true")
    })
  })

  describe("Raids Plan unit filter", () => {
    function planWithLateSecondUnit() {
      const base = ready()
      const late = base.planDays[4]!
      return ready({
        planDays: [
          ...base.planDays.slice(0, 4),
          {
            ...late,
            entries: [
              ...late.entries,
              { ...late.entries[0]!, goalId: "g2", resourceId: "B1" as never },
            ],
          },
        ],
        resourceProgressByDay: new Map(base.resourceProgressByDay).set(
          5,
          new Map([
            ...base.resourceProgressByDay.get(5)!,
            ["g2:B1", { owned: 0, target: 5 }],
          ])
        ),
      })
    }

    it("reveals every day and scrolls to the unit's first day when it is selected", async () => {
      const user = userEvent.setup()
      const scrolled: Element[] = []
      const spy = vi
        .spyOn(HTMLElement.prototype, "scrollIntoView")
        .mockImplementation(function (this: Element) {
          scrolled.push(this)
        })
      useDailyRaids.mockReturnValue(planWithLateSecondUnit())
      render(<SchedulePage />)
      expect(screen.queryByTestId("plan-day-5")).not.toBeInTheDocument()

      try {
        await user.click(screen.getByRole("radio", { name: "Aleph-Null" }))
        expect(scrolled.at(-1)).toBe(screen.getByTestId("plan-day-5"))
      } finally {
        spy.mockRestore()
      }

      expect(screen.getByTestId("plan-day-5")).toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: "Show all days" })
      ).not.toBeInTheDocument()
    })

    it("dims unrelated cells on every card and clears when re-selected", async () => {
      const user = userEvent.setup()
      useDailyRaids.mockReturnValue(raidedPlan([]))
      render(<SchedulePage />)

      const bellator = screen.getByRole("radio", { name: "Bellator" })
      expect(bellator).toHaveAttribute("aria-checked", "false")
      await user.click(bellator)

      expect(bellator).toHaveAttribute("aria-checked", "true")
      // Day 1's B1 cell serves Aleph-Null only; the U cells serve Bellator.
      expect(screen.getByTestId("plan-cell-1-B1")).toHaveAttribute(
        "data-dimmed",
        "true"
      )
      expect(screen.getByTestId("plan-cell-1-U1")).not.toHaveAttribute(
        "data-dimmed"
      )
      expect(screen.getByTestId("plan-cell-2-U2")).not.toHaveAttribute(
        "data-dimmed"
      )

      await user.click(bellator)
      expect(bellator).toHaveAttribute("aria-checked", "false")
      expect(screen.getByTestId("plan-cell-1-B1")).not.toHaveAttribute(
        "data-dimmed"
      )
    })

    it("jumps to a unit's last day beyond the revealed days", async () => {
      const user = userEvent.setup()
      const scrolled: Element[] = []
      const spy = vi
        .spyOn(HTMLElement.prototype, "scrollIntoView")
        .mockImplementation(function (this: Element) {
          scrolled.push(this)
        })
      useDailyRaids.mockReturnValue(planWithLateSecondUnit())
      try {
        render(<SchedulePage />)
        expect(screen.queryByTestId("plan-day-5")).not.toBeInTheDocument()

        await user.click(screen.getByRole("radio", { name: "Aleph-Null" }))
        // Aleph-Null is only scheduled on Day 5, so the two jumps collapse into one.
        await user.click(screen.getByRole("button", { name: "Day 5" }))

        expect(screen.getByTestId("plan-day-5")).toBeInTheDocument()
        expect(scrolled.at(-1)).toBe(screen.getByTestId("plan-day-5"))
      } finally {
        spy.mockRestore()
      }
    })

    it("offers first and last jumps when the unit spans several days", async () => {
      const user = userEvent.setup()
      useDailyRaids.mockReturnValue(planWithLateSecondUnit())
      render(<SchedulePage />)

      await user.click(screen.getByRole("radio", { name: "Bellator" }))
      expect(
        screen.getByRole("button", { name: "← Day 1" })
      ).toBeInTheDocument()
      expect(
        screen.getByRole("button", { name: "Day 5 →" })
      ).toBeInTheDocument()
    })

    it("shows no filter bar without scheduled units", () => {
      const base = ready()
      useDailyRaids.mockReturnValue(
        ready({
          planDays: base.planDays.map((day) => ({ ...day, entries: [] })),
        })
      )
      render(<SchedulePage />)

      expect(screen.queryByTestId("plan-unit-filter")).not.toBeInTheDocument()
    })
  })

  describe("Raids Plan Raided section", () => {
    it("moves exhausted Day-1 cells under a Raided divider after actionable ones, leaving later days alone", () => {
      useDailyRaids.mockReturnValue(
        raidedPlan([
          [battle, 0],
          [offPlanBattle, 3],
        ])
      )
      render(<SchedulePage />)

      const day1 = within(screen.getByTestId("plan-day-1"))
      const main = within(day1.getByTestId("plan-day-1-raids"))
      const raided = within(day1.getByTestId("plan-day-1-raided"))
      expect(main.getByTestId("plan-cell-1-B1")).toBeInTheDocument()
      expect(main.queryByTestId("plan-cell-1-U1")).not.toBeInTheDocument()
      expect(raided.getByTestId("plan-cell-1-U1")).toBeInTheDocument()
      expect(day1.getByTestId("plan-day-1-raided-divider")).toHaveTextContent(
        "Raided"
      )
      expect(
        day1
          .getByTestId("plan-day-1-raids")
          .compareDocumentPosition(day1.getByTestId("plan-day-1-raided"))
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

      // Same battle (B1) on Day 2 is not separated, and Day 2 gets no Raided section.
      expect(
        within(screen.getByTestId("plan-day-2")).getByTestId("plan-cell-2-U2")
      ).toBeInTheDocument()
      expect(screen.queryByTestId("plan-day-2-raided")).not.toBeInTheDocument()
    })

    it("keeps positive and unknown attempts actionable and shows no divider when nothing is raided", () => {
      // B1 has attempts left; B2 has no data at all (unknown, not exhausted).
      useDailyRaids.mockReturnValue(raidedPlan([[battle, 5]]))
      render(<SchedulePage />)

      const main = within(screen.getByTestId("plan-day-1-raids"))
      expect(main.getByTestId("plan-cell-1-U1")).toBeInTheDocument()
      expect(main.getByTestId("plan-cell-1-B1")).toBeInTheDocument()
      expect(
        screen.queryByTestId("plan-day-1-raided-divider")
      ).not.toBeInTheDocument()
      expect(screen.queryByTestId("plan-day-1-raided")).not.toBeInTheDocument()
    })

    it("moves cells between sections when refreshed attempt data changes", () => {
      useDailyRaids.mockReturnValue(raidedPlan([[battle, 3]]))
      const { rerender } = render(<SchedulePage />)
      expect(
        within(screen.getByTestId("plan-day-1-raids")).getByTestId(
          "plan-cell-1-U1"
        )
      ).toBeInTheDocument()

      useDailyRaids.mockReturnValue(raidedPlan([[battle, 0]]))
      rerender(<SchedulePage />)
      expect(
        within(screen.getByTestId("plan-day-1-raided")).getByTestId(
          "plan-cell-1-U1"
        )
      ).toBeInTheDocument()

      useDailyRaids.mockReturnValue(raidedPlan([[battle, 2]]))
      rerender(<SchedulePage />)
      expect(screen.queryByTestId("plan-day-1-raided")).not.toBeInTheDocument()
      expect(
        within(screen.getByTestId("plan-day-1-raids")).getByTestId(
          "plan-cell-1-U1"
        )
      ).toBeInTheDocument()
    })

    it("puts a future-day cell whose need is already met under Raided with a success badge", () => {
      const base = raidedPlan([])
      useDailyRaids.mockReturnValue({
        ...base,
        resourceProgressByDay: new Map(base.resourceProgressByDay).set(
          2,
          new Map([["g1:U2", { owned: 5, target: 5 }]])
        ),
      })
      render(<SchedulePage />)

      const day2 = within(screen.getByTestId("plan-day-2"))
      expect(day2.queryByTestId("plan-day-2-raids")).not.toBeInTheDocument()
      expect(
        within(day2.getByTestId("plan-day-2-raided")).getByTestId(
          "plan-cell-2-U2-progress"
        )
      ).toHaveClass("bg-success")
    })

    it("preserves plan totals and day summary across both sections", () => {
      useDailyRaids.mockReturnValue(
        raidedPlan([
          [battle, 0],
          [offPlanBattle, 3],
        ])
      )
      render(<SchedulePage />)

      const day1 = within(screen.getByTestId("plan-day-1"))
      expect(day1.getByText("12/288")).toBeInTheDocument()
      expect(screen.getByText("200")).toBeInTheDocument()
    })

    it("excludes raided-only units from the day's unit row", () => {
      useDailyRaids.mockReturnValue(raidedPlan([[battle, 0]]))
      render(<SchedulePage />)

      const units = within(screen.getByTestId("plan-day-1-units"))
      expect(units.getByRole("img", { name: "Aleph-Null" })).toBeInTheDocument()
      expect(
        units.queryByRole("img", { name: "Bellator" })
      ).not.toBeInTheDocument()
    })

    it("shows only the Raided section, without empty-plan wording, when every Day-1 cell is raided", () => {
      useDailyRaids.mockReturnValue(
        raidedPlan([
          [battle, 0],
          [offPlanBattle, 0],
        ])
      )
      render(<SchedulePage />)

      const day1 = within(screen.getByTestId("plan-day-1"))
      expect(day1.queryByTestId("plan-day-1-raids")).not.toBeInTheDocument()
      const raided = within(day1.getByTestId("plan-day-1-raided"))
      expect(raided.getByTestId("plan-cell-1-U1")).toBeInTheDocument()
      expect(raided.getByTestId("plan-cell-1-B1")).toBeInTheDocument()
      expect(day1.getByText("12/288")).toBeInTheDocument()
      expect(
        within(screen.getByTestId("plan-day-2")).getByTestId("plan-cell-2-U2")
      ).toBeInTheDocument()
    })
  })

  it("still renders Today when the plan completes during Day 1", () => {
    const state = ready()
    useDailyRaids.mockReturnValue(ready({ planDays: [state.today] }))
    render(<SchedulePage />)
    expect(screen.getByTestId("plan-day-1")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Show all days" })
    ).not.toBeInTheDocument()
  })
})

describe("Schedule page shop purchases", () => {
  const offer = (unit: string) => ({
    offerId: `war:shards_${unit}`,
    shopId: "war",
    rewardType: `shards_${unit}`,
    rewardQty: 5,
    cost: { currency: "guildWarCurrency", amount: 900 },
  })
  const shopEntry = (goalId: string, unit: string, expectedAmount = 10) => ({
    goalId,
    offerId: `war:shards_${unit}`,
    expectedAmount,
  })
  const shopOffersById = new Map([
    ["war:shards_bellator", offer("bellator")],
    ["war:shards_alephNull", offer("alephNull")],
  ]) as never

  beforeEach(() => {
    useDailyRaids.mockReset()
    useProjects.mockReset()
    useProjects.mockReturnValue(loadedProjects)
    useIsMobileMock.mockReturnValue(false)
  })

  it("lists the day's purchases after the Raided section and only on days that have them", () => {
    const base = raidedPlan([
      [battle, 0],
      [offPlanBattle, 3],
    ])
    useDailyRaids.mockReturnValue({
      ...base,
      shopOffersById,
      planDays: [
        { ...base.planDays[0]!, shopEntries: [shopEntry("g1", "bellator")] },
        ...base.planDays.slice(1),
      ],
    })
    render(<SchedulePage />)

    const day1 = within(screen.getByTestId("plan-day-1"))
    expect(day1.getByTestId("plan-day-1-shops-divider")).toHaveTextContent(
      "Shops"
    )
    expect(
      day1
        .getByTestId("plan-day-1-raided")
        .compareDocumentPosition(day1.getByTestId("plan-day-1-shops"))
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    const row = day1.getByTestId("plan-shop-1-war:shards_bellator-bellator")
    // 10 shards at 5 per purchase = 2 purchases; 2 × 900 = 1,800 coins.
    expect(row).toHaveTextContent("≈2× · 10 shards")
    expect(row).toHaveTextContent("1,800")
    expect(
      screen.queryByTestId("plan-day-2-shops-divider")
    ).not.toBeInTheDocument()
    expect(screen.queryByTestId("plan-day-2-shops")).not.toBeInTheDocument()
  })

  it("shows a shop-only unit as a Shops section, a day icon and a filter portrait with no raid cells", () => {
    const base = ready()
    useDailyRaids.mockReturnValue({
      ...base,
      shopOffersById,
      planDays: [1, 2].map((day) => ({
        ...base.planDays[0]!,
        day,
        entries: [],
        shopEntries: [shopEntry("g1", "bellator")],
      })),
    })
    render(<SchedulePage />)

    const day1 = within(screen.getByTestId("plan-day-1"))
    expect(day1.getByTestId("plan-day-1-shops")).toBeInTheDocument()
    expect(day1.queryByTestId("plan-day-1-raids")).not.toBeInTheDocument()
    expect(day1.queryByTestId("plan-day-1-raided")).not.toBeInTheDocument()
    expect(
      within(screen.getByTestId("plan-day-1-units")).getByRole("img", {
        name: "Bellator",
      })
    ).toBeInTheDocument()
    expect(screen.getByTestId("plan-filter-bellator")).toBeInTheDocument()
  })

  it("dims other units' purchases when a unit is selected, and offers its first and last day", async () => {
    const user = userEvent.setup()
    const base = ready()
    useDailyRaids.mockReturnValue({
      ...base,
      shopOffersById,
      planDays: [
        {
          ...base.planDays[0]!,
          day: 1,
          entries: [],
          shopEntries: [
            shopEntry("g1", "bellator"),
            shopEntry("g2", "alephNull"),
          ],
        },
        {
          ...base.planDays[0]!,
          day: 2,
          entries: [],
          shopEntries: [shopEntry("g1", "bellator")],
        },
      ],
    })
    render(<SchedulePage />)

    await user.click(screen.getByTestId("plan-filter-bellator"))

    expect(
      screen.getByTestId("plan-shop-1-war:shards_alephNull-alephNull")
    ).toHaveAttribute("data-dimmed", "true")
    expect(
      screen.getByTestId("plan-shop-1-war:shards_bellator-bellator")
    ).not.toHaveAttribute("data-dimmed")
    expect(
      screen.getByRole("button", { name: /^Day \d+ →$/ })
    ).toBeInTheDocument()
  })
})

describe("Schedule page onslaught runs", () => {
  const run = (goalId: string, runs = 1.5, expectedShards = 6) => ({
    goalId,
    runs,
    expectedShards,
  })
  const warOffer = {
    offerId: "war:shards_bellator",
    shopId: "war",
    rewardType: "shards_bellator",
    rewardQty: 5,
    cost: { currency: "guildWarCurrency", amount: 900 },
  }

  beforeEach(() => {
    useDailyRaids.mockReset()
    useProjects.mockReset()
    useProjects.mockReturnValue(loadedProjects)
    useIsMobileMock.mockReturnValue(false)
  })

  it("lists the runs after the Shops section and only on days that have them", () => {
    const base = ready()
    useDailyRaids.mockReturnValue({
      ...base,
      shopOffersById: new Map([["war:shards_bellator", warOffer]]) as never,
      planDays: [
        {
          ...base.planDays[0]!,
          entries: [],
          shopEntries: [
            {
              goalId: "g1",
              offerId: "war:shards_bellator",
              expectedAmount: 10,
            },
          ],
          onslaughtEntries: [run("g1")],
        },
        { ...base.planDays[1]!, entries: [] },
      ],
    })
    render(<SchedulePage />)

    const day1 = within(screen.getByTestId("plan-day-1"))
    expect(day1.getByTestId("plan-day-1-onslaught-divider")).toHaveTextContent(
      "Onslaught"
    )
    expect(
      day1
        .getByTestId("plan-day-1-shops")
        .compareDocumentPosition(day1.getByTestId("plan-day-1-onslaught"))
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(day1.getByTestId("plan-onslaught-1-bellator")).toHaveTextContent(
      "≈1.5 runs · 6 shards"
    )
    expect(
      screen.queryByTestId("plan-day-2-onslaught-divider")
    ).not.toBeInTheDocument()
    expect(screen.queryByTestId("plan-day-2-onslaught")).not.toBeInTheDocument()
  })

  it("shows an Onslaught-only unit with no raid cells, in the day icons and the filter bar, and dims the others", async () => {
    const user = userEvent.setup()
    const base = ready()
    useDailyRaids.mockReturnValue({
      ...base,
      planDays: [
        {
          ...base.planDays[0]!,
          entries: [],
          onslaughtEntries: [run("g1"), run("g2", 1, 4)],
        },
      ],
    })
    render(<SchedulePage />)

    const day1 = within(screen.getByTestId("plan-day-1"))
    expect(day1.queryByTestId("plan-day-1-raids")).not.toBeInTheDocument()
    expect(day1.queryByTestId("plan-day-1-shops")).not.toBeInTheDocument()
    expect(
      within(screen.getByTestId("plan-day-1-units")).getByRole("img", {
        name: "Bellator",
      })
    ).toBeInTheDocument()

    await user.click(screen.getByTestId("plan-filter-bellator"))

    expect(screen.getByTestId("plan-onslaught-1-alephNull")).toHaveAttribute(
      "data-dimmed",
      "true"
    )
    expect(screen.getByTestId("plan-onslaught-1-bellator")).not.toHaveAttribute(
      "data-dimmed"
    )
  })
})
