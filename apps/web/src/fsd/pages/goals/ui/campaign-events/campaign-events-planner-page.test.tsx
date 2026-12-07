import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"
import type { PlanEventTrack } from "@/features/goal-planning"

import { CampaignEventsPlannerPage } from "./campaign-events-planner-page"

const usePlanInsights = vi.fn()
const useGlobalGoalPlan = vi.fn()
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
  tier: "standard" | "extremis",
  coverage: number,
  energy: number
): PlanEventTrack => ({
  id: `${eventId}:${tier}`,
  eventId,
  label,
  tier,
  spot: spot(coverage, energy),
  goalIds: ["g1"],
  materials: [
    {
      resourceId:
        "upgMythic" as PlanEventTrack["materials"][number]["resourceId"],
      count: 4,
      battleId: "b" as PlanEventTrack["materials"][number]["battleId"],
      campaignGroupId:
        eventId as PlanEventTrack["materials"][number]["campaignGroupId"],
      type: tier === "extremis" ? "Extremis" : "Standard",
      challenge: tier === "extremis",
      nodeNumber: 2,
      runs: 8,
      energy,
      goalIds: ["g1"],
    },
  ],
})

const insights = (reached: PlanEventTrack[], all: PlanEventTrack[]) => ({
  loading: false,
  isError: false,
  retry: vi.fn(),
  result: { eventTracks: reached, allLocations: { eventTracks: all } },
})

describe("Campaign Events planner page", () => {
  beforeEach(() => {
    registeredTours.length = 0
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
    usePlanInsights.mockReturnValue(
      insights(
        [admechExtremis, tyranidsExtremis, admechStandard],
        [admechExtremis, tyranidsExtremis, admechStandard]
      )
    )
  })

  it("ranks the Extremis tracks first and opens one to its materials, battle, energy and goals", async () => {
    const user = userEvent.setup()
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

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

  it("offers every battle when no reached battle drops what the goals need", async () => {
    const user = userEvent.setup()
    usePlanInsights.mockReturnValue(
      insights([], [track("eventCampaign3", "Sororitas", "extremis", 0.2, 30)])
    )
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    expect(
      screen.getByTestId("campaign-events-planner-none")
    ).toHaveTextContent("No reached Extremis battles drop what your goals need")
    await user.click(screen.getByRole("button", { name: "Show all battles" }))
    expect(screen.getByText("Sororitas")).toBeInTheDocument()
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

  it("links to the event progress when no reached battle drops what the goals need", () => {
    usePlanInsights.mockReturnValue(insights([], []))
    render(<CampaignEventsPlannerPage />, { route: "/plan/campaign-events" })

    expect(
      screen.getByRole("link", { name: "Update event progress" })
    ).toHaveAttribute("href", "/my-game/campaign-events")
  })
})
