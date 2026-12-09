import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { render, screen, waitFor, within } from "@/test/render"
import { lysanderEvent } from "@/test/fixtures/legendary-events"

import type { HomeLegendaryEventViewModel } from "../../model/legendary-event/home-legendary-event.view-model"
import { LegendaryEventWidget } from "./legendary-event-widget"

const { stateMock, eventProjectsMock } = vi.hoisted(() => ({
  stateMock: vi.fn(),
  eventProjectsMock: vi.fn(),
}))

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    i18n: { language: "en", exists: () => false },
    t: (key: string, values?: Record<string, unknown>) => {
      if (!values) return key
      const shown = Object.entries(values)
        .filter(([name]) => name !== "defaultValue")
        .map(([, value]) => value)
      return shown.length > 0 ? `${key}:${shown.join(",")}` : key
    },
  }),
}))
vi.mock("../../model/legendary-event/use-home-legendary-event", () => ({
  useHomeLegendaryEvent: () => stateMock(),
}))
vi.mock("@/features/project-management", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/features/project-management")>()
  return {
    ...actual,
    useEventProjects: (eventId: string) => eventProjectsMock(eventId),
  }
})
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string, id: string) =>
    ({ astarLysander: "Lysander" })[id] ?? id,
}))

const NOW = Date.parse("2026-12-09T12:00:00Z")
const RUN_2_START = Date.parse("2026-12-13T00:00:00Z")
const RUN_2_END = Date.parse("2026-12-20T00:00:00Z")

type EventState = Extract<HomeLegendaryEventViewModel, { kind: "event" }>

const eventState = (overrides: Partial<EventState> = {}): EventState => {
  const live = overrides.live ?? false
  return {
    kind: "event",
    eventId: "astarLysander",
    live,
    startMs: RUN_2_START,
    endMs: RUN_2_END,
    run: 2,
    synced: {
      kind: "entry",
      tokens: null,
      points: 12_531,
      shards: { kind: "step", step: "fourStars", shards: 90, stepSize: 120 },
      lanes: null,
    },
    row: {
      type: "legendaryEvent",
      key: "le:astarLysander",
      unitId: "astarLysander",
      live,
      startMs: RUN_2_START,
      endMs: RUN_2_END,
      destination: "/legendary-events/astarLysander",
    },
    ...overrides,
  }
}

/** Renders the card and waits for its lazy body to read the state. */
async function renderWidget(state: HomeLegendaryEventViewModel, nowMs = NOW) {
  stateMock.mockClear()
  stateMock.mockReturnValue({ ...state, nowMs })
  const result = render(
    <MemoryRouter>
      <LegendaryEventWidget />
    </MemoryRouter>
  )
  await waitFor(() => expect(stateMock).toHaveBeenCalled())
  return result
}

describe("LegendaryEventWidget", () => {
  beforeEach(() => {
    eventProjectsMock.mockReturnValue({
      status: "ready",
      projects: [],
      archivedCount: 0,
    })
  })

  it("is titled Legendary Event and links to the hub", async () => {
    await renderWidget({ kind: "none" })

    const card = screen.getByTestId("home-legendary-event")
    expect(within(card).getByText("home.legendary.title")).toBeVisible()
    expect(
      within(card).getByRole("link", { name: "home.legendary.allEvents" })
    ).toHaveAttribute("href", "/legendary-events")
    expect(screen.getByTestId("home-legendary-event-none")).toHaveTextContent(
      "home.legendary.none"
    )
  })

  it("shows a skeleton while loading and a message when the read fails", async () => {
    const { unmount } = await renderWidget({ kind: "loading" })
    expect(
      screen.getByTestId("home-legendary-event-loading")
    ).toBeInTheDocument()
    unmount()

    await renderWidget({ kind: "error" })
    expect(screen.getByTestId("home-legendary-event-error")).toHaveTextContent(
      "home.legendary.error"
    )
  })

  it("shows the next run's start, its points and shards, and the plan wizard", async () => {
    await renderWidget(eventState())

    const tile = screen.getByTestId("home-legendary-event-tile")
    expect(tile).toHaveTextContent("Lysander")
    expect(
      within(tile).getByTestId("home-legendary-event-run")
    ).toHaveTextContent("home.events.run:2")
    expect(tile).toHaveTextContent("home.events.startsIn:3 days 12 hr")
    expect(screen.queryByTestId("home-legendary-event-live")).toBeNull()
    expect(within(tile).getByTestId("home-events-row")).toHaveAttribute(
      "href",
      "/legendary-events/astarLysander"
    )
    expect(eventProjectsMock).toHaveBeenCalledWith("astarLysander")
    expect(screen.getByTestId("home-le-plan")).toHaveAttribute(
      "href",
      "/legendary-events/astarLysander/plan/edit?from=home"
    )

    expect(screen.getByTestId("home-legendary-event-points")).toHaveTextContent(
      "legendaryEvents:points:12,531"
    )
    expect(screen.queryByTestId("home-legendary-event-tokens")).toBeNull()
    const shards = screen.getByTestId("home-legendary-event-shards")
    expect(shards).toHaveTextContent(
      "home.legendary.toStep:legendaryEvents:outlook.steps.fourStars"
    )
    expect(shards).toHaveTextContent("home.legendary.shards:90,120")
    expect(within(shards).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "75"
    )
    expect(screen.queryByTestId("home-legendary-event-lanes")).toBeNull()
  })

  it("shows a live run with its end, tokens and each lane's objectives", async () => {
    const duringRun = Date.parse("2026-12-15T12:00:00Z")
    const [eviscerate, suppressive] = lysanderEvent.alpha.unitsRestrictions
    if (!eviscerate || !suppressive) throw new Error("expected objectives")
    await renderWidget(
      eventState({
        live: true,
        synced: {
          kind: "entry",
          tokens: { current: 4, max: 12, nextMs: duringRun + 30 * 60_000 },
          points: 12_531,
          shards: { kind: "fullyAscended" },
          lanes: [
            {
              laneId: "alpha",
              pointsEarned: 4000,
              maxPoints: 9000,
              completeBattles: 3,
              battleCount: 18,
              objectives: [
                { objective: eviscerate, cleared: 2 },
                { objective: suppressive, cleared: 8 },
              ],
            },
          ],
        },
      }),
      duringRun
    )

    expect(screen.getByTestId("home-legendary-event-live")).toHaveTextContent(
      "nav.live"
    )
    expect(screen.getByTestId("home-legendary-event-tile")).toHaveTextContent(
      "home.events.endsIn:4 days 12 hr"
    )
    expect(screen.getByTestId("home-legendary-event-tokens")).toHaveTextContent(
      "legendaryEvents:runStatus.tokensNext:legendaryEvents:tokens:4,12,30 min"
    )
    expect(
      screen.getByTestId("home-legendary-event-ascended")
    ).toHaveTextContent("home.legendary.fullyAscended")
    const lane = screen.getByTestId("home-legendary-event-lane")
    expect(lane).toHaveAttribute("data-lane", "alpha")
    expect(
      within(lane).getByTestId("home-legendary-event-lane-battles")
    ).toHaveTextContent("legendaryEvents:laneSummary.battles:3,18")
    expect(
      within(lane)
        .getAllByTestId("home-legendary-event-objective")
        .map((objective) => objective.textContent)
    ).toEqual([
      expect.stringContaining("2/18"),
      expect.stringContaining("8/18"),
    ])
  })

  it("says the next token is ready once its timer ran out since the sync", async () => {
    await renderWidget(
      eventState({
        live: true,
        synced: {
          kind: "entry",
          tokens: { current: 4, max: 12, nextMs: NOW - 60_000 },
          points: 0,
          shards: null,
          lanes: [],
        },
      })
    )
    expect(screen.getByTestId("home-legendary-event-tokens")).toHaveTextContent(
      "legendaryEvents:runStatus.tokensDue"
    )
  })

  it("notes a live run without synced progress, and says nothing before a run", async () => {
    const { unmount } = await renderWidget(
      eventState({ live: true, synced: { kind: "none" } })
    )
    expect(
      screen.getByTestId("home-legendary-event-no-entry")
    ).toHaveTextContent("home.legendary.noEntry")
    unmount()

    await renderWidget(eventState({ synced: { kind: "none" } }))
    expect(screen.queryByTestId("home-legendary-event-no-entry")).toBeNull()
    expect(screen.queryByTestId("home-legendary-event-synced")).toBeNull()

    await renderWidget(eventState({ synced: { kind: "unavailable" } }))
    expect(
      screen.getByTestId("home-legendary-event-synced-unavailable")
    ).toBeInTheDocument()
  })

  it("opens the targeting project instead of the wizard", async () => {
    eventProjectsMock.mockReturnValue({
      status: "ready",
      projects: [{ project: { projectId: "p1", name: "Lysander push" } }],
      archivedCount: 0,
    })
    await renderWidget(eventState())

    expect(screen.getByTestId("home-le-project")).toHaveAttribute(
      "href",
      "/plan/goals?project=p1"
    )
    expect(screen.queryByTestId("home-le-plan")).toBeNull()
    // The plan action sits beside the tile's link, not inside it.
    await userEvent.setup().hover(screen.getByTestId("home-le-project"))
    expect(
      within(screen.getByTestId("home-events-row")).queryByTestId(
        "home-le-project"
      )
    ).toBeNull()
  })
})
