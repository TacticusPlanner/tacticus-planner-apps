import { MemoryRouter, Route, Routes, useParams } from "react-router"
import type { i18n as I18n } from "i18next"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import {
  farsightEvent,
  lysanderEvent,
  utharEvent,
} from "@/test/fixtures/legendary-events"
import { spyOnIndexedDbReads } from "@/test/fixtures/indexeddb-failure"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, waitFor, within } from "@/test/render"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"
import { setViewportWidth } from "@/test/viewport"

import { LegendaryEventsHubPage } from "./legendary-events-hub-page"

const tour = vi.hoisted(() => ({ steps: undefined as unknown }))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => {
    tour.steps = steps
  },
}))

const dante = {
  ...lysanderEvent,
  id: "bloodDante",
  name: "Dante",
  eventStageStartDatesUtc: [
    "2025-05-04T00:00:00Z",
    "2025-09-07T00:00:00Z",
    "2026-01-04T00:00:00Z",
  ],
}
// Announced but with no start date yet.
const calgar = {
  ...utharEvent,
  id: "ultraCalgar",
  name: "Calgar",
  eventStageStartDatesUtc: [],
}
const lysanderProgress = {
  id: "astarLysander",
  alpha: null,
  beta: null,
  gamma: null,
  currentPoints: 3410,
  currentCurrency: 120,
  currentShards: 125,
  currentClaimedChestIndex: 4,
  currentEventRun: 2,
  currentEventTokens: {
    current: 5,
    max: 12,
    nextTokenInSeconds: 1200,
    regenDelayInSeconds: 7200,
  },
  hasUsedAdForExtraTokenToday: false,
  extraCurrencyPerPayout: null,
}

let i18n: I18n
let reads: ReturnType<typeof spyOnIndexedDbReads>

function EventProbe() {
  const { eventId } = useParams()
  return <div data-testid="event-page">{eventId}</div>
}

function renderHub(entry = "/legendary-events") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<LegendaryEventsHubPage />} path="/legendary-events" />
        <Route element={<EventProbe />} path="/legendary-events/:eventId" />
      </Routes>
    </MemoryRouter>,
    { wrapper: i18nWrapper(i18n) }
  )
}

const ready = () => screen.findByTestId("legendary-events-hub")
const names = (container: HTMLElement) =>
  within(container)
    .getAllByTestId("legendary-event-name")
    .map((node) => node.textContent)

// The setup file stubs scrollIntoView on HTMLElement.prototype, so spy there.
const spyScroll = () =>
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {})
const scrolledSections = (spy: ReturnType<typeof spyScroll>) =>
  spy.mock.instances.filter(
    (element) => (element as HTMLElement).tagName === "SECTION"
  )

describe("LegendaryEventsHubPage", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(async () => {
    await seedGameCatalog({
      lres: [dante, farsightEvent, utharEvent, lysanderEvent, calgar],
    })
    await seedPlayerData({ "lre-progress": [lysanderProgress] })
    reads = spyOnIndexedDbReads()
    setViewportWidth(1280)
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-09-02T12:00:00Z"))
  })
  afterEach(() => {
    reads.restore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("orders the events under Active, Up next, Not announced yet and Archived", async () => {
    renderHub()
    await ready()

    expect(names(screen.getByTestId("legendary-events-group-active"))).toEqual([
      "Lysander",
    ])
    expect(names(screen.getByTestId("legendary-events-group-upNext"))).toEqual([
      "Ûthar",
      "Farsight",
    ])
    expect(
      names(screen.getByTestId("legendary-events-group-notAnnounced"))
    ).toEqual(["Calgar"])
    expect(
      names(screen.getByTestId("legendary-events-group-archived"))
    ).toEqual(["Dante"])
    // A finished event lists no run dates.
    expect(
      within(
        screen.getByTestId("legendary-events-group-archived")
      ).queryByTestId("legendary-event-runs")
    ).toBeNull()
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)
    ).toEqual(["Active", "Up next", "Not announced yet", "Archived"])
    expect(screen.queryByTestId("legendary-events-no-active")).toBeNull()
  })

  it("shows the active row's synced run, tokens and points", async () => {
    renderHub()
    await ready()

    const active = within(screen.getByTestId("legendary-events-group-active"))
    const synced = active.getByTestId("legendary-event-synced")
    expect(synced).toHaveTextContent("Event 2 of 3")
    expect(synced).toHaveTextContent("5/12 tokens")
    expect(synced).toHaveTextContent("3,410 points")
    // Run ends 2026-09-06T00:00Z: its last playable day is Sep 5, 3 calendar days away (LE
    // audit 4, N8).
    expect(active.getByTestId("event-timing-line")).toHaveTextContent(
      /^Ends Sep 5 · in 3 days$/
    )
  })

  it("shows only the run timing for an active row without a synced entry", async () => {
    await seedPlayerData({ "lre-progress": [] })
    renderHub()
    await ready()

    const active = within(screen.getByTestId("legendary-events-group-active"))
    expect(active.getByTestId("event-timing")).toBeInTheDocument()
    expect(active.queryByTestId("legendary-event-synced")).toBeNull()
    expect(active.queryByText(/Run \d of 3/)).toBeNull()
  })

  it("shows every event's shards toward the next star and each lane's points", async () => {
    renderHub()
    await ready()

    const cards = screen.getAllByTestId("legendary-event-card")
    expect(cards).toHaveLength(5)
    for (const card of cards) {
      const progress = await within(card).findByTestId(
        "legendary-event-card-progress"
      )
      expect(
        within(progress)
          .getAllByTestId("legendary-event-lane")
          .map((lane) => lane.dataset.lane)
      ).toEqual(["alpha", "beta", "gamma"])
    }
    // Lysander's synced entry has no lane progress yet: every lane at 0%.
    const lysander = within(
      screen.getByTestId("legendary-events-group-active")
    ).getByTestId("legendary-event-card-progress")
    expect(within(lysander).getByTestId("legendary-event-shards")).toBeVisible()
    expect(
      within(lysander).getAllByRole("progressbar", { name: /^Alpha: 0 \// })
    ).toHaveLength(1)
  })

  it("shows an upcoming row's local start and countdown", async () => {
    vi.stubEnv("TZ", "Europe/Kyiv")
    vi.setSystemTime(new Date("2026-09-20T00:00:00Z"))
    renderHub()
    await ready()

    const uthar = within(
      screen.getByTestId("legendary-events-group-upNext")
    ).getAllByTestId("legendary-event-card")[0]!
    expect(uthar).toHaveTextContent("Ûthar")
    // One line: the local start date without the time of day, then the countdown.
    expect(within(uthar).getByTestId("event-timing-line")).toHaveTextContent(
      /^Starts Oct 4 · in 14 days$/
    )
    // Only run 1 is announced: runs 2 and 3 are guessed 175 days apart.
    // Each run sits on its own line, with its status for screen readers.
    const runs = within(
      within(uthar).getByTestId("legendary-event-runs")
    ).getAllByRole("listitem")
    expect(runs.map((run) => run.textContent)).toEqual([
      "AnnouncedRun 1: Oct 4",
      "Not announcedRun 2: ~Mar 2027 (guess)",
      "Not announcedRun 3: ~Sep 2027 (guess)",
    ])
    expect(within(uthar).getByTestId("legendary-event-run-2")).toHaveAttribute(
      "data-guessed",
      "true"
    )
    expect(runs.map((run) => run.dataset.status)).toEqual([
      "upcoming",
      "maybe",
      "maybe",
    ])
  })

  it("marks the running run", async () => {
    renderHub()
    await ready()

    const lysander = within(
      screen.getByTestId("legendary-events-group-active")
    ).getByTestId("legendary-event-card")
    const current = within(lysander).getByTestId("legendary-event-run-1")
    expect(current).toHaveAttribute("data-status", "current")
    expect(current).toHaveTextContent(/^Running now/)
  })

  it("strikes through a finished run", async () => {
    // Ûthar's announced run 1 (Oct 4, 2026) is over; runs 2 and 3 are still guesses.
    vi.setSystemTime(new Date("2026-11-01T00:00:00Z"))
    renderHub()
    await ready()

    const uthar = screen
      .getAllByTestId("legendary-event-card")
      .find((card) => card.textContent.includes("Ûthar"))!
    const past = within(uthar).getByTestId("legendary-event-run-1")
    expect(past).toHaveAttribute("data-status", "past")
    expect(past).toHaveTextContent(/^Finished/)
    expect(within(past).getByText(/^Run 1:/)).not.toHaveClass("line-through")
  })

  it("leads with the next event's card when nothing is running, without a line repeating it", async () => {
    await seedGameCatalog({ lres: [utharEvent, farsightEvent] })
    renderHub()
    await ready()

    // The Ûthar card already says when it starts (LE audit 3, H2).
    expect(screen.queryByTestId("legendary-events-no-active")).toBeNull()
    expect(screen.queryByTestId("legendary-events-group-active")).toBeNull()
    expect(screen.queryByRole("heading", { name: "Active" })).toBeNull()
    expect(names(screen.getByTestId("legendary-events-group-upNext"))[0]).toBe(
      "Ûthar"
    )
  })

  it("shows the empty state when nothing is running or up next", async () => {
    await seedGameCatalog({ lres: [dante] })
    renderHub()
    await ready()

    expect(screen.getByTestId("legendary-events-no-active")).toHaveTextContent(
      "No event running."
    )
  })

  it("shows a skeleton and no headings while the catalog loads", () => {
    // The first render precedes the asynchronous catalog read.
    renderHub()

    expect(screen.getByTestId("legendary-events-hub-loading")).toBeVisible()
    expect(screen.queryByRole("heading")).toBeNull()
  })

  it("shows the error body on a catalog failure, and Retry re-issues the read", async () => {
    reads.fail("lres")
    renderHub()
    const error = await screen.findByTestId("legendary-events-hub-error")
    const callsBefore = reads.calls()

    reads.fail(false)
    fireEvent.click(within(error).getByRole("button", { name: "Retry" }))

    await ready()
    expect(reads.calls()).toBeGreaterThan(callsBefore)
  })

  it("still lists catalog rows when the player data read fails", async () => {
    reads.fail("tacticus-planner-player-data")
    renderHub()
    await ready()

    const active = within(screen.getByTestId("legendary-events-group-active"))
    await waitFor(() =>
      expect(
        active.getByTestId("legendary-event-synced-unavailable")
      ).toHaveTextContent("Synced data unavailable")
    )
    expect(names(screen.getByTestId("legendary-events-hub"))).toHaveLength(5)
    expect(screen.queryByTestId("legendary-event-card-progress")).toBeNull()
  })

  it("opens the event page when a card is activated", async () => {
    renderHub()
    await ready()

    // The name is the card's link, stretched over the whole card.
    fireEvent.click(
      within(
        within(
          screen.getByTestId("legendary-events-group-upNext")
        ).getAllByTestId("legendary-event-card")[0]!
      ).getByRole("link", { name: "Ûthar" })
    )
    expect(screen.getByTestId("event-page")).toHaveTextContent("votanUthar")
  })

  it("registers tour steps for the active group and the first upcoming row", async () => {
    renderHub()
    await ready()

    const steps = tour.steps as {
      desktop: { target: string }[]
      mobile: { target: string }[]
    }
    for (const form of [steps.desktop, steps.mobile]) {
      expect(form.map((step) => step.target)).toEqual([
        '[data-testid="legendary-events-group-active"]',
        '[data-upcoming] [data-testid="legendary-event-card"]',
      ])
      for (const step of form) {
        expect(document.querySelector(step.target)).not.toBeNull()
      }
    }
  })

  describe("#upcoming (Home's See all upcoming)", () => {
    it("scrolls to Up next once the events load", async () => {
      const scrollIntoView = spyScroll()
      renderHub("/legendary-events#upcoming")
      await ready()

      const upNext = screen.getByTestId("legendary-events-group-upNext")
      expect(upNext).toHaveAttribute("id", "upcoming")
      expect(scrolledSections(scrollIntoView)).toEqual([upNext])
      scrollIntoView.mockRestore()
    })

    it("scrolls to Not announced yet when nothing has an announced start", async () => {
      await seedGameCatalog({ lres: [lysanderEvent, calgar] })
      const scrollIntoView = spyScroll()
      renderHub("/legendary-events#upcoming")
      await ready()

      expect(screen.queryByTestId("legendary-events-group-upNext")).toBeNull()
      const notAnnounced = screen.getByTestId(
        "legendary-events-group-notAnnounced"
      )
      expect(notAnnounced).toHaveAttribute("id", "upcoming")
      expect(scrolledSections(scrollIntoView)).toEqual([notAnnounced])
      scrollIntoView.mockRestore()
    })

    it("stays at the top without the hash", async () => {
      const scrollIntoView = spyScroll()
      renderHub()
      await ready()

      expect(scrolledSections(scrollIntoView)).toEqual([])
      scrollIntoView.mockRestore()
    })
  })

  describe("layout", () => {
    it("lays the cards out as a grid at 1280px", async () => {
      setViewportWidth(1280)
      renderHub()
      await ready()

      for (const list of screen.getAllByTestId("legendary-events-list")) {
        expect(list).toHaveAttribute("data-layout", "grid")
        expect(list).toHaveClass("grid")
      }
    })

    it("stacks full-width cards at 390px with nothing forcing horizontal scroll", async () => {
      setViewportWidth(390)
      const { container } = renderHub()
      await ready()

      for (const list of screen.getAllByTestId("legendary-events-list")) {
        expect(list).toHaveAttribute("data-layout", "stack")
        expect(list).toHaveClass("flex", "flex-col")
        expect(list.className).not.toMatch(/grid-cols/)
      }
      // Every card may shrink (min-w-0) and truncates its name instead of overflowing.
      for (const card of screen.getAllByTestId("legendary-event-card")) {
        expect(card).toHaveClass("min-w-0")
        expect(within(card).getByTestId("legendary-event-name")).toHaveClass(
          "truncate"
        )
      }
      // Progress bars clip their fill (overflow-x-hidden); nothing may scroll sideways.
      expect(
        container.querySelector(
          '[class*="overflow-x-auto"], [class*="overflow-x-scroll"]'
        )
      ).toBeNull()
      expect(container.querySelector('[class*="min-w-["]')).toBeNull()
      expect(container.querySelector('[class*="w-["]')).toBeNull()

      // The mobile tour's targets exist on the mobile form too.
      const { mobile } = tour.steps as { mobile: { target: string }[] }
      for (const step of mobile) {
        expect(document.querySelector(step.target)).not.toBeNull()
      }
    })

    it("targets the no-active empty state in the tour when nothing is running or up next", async () => {
      setViewportWidth(390)
      await seedGameCatalog({ lres: [dante] })
      renderHub()
      await ready()

      const { mobile } = tour.steps as { mobile: { target: string }[] }
      expect(mobile[0]?.target).toBe(
        '[data-testid="legendary-events-no-active"]'
      )
      for (const step of mobile) {
        expect(document.querySelector(step.target)).not.toBeNull()
      }
    })
  })
})
