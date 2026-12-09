import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"

import { render, screen, waitFor, within } from "@/test/render"
import { lysanderEvent } from "@/test/fixtures/legendary-events"

import type { HomeLegendaryEventViewModel } from "../../model/legendary-event/home-legendary-event.view-model"
import { LegendaryEventWidget } from "./legendary-event-widget"

const { stateMock } = vi.hoisted(() => ({ stateMock: vi.fn() }))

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
vi.mock("@/shared/unit-name", () => ({
  useUnitName: () => (_type: string, id: string) =>
    ({ astarLysander: "Lysander" })[id] ?? id,
}))

const NOW = Date.parse("2026-12-09T12:00:00Z")
const RUN_2_START = Date.parse("2026-12-13T00:00:00Z")
const RUN_2_END = Date.parse("2026-12-20T00:00:00Z")

type EventState = Extract<HomeLegendaryEventViewModel, { kind: "event" }>

const [eviscerate, suppressive] = lysanderEvent.alpha.unitsRestrictions
if (!eviscerate || !suppressive) throw new Error("expected objectives")

const alphaLane = {
  laneId: "alpha" as const,
  pointsEarned: 4000,
  maxPoints: 9000,
  completeBattles: 3,
  battleCount: 18,
  objectives: [
    { objective: eviscerate, cleared: 2 },
    { objective: suppressive, cleared: 8 },
  ],
}

const eventState = (overrides: Partial<EventState> = {}): EventState => ({
  kind: "event",
  eventId: "astarLysander",
  live: false,
  startMs: RUN_2_START,
  endMs: RUN_2_END,
  run: 2,
  synced: {
    kind: "ready",
    shards: { kind: "step", step: "fourStars", shards: 90, stepSize: 120 },
    lanes: [alphaLane],
  },
  ...overrides,
})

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

  it("shows the next run's start, shards and each lane's points before the run, with no plan action", async () => {
    await renderWidget(eventState())

    const header = screen.getByTestId("home-legendary-event-tile")
    expect(header).toHaveAttribute("href", "/legendary-events/astarLysander")
    expect(header).toHaveTextContent("Lysander")
    const run = within(header).getByTestId("home-legendary-event-run")
    expect(run).toHaveTextContent("home.legendary.runShort:2")
    expect(run).toHaveTextContent("home.events.run:2")
    const when = screen.getByTestId("home-legendary-event-when")
    expect(when).toHaveTextContent("home.legendary.startsOn:December 13")
    expect(when).toHaveTextContent("home.legendary.startsIn:3d 12h")
    expect(screen.queryByTestId("home-legendary-event-live")).toBeNull()
    // The card only shows the event: no plan or project action.
    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    ).toEqual(["/legendary-events", "/legendary-events/astarLysander"])

    const shards = screen.getByTestId("home-legendary-event-shards")
    // The step as its rarity and star icons ("To" Legendary 4★), the shards with their icon.
    expect(shards).toHaveTextContent("home.legendary.to")
    expect(
      within(shards).getByTestId("home-legendary-event-step")
    ).toHaveAttribute("data-progression", "Legendary:RedFourStars")
    expect(shards).toHaveTextContent("home.legendary.shards:90,120")
    expect(within(shards).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "75"
    )

    // Before a run each lane is one line: its points as a bar, the share and fully cleared battles.
    const lane = screen.getByTestId("home-legendary-event-lane")
    expect(lane).toHaveAttribute("data-lane", "alpha")
    expect(lane).toHaveTextContent("legendaryEvents:lanes.alpha")
    const points = within(lane).getByTestId("home-legendary-event-lane-points")
    expect(points).toHaveTextContent("44%")
    expect(points).toHaveTextContent("legendaryEvents:laneSummary.battles:3,18")
    expect(within(points).getByRole("progressbar")).toHaveAccessibleName(
      "home.legendary.lanePoints:legendaryEvents:lanes.alpha,4,000,9,000"
    )
    expect(
      within(lane).queryByTestId("home-legendary-event-objective")
    ).toBeNull()
  })

  it("shows a live run with its end, time left and each lane's objectives", async () => {
    const duringRun = Date.parse("2026-12-15T12:00:00Z")
    await renderWidget(
      eventState({
        live: true,
        synced: {
          kind: "ready",
          shards: { kind: "fullyAscended" },
          lanes: [alphaLane],
        },
      }),
      duringRun
    )

    expect(screen.getByTestId("home-legendary-event-live")).toHaveTextContent(
      "nav.live"
    )
    const when = screen.getByTestId("home-legendary-event-when")
    expect(when).toHaveTextContent("home.legendary.endsOn:December 20")
    expect(when).toHaveTextContent("home.legendary.timeLeft:4d 12h")
    expect(
      screen.getByTestId("home-legendary-event-ascended")
    ).toHaveTextContent("home.legendary.fullyAscended")
    const lane = screen.getByTestId("home-legendary-event-lane")
    expect(
      within(lane).queryByTestId("home-legendary-event-lane-points")
    ).toBeNull()
    expect(
      within(lane)
        .getAllByTestId("home-legendary-event-objective")
        .map((objective) => objective.textContent)
    ).toEqual([
      expect.stringContaining("2/18"),
      expect.stringContaining("8/18"),
    ])
  })

  it("says when synced progress can't be read", async () => {
    await renderWidget(eventState({ synced: { kind: "unavailable" } }))
    expect(
      screen.getByTestId("home-legendary-event-synced-unavailable")
    ).toHaveTextContent("home.legendary.syncedUnavailable")
    expect(screen.queryByTestId("home-legendary-event-lanes")).toBeNull()
  })
})
