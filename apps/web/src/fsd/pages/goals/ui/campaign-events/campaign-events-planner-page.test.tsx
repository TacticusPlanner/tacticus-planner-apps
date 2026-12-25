import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"
import type { PlanEventTrack } from "@/features/goal-planning"

import { CampaignEventsPlannerPage } from "./campaign-events-planner-page"

const usePlanInsights = vi.fn()
const useGlobalGoalPlan = vi.fn()
const useCampaignEventSchedule = vi.fn()
const registeredTours: unknown[] = []

vi.mock("@/features/goal-planning", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/goal-planning")>()),
  usePlanInsights: (scope: unknown) => usePlanInsights(scope),
  useGoalCatalog: () => ({
    upgradesById: new Map([
      ["upgMythic", { label: "Mythic Cog", rarity: "Mythic", crafted: false }],
      ["upgRare", { label: "Rare Gear", rarity: "Rare", crafted: false }],
    ]),
    charactersById: new Map(),
    getEntityName: (_type: string, id: string) =>
      id === "vitruvius" ? "Vitruvius" : id,
  }),
}))
vi.mock("@/entities/goal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/goal")>()),
  useGlobalGoalPlan: () => useGlobalGoalPlan(),
  CreateGoalButton: () => <button type="button">Create goal</button>,
}))
vi.mock("@/entities/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/project")>()),
  useProjects: () => ({
    projects: [],
    defaultProjectId: undefined,
    fetchState: { status: "success" },
    loading: false,
  }),
}))
// The material details popover reads the whole plan; the list only needs its icon.
vi.mock("../shared/goal-resource-details", () => ({
  GoalResourceDetails: ({ label }: { label: string }) => (
    <span data-testid="resource-icon">{label}</span>
  ),
}))
vi.mock("../../model/campaign-events/use-campaign-event-schedule", () => ({
  useCampaignEventSchedule: () => useCampaignEventSchedule(),
}))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => registeredTours.push(steps),
}))

const goal = {
  goalId: "g1",
  entityType: "character",
  entityId: "vitruvius",
  goalType: "Rank",
  globalPriority: 1,
  projectIds: [],
}

const spot = (coverage: number, energy: number) => ({
  resourceCount: 1,
  energy,
  days: energy / 288,
  itemCount: 4,
  coverage,
})

const track = (
  eventId: string,
  label: string,
  tier: PlanEventTrack["tier"],
  coverage: number,
  energy: number,
  reached = true
): PlanEventTrack => ({
  id: `${eventId}:${tier}`,
  eventId,
  label,
  tier,
  spot: spot(coverage, energy),
  goalIds: ["g1"],
  eventOnlyItemCount: tier === "standard" ? 0 : 4,
  lockedItemCount: reached ? 0 : 4,
  materials: [
    {
      resourceId:
        "upgMythic" as PlanEventTrack["materials"][number]["resourceId"],
      count: 4,
      battleId: "b" as PlanEventTrack["materials"][number]["battleId"],
      campaignGroupId:
        eventId as PlanEventTrack["materials"][number]["campaignGroupId"],
      type: tier === "standard" ? "Standard" : "Extremis",
      challenge: tier !== "standard",
      nodeNumber: 2,
      tier: tier === "event" ? "extremis" : tier,
      runs: 8,
      energy,
      goalIds: ["g1"],
      eventOnly: tier !== "standard",
      reached,
    },
  ],
})

const insights = (tracks: PlanEventTrack[]) => ({
  loading: false,
  isError: false,
  retry: vi.fn(),
  result: { eventTracks: tracks },
})

describe("Campaign Events planner page", () => {
  beforeEach(() => {
    registeredTours.length = 0
    useCampaignEventSchedule.mockReturnValue({
      running: null,
      next: null,
      activeEventId: null,
      activeEventName: null,
    })
    useGlobalGoalPlan.mockReturnValue({
      entries: [{ goal }],
      active: [goal],
      loading: false,
      isError: false,
      retry: vi.fn(),
    })
    const admechExtremis = track(
      "eventCampaign1",
      "Admech",
      "extremis",
      0.5,
      80
    )
    const tyranidsExtremis = track(
      "eventCampaign2",
      "Tyranids",
      "extremis",
      0.25,
      40
    )
    const admechStandard = track(
      "eventCampaign1",
      "Admech",
      "standard",
      0.4,
      48
    )
    const admechWhole = track("eventCampaign1", "Admech", "event", 0.6, 70)
    usePlanInsights.mockReturnValue(
      insights([admechWhole, admechExtremis, tyranidsExtremis, admechStandard])
    )
  })

  it("opens on the whole event, naming each material's track", async () => {
    const user = userEvent.setup()
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    const list = screen.getByRole("region", {
      name: "Campaign events ranked for your goals",
    })
    const rows = within(list).getAllByRole("button")
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent("60% of needs")
    await user.click(rows[0] as HTMLElement)
    expect(
      screen.getByTestId("campaign-events-planner-material")
    ).toHaveTextContent("Extremis · Battle 2B")
  })

  it("ranks the Extremis tracks first and opens one to its materials, battle, energy and goals", async () => {
    const user = userEvent.setup()
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })
    await user.click(screen.getByRole("tab", { name: /Extremis/ }))

    const list = screen.getByRole("region", {
      name: "Campaign events ranked for your goals",
    })
    const rows = within(list).getAllByRole("button")
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Admech"),
      expect.stringContaining("Tyranids"),
    ])
    expect(rows[0]).toHaveTextContent("50% of needs")

    await user.click(rows[0] as HTMLElement)
    const material = screen.getByTestId("campaign-events-planner-material")
    expect(material).toHaveTextContent("Mythic Cog")
    expect(material).toHaveTextContent("×4")
    expect(material).toHaveTextContent("Battle 2B")
    expect(material).toHaveTextContent("8 raids")
    expect(material).toHaveTextContent("Only in events")
    expect(rows[0]).toHaveTextContent("4 event-only items")
    expect(
      within(material).getByRole("link", { name: /Vitruvius/ })
    ).toHaveAttribute("href", "/plan/goals?goal=g1")
  })

  it("shows the Standard track on its own tab", async () => {
    const user = userEvent.setup()
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    await user.click(screen.getByRole("tab", { name: /Standard/ }))
    const list = screen.getByRole("region", {
      name: "Campaign events ranked for your goals",
    })
    expect(within(list).getAllByRole("button")).toHaveLength(1)
    expect(list).toHaveTextContent("40% of needs")
  })

  it("opens the tab a link names", async () => {
    render(<CampaignEventsPlannerPage />, {
      route: "/plan/campaign-events",
      initialEntries: ["/plan/campaign-events?track=extremis"],
    })

    expect(
      await screen.findByTestId("campaign-events-planner-tab-extremis")
    ).toHaveAttribute("data-state", "active")
  })

  it("shows a battle the player has not reached as locked and links to the event progress", async () => {
    const user = userEvent.setup()
    usePlanInsights.mockReturnValue(
      insights([track("eventCampaign3", "Sororitas", "event", 0.2, 30, false)])
    )
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    const [row] = within(
      screen.getByRole("region", {
        name: "Campaign events ranked for your goals",
      })
    ).getAllByRole("button")
    expect(row).toHaveTextContent("4 not reached")
    await user.click(row as HTMLElement)
    expect(
      screen.getByTestId("campaign-events-planner-material")
    ).toHaveTextContent("Not reached")
    expect(
      screen.getByRole("link", { name: "Update event progress" })
    ).toHaveAttribute("href", "/my-game/campaign-events")
  })

  it("badges the running event and says when it ends and when the next one starts", async () => {
    const user = userEvent.setup()
    useCampaignEventSchedule.mockReturnValue({
      running: {
        startUtc: "2026-12-01T09:00:00Z",
        endUtc: "2026-12-15T09:00:00Z",
        confirmed: true,
      },
      next: {
        startUtc: "2027-01-28T09:00:00Z",
        endUtc: "2027-02-11T09:00:00Z",
        confirmed: false,
      },
      activeEventId: "eventCampaign2",
      activeEventName: "Tyranids",
    })
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    const schedule = screen.getByTestId("campaign-events-planner-schedule")
    expect(schedule).toHaveTextContent(/Tyranids is running until Dec 15/)
    expect(schedule).toHaveTextContent(
      // The year shows only outside the current one.
      /Next event starts about Jan 28/
    )
    await user.click(screen.getByRole("tab", { name: /Extremis/ }))
    const rows = within(
      screen.getByRole("region", {
        name: "Campaign events ranked for your goals",
      })
    ).getAllByRole("button")
    expect(rows[1]).toHaveTextContent("Running now")
    expect(rows[0]).not.toHaveTextContent("Running now")
  })

  it("names the running event even when it drops nothing the goals need", () => {
    useCampaignEventSchedule.mockReturnValue({
      running: {
        startUtc: "2026-12-01T09:00:00Z",
        endUtc: "2026-12-15T09:00:00Z",
        confirmed: true,
      },
      next: null,
      activeEventId: "eventCampaign5",
      activeEventName: "Blood Angels",
    })
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    expect(
      screen.getByTestId("campaign-events-planner-schedule")
    ).toHaveTextContent(/Blood Angels is running until Dec 15/)
    expect(
      screen.queryByTestId("campaign-events-planner-running")
    ).not.toBeInTheDocument()
  })

  it("asks for a goal when the plan has no active goals", () => {
    useGlobalGoalPlan.mockReturnValue({
      entries: [],
      active: [],
      loading: false,
      isError: false,
      retry: vi.fn(),
    })
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    expect(screen.getByTestId("campaign-events-planner-empty")).toBeVisible()
    expect(screen.getByRole("button", { name: "Create goal" })).toBeVisible()
  })

  it("says so when no event battle drops what the goals need", () => {
    usePlanInsights.mockReturnValue(insights([]))
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    expect(
      screen.getByTestId("campaign-events-planner-none")
    ).toHaveTextContent("No event battles drop what your goals need")
    expect(
      screen.queryByRole("link", { name: "Update event progress" })
    ).not.toBeInTheDocument()
  })
})
