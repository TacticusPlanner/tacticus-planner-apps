import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen } from "@/test/render"
import { ready } from "@/test/fixtures/daily-raids"

import { emptyRaidsFilters, setVisitRaidOptions } from "@/features/daily-raids"
import type { DailiesOutletContext } from "./dailies-layout"
import { TodayPage } from "./today-page"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

const { dailyRaidsArgs, plan, api } = vi.hoisted(() => ({
  dailyRaidsArgs: [] as unknown[][],
  plan: { hasActiveEventBattles: false },
  api: { getSettings: vi.fn(), putSettings: vi.fn() },
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.path !== "/api/v1/settings")
        throw new Error(`Unexpected call ${call.method} ${call.path}`)
      return call.method === "GET"
        ? api.getSettings()
        : api.putSettings(call.body)
    }),
  }
})

vi.mock("@/features/daily-raids", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/daily-raids")>()
  return {
    ...actual,
    useDailyRaids: (...args: unknown[]) => {
      dailyRaidsArgs.push(args)
      return {
        ...ready(),
        hasActiveEventBattles: plan.hasActiveEventBattles,
      }
    },
  }
})
vi.mock("./campaign-event-status", () => ({
  CampaignEventTile: () => null,
}))
vi.mock("../model/today-shop-recommendations", () => ({
  TODAY_SHOPS_ID: "today-shops",
  useTodayShopRecommendations: () => ({ status: "no-goals" }),
}))
vi.mock("./today-shops", () => ({
  TodayShops: () => null,
}))
vi.mock("@/shared/tour", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/tour")>()),
  useTourPageSteps: vi.fn(),
}))

function Search() {
  return <span data-testid="search">{useLocation().search}</span>
}

function renderToday(entry = "/") {
  const context: DailiesOutletContext = {
    projects: [],
    projectId: undefined,
    setProjectId: vi.fn(),
    projectsUnavailable: false,
    projectsError: false,
    retryProjects: vi.fn(),
  }
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/" element={<Outlet context={context} />}>
          <Route
            index
            element={
              <>
                <TodayPage />
                <Search />
              </>
            }
          />
        </Route>
      </Routes>
    </MemoryRouter>,
    { auth: { authenticated: true } }
  )
}

const stored = {
  dailyEnergy: 288,
  xpBookRarity: "Legendary",
  preferences: [] as string[],
  revision: 3,
}

const raidsFilters = () =>
  readPreference(storedPreference("dailies", "raidsFilters"))

const lastQuickFilters = () =>
  (dailyRaidsArgs.at(-1)?.[1] as { quickFilters: unknown }).quickFilters

describe("Today quick filters", () => {
  beforeEach(() => {
    dailyRaidsArgs.length = 0
    setVisitRaidOptions({})
    plan.hasActiveEventBattles = false
    api.getSettings.mockReset().mockResolvedValue(stored)
    api.putSettings
      .mockReset()
      .mockImplementation((body: typeof stored) =>
        Promise.resolve({ ...body, revision: body.revision + 1 })
      )
  })

  it("starts with both chips off and no note", () => {
    renderToday()
    expect(screen.getByTestId("today-quick-filters")).toBeInTheDocument()
    // "Ignore goals" belongs to the HSE tab.
    expect(screen.queryByTestId("today-quick-filter-ignoreGoals")).toBeNull()
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: false,
    })
    expect(
      screen.queryByTestId("today-quick-filter-note-fewerRaids")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("search")).toHaveTextContent("")
  })

  it("turns chips on together, explains each and saves nothing", async () => {
    const user = userEvent.setup()
    renderToday()

    await user.click(screen.getByTestId("today-quick-filter-combineGoals"))
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: true,
      raidableOnly: false,
    })
    expect(
      screen.getByTestId("today-quick-filter-note-combineGoals")
    ).toBeInTheDocument()
    expect(screen.getByTestId("search")).toHaveTextContent("")

    await user.click(screen.getByTestId("today-quick-filter-fewerRaids"))
    expect(lastQuickFilters()).toEqual({
      fewerRaids: true,
      combineGoals: true,
      raidableOnly: false,
    })
    expect(
      screen.getByTestId("today-quick-filter-note-fewerRaids")
    ).toBeInTheDocument()

    await user.click(screen.getByTestId("today-quick-filter-combineGoals"))
    await user.click(screen.getByTestId("today-quick-filter-fewerRaids"))
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: false,
    })
  })

  it("keeps the chips when Today opens again in the same visit", async () => {
    const user = userEvent.setup()
    const { unmount } = renderToday()
    await user.click(screen.getByTestId("today-quick-filter-fewerRaids"))
    unmount()

    renderToday()

    expect(lastQuickFilters()).toMatchObject({ fewerRaids: true })
    expect(screen.getByTestId("today-quick-filter-fewerRaids")).toHaveAttribute(
      "data-state",
      "on"
    )
  })

  it("reopens Bonus raids on its top 3 when a quick filter changes", async () => {
    const user = userEvent.setup()
    renderToday()

    await user.click(screen.getByRole("button", { name: "Show 1 more" }))
    expect(
      screen.getByRole("button", { name: "Show less" })
    ).toBeInTheDocument()

    await user.click(screen.getByTestId("today-quick-filter-combineGoals"))
    expect(
      screen.queryByRole("button", { name: "Show less" })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Show 1 more" })
    ).toBeInTheDocument()
  })

  it("starts from the account's settings, and each chip switches one to its opposite for this visit", async () => {
    api.getSettings.mockResolvedValue({
      ...stored,
      preferences: ["PlanCombineGoals", "PlanRaidableOnly"],
    })
    const user = userEvent.setup()
    renderToday()

    const byPriority = await screen.findByRole("button", {
      name: "By priority",
    })
    expect(byPriority).toHaveAttribute("data-state", "off")
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: true,
      raidableOnly: true,
    })

    await user.click(byPriority)
    await user.click(
      screen.getByRole("button", { name: "With manual battles" })
    )

    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: false,
    })
    expect(byPriority).toHaveAttribute("data-state", "on")
    expect(api.putSettings).not.toHaveBeenCalled()
  })

  it("offers CE nodes only while a campaign event with reached nodes is running, as a shortcut to the locations filter", async () => {
    const { unmount } = renderToday()
    expect(
      screen.queryByTestId("today-quick-filter-ceNodesOnly")
    ).not.toBeInTheDocument()
    unmount()

    writePreference(storedPreference("dailies", "raidsFilters"), {
      ...emptyRaidsFilters,
      slots: [5],
      campaignTypes: ["Mirror"],
    })
    plan.hasActiveEventBattles = true
    const user = userEvent.setup()
    renderToday()
    const chip = screen.getByTestId("today-quick-filter-ceNodesOnly")
    await user.click(chip)
    expect(raidsFilters()).toEqual({
      ...emptyRaidsFilters,
      slots: [5],
      campaignTypes: ["Extremis", "Standard"],
    })
    // Not a planning option: nothing is passed to the plan.
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: false,
    })
    expect(chip).toHaveAttribute("data-state", "on")

    await user.click(chip)
    expect(raidsFilters()).toEqual({ ...emptyRaidsFilters, slots: [5] })
    expect(chip).toHaveAttribute("data-state", "off")
  })

  it("is on while the locations filter is exactly Standard and Extremis, and then stays visible", () => {
    writePreference(storedPreference("dailies", "raidsFilters"), {
      ...emptyRaidsFilters,
      campaignTypes: ["Standard", "Extremis"],
    })
    const { unmount } = renderToday()
    expect(
      screen.getByTestId("today-quick-filter-ceNodesOnly")
    ).toHaveAttribute("data-state", "on")
    unmount()

    writePreference(storedPreference("dailies", "raidsFilters"), {
      ...emptyRaidsFilters,
      campaignTypes: ["Standard"],
    })
    renderToday()
    expect(
      screen.queryByTestId("today-quick-filter-ceNodesOnly")
    ).not.toBeInTheDocument()
  })
})
