import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { act, render, screen } from "@/test/render"
import { ready } from "@/test/fixtures/daily-raids"

import { emptyRaidsFilters } from "@/features/daily-raids"
import type { DailiesOutletContext } from "./dailies-layout"
import { TodayPage } from "./today-page"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

const { dailyRaidsArgs, plan } = vi.hoisted(() => ({
  dailyRaidsArgs: [] as unknown[][],
  plan: { hasManualRaids: false, hasActiveEventBattles: false },
}))

vi.mock("@/features/daily-raids", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/daily-raids")>()
  return {
    ...actual,
    useDailyRaids: (...args: unknown[]) => {
      dailyRaidsArgs.push(args)
      return {
        ...ready(),
        hasManualRaids: plan.hasManualRaids,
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
    </MemoryRouter>
  )
}

const raidsFilters = () =>
  readPreference(storedPreference("dailies", "raidsFilters"))

const lastQuickFilters = () =>
  (dailyRaidsArgs.at(-1)?.[1] as { quickFilters: unknown }).quickFilters

describe("Today quick filters", () => {
  beforeEach(() => {
    dailyRaidsArgs.length = 0
    plan.hasManualRaids = false
    plan.hasActiveEventBattles = false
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

  it("turns chips on together, explains each and remembers them on this device", async () => {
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
    expect(readPreference(storedPreference("dailies", "quickFilters"))).toBe(
      "combineGoals"
    )

    await user.click(screen.getByTestId("today-quick-filter-fewerRaids"))
    expect(lastQuickFilters()).toEqual({
      fewerRaids: true,
      combineGoals: true,
      raidableOnly: false,
    })
    expect(
      screen.getByTestId("today-quick-filter-note-fewerRaids")
    ).toBeInTheDocument()
    expect(readPreference(storedPreference("dailies", "quickFilters"))).toBe(
      "fewerRaids,combineGoals"
    )

    await user.click(screen.getByTestId("today-quick-filter-combineGoals"))
    await user.click(screen.getByTestId("today-quick-filter-fewerRaids"))
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: false,
    })
    expect(
      readPreference(storedPreference("dailies", "quickFilters"))
    ).toBeUndefined()
  })

  it("restores the remembered chips when Today opens again", () => {
    writePreference(
      storedPreference("dailies", "quickFilters"),
      "fewerRaids,nope"
    )
    renderToday()
    expect(lastQuickFilters()).toEqual({
      fewerRaids: true,
      combineGoals: false,
      raidableOnly: false,
    })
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

  it("offers Raidable only only while today's plan raids a manual battle", async () => {
    renderToday()
    expect(
      screen.queryByTestId("today-quick-filter-raidableOnly")
    ).not.toBeInTheDocument()

    plan.hasManualRaids = true
    const user = userEvent.setup()
    renderToday()
    await user.click(
      screen.getAllByTestId("today-quick-filter-raidableOnly")[0]!
    )
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: true,
    })
  })

  it("keeps Raidable only visible while it is on, so it can be turned off", () => {
    writePreference(storedPreference("dailies", "quickFilters"), "raidableOnly")
    renderToday()
    expect(lastQuickFilters()).toEqual({
      fewerRaids: false,
      combineGoals: false,
      raidableOnly: true,
    })
    expect(
      screen.getByTestId("today-quick-filter-raidableOnly")
    ).toHaveAttribute("data-state", "on")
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
    // Not a planning option: nothing is stored with the other chips or passed to the plan.
    expect(
      readPreference(storedPreference("dailies", "quickFilters"))
    ).toBeUndefined()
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

  it("starts the dashboard over at the daily reset", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-23T23:59:30Z") })
    try {
      renderToday()
      const yesterday = screen.getByTestId("today-page")
      act(() => {
        vi.advanceTimersByTime(60_000)
      })
      expect(screen.getByTestId("today-page")).not.toBe(yesterday)
    } finally {
      vi.useRealTimers()
    }
  })
})
