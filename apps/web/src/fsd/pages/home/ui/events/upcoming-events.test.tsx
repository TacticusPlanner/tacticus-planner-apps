import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, within } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

import { useHomeEvents } from "../../model/use-home-events"
import { RightNow } from "../right-now/right-now"
import { UpcomingEvents } from "./upcoming-events"

const {
  eventProjectsMock,
  hseMock,
  legendaryMock,
  progressMock,
  incursionWindowMock,
  calendarMock,
  eventShopsMock,
  definitionsMock,
} = vi.hoisted(() => ({
  definitionsMock: vi.fn((): unknown => ({ status: "loading" })),
  eventShopsMock: vi.fn((): unknown => ({ status: "loading" })),
  incursionWindowMock: vi.fn((): unknown => null),
  calendarMock: vi.fn((): unknown => ({ status: "loading" })),
  eventProjectsMock: vi.fn(),
  hseMock: vi.fn(),
  legendaryMock: vi.fn(),
  progressMock: vi.fn(),
}))

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (key: string, values?: Record<string, unknown>) => {
      if (!values) return key
      const shown = Object.entries(values)
        .filter(([name]) => name !== "defaultValue")
        .map(([, value]) => value)
      return shown.length > 0 ? `${key}:${shown.join(",")}` : key
    },
  }),
}))
vi.mock("@/features/daily-raids", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/daily-raids")>()
  return { ...actual, useHomeScreenEventCalendar: () => hseMock() }
})
vi.mock("@/entities/legendary-event", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/entities/legendary-event")>()
  return {
    ...actual,
    useLegendaryEvents: () => legendaryMock(),
    useLegendaryEventsProgress: () => progressMock(),
  }
})
vi.mock("@/features/project-management", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/project-management")>()
  return {
    ...actual,
    useEventProjects: (eventId: string) => eventProjectsMock(eventId),
  }
})
vi.mock("@/shared/local-data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/local-data")>()
  return {
    ...actual,
    useCatalogDataset: (dataset: string, ...rest: unknown[]) =>
      dataset === "events-calendar"
        ? calendarMock()
        : dataset === "event-shops"
          ? eventShopsMock()
          : dataset === "event-definitions"
            ? definitionsMock()
            : (actual.useCatalogDataset as (...args: unknown[]) => unknown)(
                dataset,
                ...rest
              ),
  }
})
vi.mock("@/entities/incursion", () => ({
  useIncursionWindow: () => incursionWindowMock(),
}))
// Tokens have their own tests; this file covers the events half of Right now.
vi.mock("../token-availability/token-availability", () => ({
  TokenAvailability: () => null,
}))
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string, id: string) =>
    ({
      astarLysander: "Lysander",
      votanUthar: "Uthar",
      votanChampion: "Kîmm",
    })[id] ?? id,
}))

const NOW = Date.parse("2026-10-03T12:00:00Z")
const retry = vi.fn()
const entry = (definitionId: string, startUtc: string, endUtc: string) => ({
  definitionId,
  startUtc,
  endUtc,
})
// Machine Hunt live until 2026-10-05T08:00Z; Training Rush starts 2026-10-09T08:00Z.
const hunt = entry(
  "hse-machine-hunt",
  "2026-10-01T08:00:00Z",
  "2026-10-05T08:00:00Z"
)
const rush = entry(
  "hse-training-rush",
  "2026-10-09T08:00:00Z",
  "2026-10-12T08:00:00Z"
)
// Lysander's run 2026-09-29 → 2026-10-06; Uthar's starts 2026-10-11.
const lysander = {
  id: "astarLysander",
  eventStageStartDatesUtc: ["2026-09-29T00:00:00Z"],
}
const uthar = {
  id: "votanUthar",
  eventStageStartDatesUtc: ["2026-10-11T00:00:00Z"],
}

const hseReady = (active: typeof hunt | null, upcoming: (typeof hunt)[]) => ({
  status: "ready",
  active,
  next: upcoming[0] ?? null,
  upcoming,
  instances: [
    ...(active ? [{ entry: active, status: "running" }] : []),
    ...upcoming.map((item) => ({ entry: item, status: "upcoming" })),
  ],
  nowMs: NOW,
})
const legendaryReady = (events: unknown[]) => ({
  status: "ready",
  data: events,
  nowMs: NOW,
  retry,
})
const progressReady = (entries: unknown[] = []) => ({
  status: "ready",
  data: entries,
  retry,
})

function LocationProbe() {
  const { pathname } = useLocation()
  return <span data-testid="current-path">{pathname}</span>
}

function HomeEvents() {
  const events = useHomeEvents()
  return (
    <>
      <RightNow events={events} />
      <UpcomingEvents events={events} />
    </>
  )
}

function renderWidget() {
  return render(
    <MemoryRouter initialEntries={["/home"]}>
      <LocationProbe />
      <Routes>
        <Route element={<HomeEvents />} path="/home" />
        <Route element={<div data-testid="destination" />} path="*" />
      </Routes>
    </MemoryRouter>
  )
}

const currentPath = () => screen.getByTestId("current-path").textContent

const liveTiles = () => screen.queryAllByTestId("home-live-event")
const campaignTile = () => {
  const tile = liveTiles().find((item) => item.dataset.type === "campaignEvent")
  if (!tile) throw new Error("no live Campaign Event tile")
  return tile
}
// A live Campaign Event calendar window, confirmed or projected.
const campaignWindow = (confirmed: boolean) => ({
  status: "ready",
  data: [
    {
      ...entry(
        "campaign-event",
        "2026-10-02T00:00:00Z",
        "2026-10-05T00:00:00Z"
      ),
      confirmed,
    },
  ],
})
const upcomingItems = () =>
  within(screen.getByTestId("home-events-widget")).queryAllByRole("listitem")

describe("Home events (Right now + Upcoming events)", () => {
  beforeEach(() => {
    // The minute clock the hook falls back to when the calendar read fails.
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(NOW)
    hseMock.mockReturnValue(hseReady(hunt, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([lysander, uthar]))
    calendarMock.mockReturnValue({ status: "loading" })
    eventShopsMock.mockReturnValue({ status: "loading" })
    progressMock.mockReturnValue(
      progressReady([
        { id: "astarLysander", currentEventRun: 2, currentPoints: 3410 },
      ])
    )
    eventProjectsMock.mockReturnValue({
      status: "ready",
      projects: [],
      archivedCount: 0,
    })
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it("puts live events in Right now with the Legendary Event's run and points", () => {
    renderWidget()

    const tiles = liveTiles()
    expect(tiles).toHaveLength(2)
    expect(tiles[0]).toHaveAttribute("data-type", "homeScreen")
    expect(tiles[0]).toHaveTextContent("definitions.hse-machine-hunt")
    // Everything in Right now is live, so no tile carries a Live marker.
    expect(screen.queryByTestId("home-events-live-badge")).toBeNull()
    expect(tiles[1]).toHaveAttribute("data-type", "legendaryEvent")
    // The Legendary Event spans both columns, for its points and plan action.
    expect(
      within(screen.getByTestId("home-live-events"))
        .getAllByRole("listitem")
        .at(1)
    ).toHaveClass("col-span-2")
    expect(tiles[1]).toHaveTextContent("Lysander")
    expect(
      within(tiles[1]!).getByTestId("home-events-synced")
    ).toHaveTextContent("home.events.run:2")
    expect(
      within(tiles[1]!).getByTestId("home-events-synced")
    ).toHaveTextContent("home.events.points:3,410")
    expect(tiles[1]).toHaveTextContent("home.events.endsIn")
  })

  it("lists only not-yet-started events in Upcoming events, with countdowns", () => {
    renderWidget()

    const items = upcomingItems()
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent("definitions.hse-training-rush")
    // Read out in full; shown as a compact "5d 20h".
    expect(items[0]).toHaveTextContent("home.events.startsIn:5 days 20 hr")
    expect(items[0]).toHaveTextContent("5d 20h")
    expect(items[1]).toHaveTextContent("Uthar")
    expect(
      within(screen.getByTestId("home-events-widget")).queryByTestId(
        "home-events-live-badge"
      )
    ).toBeNull()
  })

  it("selects and labels rows with one clock when the two sources tick apart", () => {
    legendaryMock.mockReturnValue({
      ...legendaryReady([lysander, uthar]),
      nowMs: NOW + 2 * 86_400_000,
    })
    renderWidget()

    expect(upcomingItems()[0]).toHaveTextContent(
      "home.events.startsIn:5 days 20 hr"
    )
  })

  it("omits run and points for a live Legendary Event without a synced entry", () => {
    progressMock.mockReturnValue(progressReady([]))
    renderWidget()

    const lysanderTile = liveTiles()[1]!
    expect(lysanderTile).toHaveTextContent("Lysander")
    expect(within(lysanderTile).queryByTestId("home-events-synced")).toBeNull()
  })

  it("lists a live Incursion in Right now", () => {
    incursionWindowMock.mockReturnValue({
      status: "live",
      startMs: Date.parse("2026-10-02T00:00:00Z"),
      endMs: Date.parse("2026-10-05T00:00:00Z"),
    })
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    const incursion = liveTiles().find(
      (tile) => tile.dataset.type === "incursion"
    )
    expect(within(incursion!).getByTestId("home-events-row")).toHaveAttribute(
      "href",
      "/my-game/incursions"
    )
    expect(screen.queryByTestId("home-live-none")).toBeNull()
    incursionWindowMock.mockReturnValue(null)
  })

  it("shows a live Campaign Event's countdown only when its end is confirmed", () => {
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))

    calendarMock.mockReturnValue(campaignWindow(false))
    const { unmount } = renderWidget()
    expect(
      within(campaignTile()).getByTestId("home-events-end-unconfirmed")
    ).toHaveTextContent("home.events.endUnconfirmed")
    expect(campaignTile()).not.toHaveTextContent("home.events.endsIn")
    unmount()

    calendarMock.mockReturnValue(campaignWindow(true))
    renderWidget()
    expect(campaignTile()).toHaveTextContent("home.events.endsIn")
    expect(
      within(campaignTile()).queryByTestId("home-events-end-unconfirmed")
    ).toBeNull()
    calendarMock.mockReturnValue({ status: "loading" })
  })

  it("lists a live Quest Event in Right now as Quest: <hero>, opening the Quest tab", async () => {
    calendarMock.mockReturnValue({
      status: "ready",
      data: [
        {
          ...entry("quest", "2026-10-03T00:00:00Z", "2026-10-06T00:00:00Z"),
          parameters: { featuredCharacterId: "votanChampion" },
        },
      ],
    })
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    const tile = liveTiles().find((item) => item.dataset.type === "quest")
    expect(tile).toBeDefined()
    expect(tile).toHaveTextContent("withCharacter:definitions.quest,Kîmm")
    await userEvent.click(within(tile!).getByTestId("home-events-row"))
    expect(currentPath()).toBe("/dailies/quest")
    calendarMock.mockReturnValue({ status: "loading" })
  })

  it("lists the running Guild War phase in Right now and the next one in Upcoming events", async () => {
    calendarMock.mockReturnValue({
      status: "ready",
      data: [
        entry(
          "guild-war-season",
          "2026-10-02T00:00:00Z",
          "2026-10-17T00:00:00Z"
        ),
      ],
    })
    definitionsMock.mockReturnValue({
      status: "ready",
      data: new Map([
        [
          "guild-war-season",
          {
            id: "guild-war-season",
            type: "GuildWarSeason",
            recurrence: null,
            config: {
              warsPerSeason: 6,
              preparationPhaseHours: 24,
              activeFightingPhaseHours: 36,
            },
          },
        ],
      ]),
    })
    renderWidget()

    // War 1's war phase runs 10-03 00:00 to 10-04 12:00; war 2's preparation follows.
    const upcoming = within(screen.getByTestId("home-events-widget"))
      .getAllByTestId("home-events-row")
      .find((row) => row.dataset.type === "guildWar")
    expect(upcoming).toHaveTextContent(
      "withWarPhase:definitions.guild-war-season,details.phases.row:2,details.phases.preparation"
    )
    // Preparation opens Offense too, until Guild War Defense exists.
    expect(upcoming).toHaveAttribute("href", "/guild/war/offense")

    const link = within(screen.getByTestId("home-live-events")).getByRole(
      "link",
      { name: /withWarPhase:.*details\.phases\.row:1,details\.phases\.war/ }
    )
    await userEvent.click(link)
    expect(currentPath()).toBe("/guild/war/offense")
    calendarMock.mockReturnValue({ status: "loading" })
    definitionsMock.mockReturnValue({ status: "loading" })
  })

  it("lists an upcoming Quest Event without a hero in Upcoming events", () => {
    calendarMock.mockReturnValue({
      status: "ready",
      data: [entry("quest", "2026-10-07T00:00:00Z", "2026-10-10T00:00:00Z")],
    })
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    expect(
      screen.getAllByTestId("home-events-row").map((row) => row.dataset.type)
    ).toEqual(["quest", "homeScreen", "legendaryEvent"])
    expect(upcomingItems()[0]).toHaveTextContent("definitions.quest")
    calendarMock.mockReturnValue({ status: "loading" })
  })

  it("lists a live Hero Release Event in Right now and an undated event shop as TBA", () => {
    calendarMock.mockReturnValue({
      status: "ready",
      data: [
        {
          ...entry(
            "new-character-event",
            "2026-10-01T00:00:00Z",
            "2026-10-15T00:00:00Z"
          ),
          occurrenceId: "occ-hre",
          parameters: { featuredCharacterId: "votanChampion" },
        },
      ],
    })
    eventShopsMock.mockReturnValue({
      status: "ready",
      data: [
        {
          id: "december-2026",
          eventKey: "December2026",
          definitionId: null,
          startUtc: null,
          dayCount: 14,
        },
      ],
    })
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    const hre = liveTiles().find((item) => item.dataset.type === "hre")
    if (!hre) throw new Error("no live HRE tile")
    expect(hre).toHaveTextContent(
      "withCharacter:definitions.new-character-event,Kîmm"
    )
    expect(within(hre).getByTestId("home-events-row")).toHaveAttribute(
      "href",
      "/dailies/hre?event=occ-hre"
    )
    const rows = within(
      screen.getByTestId("home-events-widget")
    ).getAllByTestId("home-events-row")
    expect(rows.map((row) => row.dataset.type)).toEqual([
      "homeScreen",
      "legendaryEvent",
      "eventShop",
    ])
    const shop = upcomingItems().at(-1)
    if (!shop) throw new Error("no upcoming rows")
    expect(shop).toHaveTextContent("home.events.startDateTba")
    expect(shop).not.toHaveTextContent("home.events.startsIn")
    expect(within(shop).getByTestId("home-events-row")).toHaveAttribute(
      "href",
      "/plan/event-shop/december-2026"
    )
  })

  it("shows three upcoming rows on a phone until Show more", async () => {
    setViewportWidth(390)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    calendarMock.mockReturnValue({
      status: "ready",
      data: [
        entry("quest", "2026-10-04T00:00:00Z", "2026-10-07T00:00:00Z"),
        entry(
          "new-character-event",
          "2026-10-05T00:00:00Z",
          "2026-10-19T00:00:00Z"
        ),
      ],
    })
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    const types = () =>
      within(screen.getByTestId("home-events-list"))
        .getAllByTestId("home-events-row")
        .map((row) => row.dataset.type)
    // Uthar is pinned into the third row.
    expect(types()).toEqual(["quest", "hre", "legendaryEvent"])
    const toggle = screen.getByTestId("home-events-toggle")
    expect(toggle).toHaveTextContent("home.events.showMore:1")
    expect(screen.queryByTestId("home-events-view-calendar")).toBeNull()

    await user.click(toggle)

    expect(types()).toEqual(["quest", "hre", "homeScreen", "legendaryEvent"])
    expect(toggle).toHaveTextContent("home.events.showLess")

    // Expanded, the card offers the calendar below.
    const calendar = document.createElement("div")
    calendar.id = "home-calendar"
    const scrollIntoView = vi.fn()
    calendar.scrollIntoView = scrollIntoView
    document.body.append(calendar)
    await user.click(screen.getByTestId("home-events-view-calendar"))
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    })
    calendar.remove()
  })

  it("lists an upcoming Incursion in Upcoming events, not Right now", () => {
    incursionWindowMock.mockReturnValue({
      status: "upcoming",
      startMs: Date.parse("2026-10-07T00:00:00Z"),
      endMs: Date.parse("2026-10-10T00:00:00Z"),
    })
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    expect(liveTiles()).toHaveLength(0)
    expect(screen.getByTestId("home-live-none")).toBeInTheDocument()
    expect(
      screen.getAllByTestId("home-events-row").map((row) => row.dataset.type)
    ).toEqual(["incursion", "homeScreen", "legendaryEvent"])
    incursionWindowMock.mockReturnValue(null)
  })

  it("shows the nothing-live note when no event is running", () => {
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    expect(screen.getByTestId("home-live-none")).toHaveTextContent(
      "home.rightNow.nothingLive"
    )
    expect(
      screen.getAllByTestId("home-events-row").map((row) => row.dataset.type)
    ).toEqual(["homeScreen", "legendaryEvent"])
  })

  it("offers the plan wizard for a Legendary Event no project targets", () => {
    renderWidget()

    expect(eventProjectsMock).toHaveBeenCalledWith("votanUthar")
    const [live, upcoming] = screen.getAllByTestId("home-le-plan")
    expect(live).toHaveAttribute(
      "href",
      "/legendary-events/astarLysander/plan/edit?from=home"
    )
    expect(upcoming).toHaveAttribute(
      "href",
      "/legendary-events/votanUthar/plan/edit?from=home"
    )
  })

  it("opens the targeting project, or lists several in a menu", async () => {
    const user = userEvent.setup()
    const linked = (projectId: string, name: string) => ({
      project: { projectId, name },
      goals: 1,
    })
    eventProjectsMock.mockImplementation((eventId: string) => ({
      status: "ready",
      projects:
        eventId === "astarLysander"
          ? [linked("p1", "Lysander push")]
          : [linked("p2", "Uthar A"), linked("p3", "Uthar B")],
      archivedCount: 0,
    }))
    renderWidget()

    expect(screen.getByTestId("home-le-project")).toHaveAttribute(
      "href",
      "/plan/goals?project=p1"
    )
    await user.click(screen.getByTestId("home-le-projects"))
    expect(
      await screen.findByRole("menuitem", { name: "Uthar B" })
    ).toHaveAttribute("href", "/plan/goals?project=p3")
  })

  it.each([
    ["the calendar", "loading", "ready"],
    ["the catalog", "ready", "loading"],
  ])("shows loading bodies while %s read is pending", (_name, hse, le) => {
    hseMock.mockReturnValue(
      hse === "loading" ? { status: "loading" } : hseReady(null, [])
    )
    legendaryMock.mockReturnValue(
      le === "loading"
        ? { status: "loading", nowMs: NOW, retry }
        : legendaryReady([])
    )
    renderWidget()

    expect(screen.getByTestId("home-events-loading")).toBeInTheDocument()
    expect(screen.getByTestId("home-live-loading")).toBeInTheDocument()
  })

  it("shows the error body only when both reads fail", () => {
    hseMock.mockReturnValue({ status: "error" })
    legendaryMock.mockReturnValue({ status: "error", nowMs: NOW, retry })
    renderWidget()

    expect(screen.getByTestId("home-events-error")).toBeInTheDocument()
    expect(screen.getByTestId("home-live-none")).toBeInTheDocument()
    expect(screen.queryByTestId("home-events-row")).toBeNull()
  })

  it("keeps Legendary Event rows and notes the failed calendar read", () => {
    hseMock.mockReturnValue({ status: "error" })
    legendaryMock.mockReturnValue(legendaryReady([uthar]))
    renderWidget()

    expect(screen.getByTestId("home-events-source-failed")).toHaveTextContent(
      "home.events.sourceFailed:home.events.openHse"
    )
    expect(upcomingItems()).toHaveLength(1)
    expect(upcomingItems()[0]).toHaveTextContent("Uthar")
    expect(upcomingItems()[0]).toHaveTextContent(
      "home.events.startsIn:7 days 12 hr"
    )
  })

  it("keeps Home Screen Event rows and notes the failed catalog read", () => {
    legendaryMock.mockReturnValue({ status: "error", nowMs: NOW, retry })
    renderWidget()

    expect(screen.getByTestId("home-events-source-failed")).toHaveTextContent(
      "home.events.openLegendaryEvents"
    )
    expect(liveTiles().map((tile) => tile.dataset.type)).toEqual(["homeScreen"])
    expect(
      within(screen.getByTestId("home-events-widget"))
        .getAllByTestId("home-events-row")
        .map((row) => row.dataset.type)
    ).toEqual(["homeScreen"])
  })

  it("shows the empty body with links to both destinations when nothing is scheduled", () => {
    hseMock.mockReturnValue(hseReady(null, []))
    legendaryMock.mockReturnValue(legendaryReady([]))
    renderWidget()

    const empty = screen.getByTestId("home-events-empty")
    expect(empty).toHaveTextContent("home.events.empty")
    expect(
      within(empty).getByRole("link", { name: "home.events.openHse" })
    ).toHaveAttribute("href", "/dailies/hse")
    expect(
      within(empty).getByRole("link", {
        name: "home.events.openLegendaryEvents",
      })
    ).toHaveAttribute("href", "/legendary-events")
  })

  it("is titled Upcoming events, not the calendar, and the card itself is not a button", () => {
    renderWidget()

    const card = screen.getByTestId("home-events-widget")
    expect(within(card).getByText("home.events.title")).toBeVisible()
    expect(screen.queryByText("home.calendar.title")).toBeNull()
    expect(card).not.toHaveAttribute("role")
    expect(card).not.toHaveAttribute("tabindex")
  })

  it("links See all upcoming to the Legendary Events hub's upcoming groups", async () => {
    const user = userEvent.setup()
    renderWidget()

    const link = within(screen.getByTestId("home-events-widget")).getByRole(
      "link",
      { name: "home.events.seeAllUpcoming" }
    )
    expect(link).toHaveAttribute("href", "/legendary-events#upcoming")

    await user.click(link)
    expect(currentPath()).toBe("/legendary-events")
  })

  it("offers See all upcoming while the events load", () => {
    hseMock.mockReturnValue({ status: "loading" })
    legendaryMock.mockReturnValue({ status: "loading", nowMs: NOW, retry })
    renderWidget()

    expect(screen.getByTestId("home-events-loading")).toBeInTheDocument()
    expect(screen.getByTestId("home-events-see-all")).toHaveAttribute(
      "href",
      "/legendary-events#upcoming"
    )
  })

  it("renders each row as a link to its own destination", () => {
    renderWidget()
    const rows = screen.getAllByTestId("home-events-row")

    expect(rows.map((row) => row.tagName)).toEqual(["A", "A", "A", "A"])
    // An HSE row opens the HSE tab on that very instance.
    expect(rows[0]!.getAttribute("href")).toMatch(/^\/dailies\/hse\?event=/)
    expect(rows[1]).toHaveAttribute("href", "/legendary-events/astarLysander")
  })

  it("opens a row's destination on click, and the card itself navigates nowhere", async () => {
    const user = userEvent.setup()
    renderWidget()

    await user.click(screen.getByText("home.events.title"))
    expect(currentPath()).toBe("/home")

    await user.click(screen.getAllByTestId("home-events-row")[1]!)
    expect(currentPath()).toBe("/legendary-events/astarLysander")
  })

  it("activates a focused row with Enter", async () => {
    const user = userEvent.setup()
    renderWidget()

    screen.getAllByTestId("home-events-row")[0]!.focus()
    await user.keyboard("{Enter}")
    expect(currentPath()).toBe("/dailies/hse")
  })

  it("changes only the displayed local start with the device timezone", () => {
    hseMock.mockReturnValue(hseReady(null, [rush]))
    legendaryMock.mockReturnValue(legendaryReady([]))
    const shown = (timeZone: string) => {
      vi.stubEnv("TZ", timeZone)
      const { unmount } = renderWidget()
      const text = screen.getByTestId("home-events-start").textContent
      const row = screen.getByTestId("home-events-row")
      const summary = [row.getAttribute("data-live"), row.dataset.type]
      unmount()
      return { text, summary }
    }
    const utc = shown("UTC")
    const honolulu = shown("Pacific/Honolulu")
    expect(utc.text).toContain("8:00")
    expect(honolulu.text).toContain("10:00")
    expect(honolulu.text).not.toBe(utc.text)
    expect(honolulu.summary).toEqual(utc.summary)
  })
})
