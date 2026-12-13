import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { HomePage } from "./home-page"

vi.mock("@/shared/tour", () => ({ useAutoStartTourOnce: () => undefined }))
vi.mock("./home-page.tutorial", () => ({
  useHomePageTutorial: () => undefined,
}))
vi.mock("../model/use-home-events", () => ({
  useHomeEvents: () => ({ status: "loading" }),
}))
vi.mock("./right-now/right-now", () => ({
  RightNow: () => <div data-testid="home-right-now" />,
}))
vi.mock("./events/upcoming-events", () => ({
  UpcomingEvents: () => <div data-testid="home-events-widget" />,
}))
vi.mock("./legendary-event/legendary-event-widget", () => ({
  LegendaryEventWidget: () => <div data-testid="home-legendary-event" />,
}))
vi.mock("./projects/projects-widget", () => ({
  ProjectsWidget: () => <div data-testid="home-projects-widget" />,
}))
vi.mock("./raids/raids-widget", () => ({
  RaidsWidget: () => <div data-testid="home-raids-widget" />,
}))
vi.mock("./survey/v2-survey-banner", () => ({
  V2SurveyBanner: () => <div data-testid="home-v2-survey" />,
}))
vi.mock("./whats-new/whats-new-card", () => ({
  WhatsNewCard: () => <div data-testid="home-whats-new" />,
}))
vi.mock("./promo-codes/promo-code-banners", () => ({
  PromoCodeBanners: () => <div data-testid="home-promo-code" />,
}))
vi.mock("./events-calendar/events-calendar", () => ({
  EventsCalendar: () => <div data-testid="events-calendar" />,
}))
vi.mock("./phone/right-now-token-chips", () => ({
  RightNowTokenChips: () => <div data-testid="token-availability" />,
}))
vi.mock("./phone/home-search-field", () => ({
  HomeSearchField: () => <div data-testid="home-search" />,
}))
vi.mock("./phone/home-quick-links", () => ({
  HomeQuickLinks: () => <div data-testid="home-quick-links" />,
}))
vi.mock("./phone/home-notices", () => ({
  HomeNotices: () => <div data-testid="home-notices" />,
}))
vi.mock("./phone/home-events-carousel", () => ({
  HomeEventsCarousel: () => <div data-testid="home-events" />,
}))
vi.mock("./phone/home-guild-card", () => ({
  HomeGuildCard: () => <div data-testid="home-guild" />,
}))
vi.mock("./phone/home-legendary-event-card", () => ({
  HomeLegendaryEventCard: () => <div data-testid="home-legendary-event" />,
}))
const guildCard = vi.hoisted(() => ({ current: null as unknown }))
vi.mock("../model/use-home-guild", () => ({
  useHomeGuildCard: () => guildCard.current,
}))
const isMobileRef = vi.hoisted(() => ({ current: false }))
vi.mock("@workspace/ui/hooks/use-mobile", () => ({
  useIsMobile: () => isMobileRef.current,
}))

/** The test ids of Home's top-level sections, in source order. */
function sectionOrder() {
  return [...screen.getByTestId("home-page").children].map((section) =>
    section.getAttribute("data-testid")
  )
}

describe("HomePage layout", () => {
  it("uses the shared page container, so it gets the same padding as other pages", () => {
    render(<HomePage />)
    const page = screen.getByTestId("home-page")

    // The shell owns the main landmark; the container must not add a second one.
    expect(page.tagName).toBe("DIV")
    expect(page).toHaveClass("p-4", "sm:p-6")
  })

  it("orders the survey banner, What's new, promo codes, Right now, the widgets row, then the calendar", () => {
    isMobileRef.current = false
    render(<HomePage />)
    const order = sectionOrder()

    expect(order).toEqual([
      "home-v2-survey",
      "home-whats-new",
      "home-promo-code",
      "home-right-now",
      "home-widgets-row",
      "events-calendar",
    ])
  })

  it("lays a phone out as search and quick links, notices, Right now, Events, Guild, Legendary Event, then the calendar", async () => {
    isMobileRef.current = true
    guildCard.current = { raid: null, war: null, nowMs: 0 }
    render(<HomePage />)
    await screen.findByTestId("home-search")
    const page = screen.getByTestId("home-page")
    const [top, ...rest] = [...page.children]

    expect(within(top as HTMLElement).getByTestId("home-search")).toBeVisible()
    expect(
      within(top as HTMLElement).getByTestId("home-quick-links")
    ).toBeVisible()
    expect(rest.map((section) => section.getAttribute("data-testid"))).toEqual([
      "home-notices",
      "token-availability",
      "home-events",
      "home-guild",
      "home-legendary-event",
      "events-calendar",
    ])
    // The desktop cards stay off the phone layout.
    expect(screen.queryByTestId("home-widgets-row")).not.toBeInTheDocument()
  })

  it("leaves the Guild card out for a player without a registered guild", async () => {
    isMobileRef.current = true
    guildCard.current = null
    render(<HomePage />)
    await screen.findByTestId("home-search")

    expect(screen.queryByTestId("home-guild")).not.toBeInTheDocument()
  })

  it("stacks Raids, Legendary Event, Upcoming, Projects below lg and shows Raids, Projects, then Legendary Event above Upcoming in one lg row", () => {
    isMobileRef.current = false
    render(<HomePage />)
    const row = screen.getByTestId("home-widgets-row")

    expect(row).toHaveClass("grid", "grid-cols-1", "lg:grid-cols-3")
    const [raids, events, projects] = [...row.children]
    expect(raids).toContainElement(screen.getByTestId("home-raids-widget"))
    expect(raids).toHaveClass("lg:order-1")
    expect(projects).toContainElement(
      screen.getByTestId("home-projects-widget")
    )
    expect(projects).toHaveClass("lg:order-2")
    // One column, split in two: the Legendary Event card first, Upcoming events below it.
    const column = screen.getByTestId("home-events-column")
    expect(events).toBe(column)
    expect(column).toHaveClass("lg:order-3", "flex-col")
    const legendary = screen.getByTestId("home-legendary-event")
    const upcoming = screen.getByTestId("home-events-widget")
    expect(column).toContainElement(legendary)
    expect(column).toContainElement(upcoming)
    expect(
      legendary.compareDocumentPosition(upcoming) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})
