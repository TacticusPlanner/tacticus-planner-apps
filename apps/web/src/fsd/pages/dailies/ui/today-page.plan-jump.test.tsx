import { MemoryRouter, Outlet, Route, Routes } from "react-router"
import type { InitialEntry } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { MockInstance } from "vitest"

import { render, screen } from "@/test/render"
import { ready } from "@/test/fixtures/daily-raids"
import { TODAY_PLAN_JUMP_STATE } from "@/features/daily-raids"

import type { DailiesOutletContext } from "./dailies-layout"
import { TodayPage } from "./today-page"

const { raidsState } = vi.hoisted(() => ({
  raidsState: { loading: false },
}))

vi.mock("@/features/daily-raids", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/daily-raids")>()
  return {
    ...actual,
    useDailyRaids: () => (raidsState.loading ? { status: "loading" } : ready()),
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

const context: DailiesOutletContext = {
  projects: [],
  projectId: undefined,
  setProjectId: vi.fn(),
  projectsUnavailable: false,
  projectsError: false,
  retryProjects: vi.fn(),
}

function todayAt(entry: InitialEntry) {
  return (
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/" element={<Outlet context={context} />}>
          <Route index element={<TodayPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

const jumpEntry = { pathname: "/", state: TODAY_PLAN_JUMP_STATE }

// Scroll requests aimed at the plan area (other parts of the page may scroll their own content).
function planJumps(spy: MockInstance<HTMLElement["scrollIntoView"]>) {
  const plan = screen.getByTestId("today-plan-area")
  return spy.mock.calls.filter((_, index) => spy.mock.contexts[index] === plan)
}

describe("Today plan jump", () => {
  let scrollIntoView: MockInstance<HTMLElement["scrollIntoView"]>

  beforeEach(() => {
    raidsState.loading = false
    // The setup file stubs scrollIntoView on HTMLElement.prototype, which shadows Element's.
    scrollIntoView = vi
      .spyOn(HTMLElement.prototype, "scrollIntoView")
      .mockImplementation(() => {})
  })

  afterEach(() => {
    scrollIntoView.mockRestore()
  })

  it("scrolls the plan into view when the link asks for it", () => {
    render(todayAt(jumpEntry))

    expect(planJumps(scrollIntoView)).toEqual([
      [expect.objectContaining({ block: "start" })],
    ])
  })

  it("waits for the plan to load, then scrolls once", () => {
    raidsState.loading = true
    const { rerender } = render(todayAt(jumpEntry))
    expect(planJumps(scrollIntoView)).toHaveLength(0)

    raidsState.loading = false
    // The same router, so the same history entry: the plan arrives, then later renders.
    rerender(todayAt(jumpEntry))
    rerender(todayAt(jumpEntry))
    expect(planJumps(scrollIntoView)).toHaveLength(1)
  })

  it("stays put without the request", () => {
    render(todayAt("/"))

    expect(planJumps(scrollIntoView)).toHaveLength(0)
  })
})
