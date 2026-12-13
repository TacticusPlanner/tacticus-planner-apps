import { fireEvent } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"

import type { HomeEventRow } from "../../model/select-home-events"
import { HomeEventsCarousel } from "./home-events-carousel"
import { HomeGuildCard } from "./home-guild-card"
import { HomeNotices } from "./home-notices"
import { HomeQuickLinks } from "./home-quick-links"
import { HomeSearchField } from "./home-search-field"

const { captureEvent, requestSearch } = vi.hoisted(() => ({
  captureEvent: vi.fn(),
  requestSearch: vi.fn(),
}))

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (key: string) => key,
  }),
}))
vi.mock("@/shared/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/analytics")>()),
  useAnalyticsActions: () => ({ captureEvent }),
}))
vi.mock("@/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib")>()),
  requestNavigationSearch: requestSearch,
}))
vi.mock("../../model/events/use-home-event-name", () => ({
  useHomeEventName: () => (row: HomeEventRow) => `name:${row.type}`,
}))
vi.mock("../survey/v2-survey-banner", () => ({
  V2SurveyBanner: () => <div data-testid="survey" />,
}))
vi.mock("../promo-codes/promo-code-banners", () => ({
  PromoCodeBanners: () => <div data-testid="promo" />,
}))
vi.mock("../whats-new/whats-new-card", () => ({
  WhatsNewCard: () => null,
}))
vi.mock("@/widgets/app-install", () => ({
  InstallAppCard: () => <div data-testid="install" />,
}))

const NOW = Date.parse("2026-12-13T12:00:00Z")
const HOUR = 3_600_000

const hse: HomeEventRow = {
  type: "homeScreen",
  key: "hse",
  live: true,
  startMs: NOW - HOUR,
  endMs: NOW + 5 * HOUR,
  destination: "/dailies/hse?event=x",
  definitionId: "training-rush",
  parameters: null,
}
const war: HomeEventRow = {
  type: "guildWar",
  key: "gw",
  live: true,
  startMs: NOW - HOUR,
  endMs: NOW + 2 * HOUR,
  destination: "/guild/war/offense",
  phase: "war",
  war: 6,
}
const quest: HomeEventRow = {
  type: "quest",
  key: "quest",
  live: false,
  startMs: NOW + 48 * HOUR,
  endMs: NOW + 96 * HOUR,
  destination: "/dailies/quest",
  featuredCharacterId: null,
}

const inRouter = (ui: React.ReactNode) =>
  render(<MemoryRouter>{ui}</MemoryRouter>)

beforeEach(() => {
  captureEvent.mockClear()
  requestSearch.mockClear()
})

describe("phone Home cards", () => {
  it("opens the Menu's search from the search field and reports it", () => {
    inRouter(<HomeSearchField />)

    fireEvent.click(screen.getByTestId("home-search"))

    expect(requestSearch).toHaveBeenCalledTimes(1)
    expect(captureEvent).toHaveBeenCalledWith({
      type: "home_item_tapped",
      section: "search",
      target: "search",
      position: 0,
    })
  })

  it("groups three quick links under each Menu section, in Menu order, and reports a tap's place", () => {
    inRouter(<HomeQuickLinks />)

    const groups = ["myGame", "plan", "guild", "library"].map((id) =>
      screen.getByTestId(`home-quick-links-${id}`)
    )
    expect(
      groups.map((group) =>
        within(group)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href"))
      )
    ).toEqual([
      ["/my-game/collection", "/my-game/campaign-events", "/my-game/teams"],
      ["/plan/projects", "/plan/insights", "/plan/schedule"],
      ["/guild/members", "/guild/settings", "/guild/war/history"],
      ["/library/characters", "/library/shops", "/library/raid-bosses"],
    ])

    fireEvent.click(screen.getByTestId("home-quick-link-/plan/insights"))
    expect(captureEvent).toHaveBeenCalledWith({
      type: "home_item_tapped",
      section: "quickLink",
      target: "/plan/insights",
      position: 4,
    })
  })

  it("reports the first swipe of a carousel only once", () => {
    inRouter(<HomeQuickLinks />)
    const carousel = screen.getByTestId("home-quick-links")

    fireEvent.scroll(carousel)
    fireEvent.scroll(carousel)

    expect(captureEvent.mock.calls).toEqual([
      [{ type: "home_carousel_scrolled", carousel: "quickLinks" }],
    ])
  })

  it("stacks the notices in priority order and shows only the first", () => {
    inRouter(<HomeNotices />)

    const notices = screen.getByTestId("home-notices")
    expect(
      [...notices.children].map((child) => child.getAttribute("data-testid"))
    ).toEqual(["survey", "promo", "install"])
    // Tailwind hides every notice after the first; jsdom doesn't apply it, so check the rule.
    expect(notices).toHaveClass("[&>*~*]:hidden", "empty:hidden")
  })

  it("lists live events then upcoming ones with their planner action, leaving Guild War to the Guild card", () => {
    inRouter(
      <HomeEventsCarousel
        events={{
          status: "ready",
          live: [hse, war],
          upcoming: [quest],
          failedSource: null,
          nowMs: NOW,
        }}
      />
    )

    const cards = screen.getAllByTestId("home-event-card")
    expect(cards.map((card) => card.getAttribute("data-type"))).toEqual([
      "homeScreen",
      "quest",
    ])
    expect(cards[0]).toHaveAttribute("href", "/dailies/hse?event=x")
    expect(cards[0]).toHaveTextContent("nav.live")
    expect(cards[0]).toHaveTextContent("home.phone.actions.homeScreen")
    expect(cards[1]).toHaveTextContent("home.phone.upcoming")
    expect(cards[1]).toHaveTextContent("home.phone.actions.quest")

    fireEvent.click(cards[1]!)
    expect(captureEvent).toHaveBeenCalledWith({
      type: "home_item_tapped",
      section: "event",
      target: "quest",
      position: 1,
    })
  })

  it("shows only the Guild card rows that have data", () => {
    const { unmount } = inRouter(
      <HomeGuildCard
        card={{
          raid: {
            tokens: { current: 3, max: 3 },
            bombs: { current: 1, max: 1 },
          },
          war: null,
          nowMs: NOW,
        }}
      />
    )
    expect(screen.getByTestId("home-guild-raid")).toHaveAttribute(
      "href",
      "/dailies/guild-raids"
    )
    expect(screen.queryByTestId("home-guild-war")).not.toBeInTheDocument()
    unmount()

    inRouter(
      <HomeGuildCard
        card={{
          raid: null,
          war: war as Extract<HomeEventRow, { type: "guildWar" }>,
          nowMs: NOW,
        }}
      />
    )
    expect(screen.queryByTestId("home-guild-raid")).not.toBeInTheDocument()
    expect(screen.getByTestId("home-guild-war")).toHaveAttribute(
      "href",
      "/guild/war/offense"
    )
  })
})
