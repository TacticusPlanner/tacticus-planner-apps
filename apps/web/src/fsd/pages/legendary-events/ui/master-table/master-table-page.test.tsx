import { useSyncExternalStore } from "react"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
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

import { spyOnIndexedDbReads } from "@/test/fixtures/indexeddb-failure"
import { fixtureCharacter } from "@/test/fixtures/legendary-event-characters"
import {
  farsightEvent,
  lysanderEvent,
  utharEvent,
} from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, fireEvent, render, screen, waitFor, within } from "@/test/render"
import {
  resetTestDatabases,
  seedGameCatalog,
  seedPlayerData,
} from "@/test/seed"
import { setViewportWidth } from "@/test/viewport"

import { sortMasterTable } from "@/entities/legendary-event"
import { GameCatalogContext } from "@/shared/game-catalog-status"

import { MasterTablePage } from "./master-table-page"
import { compareCodeUnits } from "@/shared/lib"

const UNIT_IDS = [
  "bloodDante",
  "ultraCalgar",
  "bloodMephiston",
  "tauFarsight",
  "bloodDeathCompany",
  "bloodTerminator",
] as const
const characters = UNIT_IDS.map((id) => fixtureCharacter(id))
const LANES = ["alpha", "beta", "gamma"] as const
// Dante reuses Lysander's lanes under its own battle ids, so its battles keep their own records.
const danteLane = (lane: (typeof LANES)[number]) => ({
  ...lysanderEvent[lane],
  battleIds: lysanderEvent[lane].battleIds.map((id) =>
    id.replace("astarLysander", "bloodDante")
  ),
})
const dante = {
  ...lysanderEvent,
  id: "bloodDante",
  eventStageStartDatesUtc: [
    "2025-05-04T00:00:00Z",
    "2025-09-07T00:00:00Z",
    "2026-01-04T00:00:00Z",
  ],
  alpha: danteLane("alpha"),
  beta: danteLane("beta"),
  gamma: danteLane("gamma"),
}
const events = [utharEvent, farsightEvent, lysanderEvent, dante]
// Every battle out of reach (a power no estimate clears).
const battles = events.flatMap((event) =>
  LANES.flatMap((lane) =>
    event[lane].battleIds.map((id) => ({ id, lreId: event.id, power: 1e15 }))
  )
)
const danteRoster = [
  {
    unitId: "bloodDante",
    rank: "Gold1",
    progressionIndex: "Legendary:RedThreeStars",
  },
]
const seedCatalog = () =>
  seedGameCatalog({ lres: events, characters, "lre-battles": battles })

const data = vi.hoisted(() => ({
  plans: { status: "ready", data: [] as unknown[] } as {
    status: "loading" | "error" | "ready"
    data?: unknown[]
  },
  capture: vi.fn(),
  steps: undefined as unknown,
}))
// Power data for every unit the table lists (any non-null power: the battles are out of reach).
vi.mock("@/shared/unit-power", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/shared/unit-power")>()
  // The catalog JSON, not the fixture module: that one imports this mocked module.
  const catalog = await import("@/test/fixtures/unit-power-catalog.json")
  const context = original.buildUnitPowerContext(
    catalog.default as unknown as Parameters<
      typeof original.buildUnitPowerContext
    >[0]
  )!
  const calgar = context.characters.get("ultraCalgar")!
  const units = [
    "bloodDante",
    "ultraCalgar",
    "bloodMephiston",
    "tauFarsight",
    "bloodDeathCompany",
    "bloodTerminator",
  ]
  // One stable read state, as the real hook returns across renders.
  const state = {
    status: "ready",
    data: {
      ...context,
      characters: new Map(units.map((id) => [id, calgar])),
    },
    retry: () => {},
  }
  return { ...original, useUnitPowerContext: () => state }
})
// While held, the roster read reports loading: a real IndexedDB read cannot be paused.
const rosterHold = vi.hoisted(() => {
  let held = false
  const listeners = new Set<() => void>()
  return {
    held: () => held,
    set(value: boolean) {
      held = value
      listeners.forEach((listener) => listener())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
})
vi.mock("@/entities/legendary-event", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/entities/legendary-event")>()
  return {
    ...actual,
    // Counted to show the rows are not re-sorted on an unrelated render.
    sortMasterTable: vi.fn(actual.sortMasterTable),
    useLegendaryEventPlans: () => ({ ...data.plans, retry: vi.fn() }),
    useLegendaryEventRoster: () => {
      const held = useSyncExternalStore(rosterHold.subscribe, rosterHold.held)
      const read = actual.useLegendaryEventRoster()
      return held ? { status: "loading" as const, retry: read.retry } : read
    },
  }
})
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent: data.capture }),
}))
vi.mock("@/shared/tour", () => ({
  useTourPageSteps: (steps: unknown) => {
    data.steps = steps
  },
}))

let i18n: I18n
let reads: ReturnType<typeof spyOnIndexedDbReads>

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{location.search}</span>
}

const catalogStatus = {
  status: "ready",
  progress: null,
  gameVersion: "1.45.68.3243",
  firstTime: false,
  error: null,
  retry: () => {},
} as const

function renderPage(search = "") {
  const tree = () => (
    <GameCatalogContext.Provider value={catalogStatus}>
      <MemoryRouter
        initialEntries={[`/legendary-events/master-table${search}`]}
      >
        <LocationProbe />
        <Routes>
          <Route
            element={<MasterTablePage />}
            path="/legendary-events/master-table"
          />
        </Routes>
      </MemoryRouter>
    </GameCatalogContext.Provider>
  )
  const result = render(tree(), { wrapper: i18nWrapper(i18n) })
  return { ...result, rerenderPage: () => result.rerender(tree()) }
}

/** Holds the roster read until the returned function is called. */
function holdRoster() {
  rosterHold.set(true)
  return () => rosterHold.set(false)
}

const viewedEvents = () =>
  data.capture.mock.calls
    .map(([event]) => event as { type: string })
    .filter((event) => event.type === "legendary_event_master_table_viewed")
const changedEvents = () =>
  data.capture.mock.calls
    .map(([event]) => event as { type: string })
    .filter((event) => event.type === "legendary_event_master_table_changed")

const ready = () => screen.findByTestId("master-table-page")
const rowIds = () =>
  [
    screen.queryByTestId("master-table-first-row"),
    ...screen.queryAllByTestId("master-table-row"),
  ]
    .filter((row): row is HTMLElement => row !== null)
    .map((row) => row.dataset.unit ?? "")
const rowOf = (unitId: string) =>
  [
    screen.getByTestId("master-table-first-row"),
    ...screen.queryAllByTestId("master-table-row"),
  ].find((row) => row.dataset.unit === unitId)!
const search = () =>
  new URLSearchParams(screen.getByTestId("location").textContent)
const fullyCleared = (battles: number) =>
  Array.from({ length: battles }, () => ({
    objectivesCleared: [0, 1, 2, 3, 4, 5],
    highScore: 0,
    encounterPoints: 0,
  }))

/** Units and Events sit in the Filters panel: open it (once) before reaching them. */
const openFilters = () => {
  if (!screen.queryByTestId("master-table-filters-panel"))
    fireEvent.click(screen.getByTestId("master-table-filters"))
}
const unitSetOption = (set: "all" | "unlocked" | "inTeams") => {
  openFilters()
  return screen.getByTestId(`master-table-unit-set-${set}`)
}

describe("MasterTablePage", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(async () => {
    await seedCatalog()
    await seedPlayerData({ characters: danteRoster, "lre-progress": [] })
    reads = spyOnIndexedDbReads()
    rosterHold.set(false)
    Object.assign(data, {
      plans: { status: "ready", data: [] },
      steps: undefined,
    })
    data.capture.mockClear()
    setViewportWidth(1280)
    // Uthar active (from 2026-10-04), Farsight upcoming, Lysander upcoming (TBA), Dante archived.
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-10-06T12:00:00Z"))
  })
  afterEach(() => {
    reads.restore()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("selects every active and upcoming event by default and lists archived ones below the divider", async () => {
    renderPage()
    await ready()
    openFilters()
    const options = await screen.findAllByTestId("master-table-event-option")
    expect(options.map((option) => option.dataset.event)).toEqual([
      "votanUthar",
      "tauFarsight",
      "astarLysander",
      "bloodDante",
    ])
    const checked = options.map((option) =>
      within(option).getByRole("checkbox").getAttribute("aria-checked")
    )
    expect(checked).toEqual(["true", "true", "true", "false"])
    expect(
      screen.getByTestId("master-table-archived-divider")
    ).toHaveTextContent("Archived")
    expect(data.capture).toHaveBeenCalledWith({
      type: "legendary_event_master_table_viewed",
      eventCount: 3,
      unitSet: "all",
      pointsMode: "remaining",
    })
    expect(data.capture).toHaveBeenCalledTimes(1)
  })

  it("reproduces Dante across Lysander and Uthar in All mode: 6,534 + 5,004 = 11,538", async () => {
    renderPage("?events=astarLysander,votanUthar&points=all&units=all")
    await ready()
    const dante = await waitFor(() => rowOf("bloodDante"))
    expect(within(dante).getByTestId("master-table-total")).toHaveTextContent(
      "11,538"
    )
    const cells = within(dante).getAllByTestId("master-table-cell-points")
    expect(cells.map((cell) => [cell.dataset.event, cell.textContent])).toEqual(
      [
        ["votanUthar", "5,004"],
        ["astarLysander", "6,534"],
      ]
    )
  })

  it("deducts synced progress in Remaining: 5,774 + 5,004 = 10,778", async () => {
    await seedPlayerData({
      "lre-progress": [
        {
          id: "astarLysander",
          currentEventRun: 1,
          alpha: { encounters: fullyCleared(5) },
          beta: null,
          gamma: null,
        },
      ],
    })
    renderPage("?events=astarLysander,votanUthar")
    await ready()
    await waitFor(() =>
      expect(
        within(rowOf("bloodDante")).getByTestId("master-table-total")
      ).toHaveTextContent("10,778")
    )
  })

  it("restores a shared link and sorts by Farsight", async () => {
    await seedPlayerData({
      characters: [
        ...danteRoster,
        {
          unitId: "tauFarsight",
          rank: "Gold1",
          progressionIndex: "Legendary:RedThreeStars",
        },
      ],
    })
    renderPage(
      "?events=tauFarsight,votanUthar&units=unlocked&points=all&sort=tauFarsight"
    )
    await ready()
    expect(unitSetOption("unlocked")).toHaveAttribute("data-state", "on")
    expect(screen.getByTestId("master-table-points-all")).toHaveAttribute(
      "data-state",
      "on"
    )
    await waitFor(() => expect(rowIds()).toEqual(["tauFarsight", "bloodDante"]))
    // Only Farsight's Points sub-header shows the sort; its group header
    // sorts too but doesn't repeat it (LE audit 3, M3). The Filters dialog is open, so the
    // table is outside the accessibility tree here.
    const pointsHeads = screen.getAllByRole("columnheader", {
      hidden: true,
      name: /^Points/,
    })
    expect(
      pointsHeads.find((head) => head.dataset.event === "tauFarsight")
    ).toHaveAttribute("aria-sort", "descending")
    expect(
      screen
        .getAllByRole("columnheader", { hidden: true })
        .filter((head) => head.getAttribute("aria-sort") === "descending")
    ).toHaveLength(1)
  })

  it("sorts by an event header, puts it in the URL, and Total restores the default", async () => {
    renderPage("?events=astarLysander,votanUthar&points=all")
    await ready()
    await waitFor(() => rowOf("bloodDante"))
    fireEvent.click(screen.getByTestId("master-table-sort-votanUthar"))
    expect(search().get("sort")).toBe("votanUthar")
    expect(data.capture).toHaveBeenCalledWith({
      type: "legendary_event_master_table_changed",
      control: "sort",
      value: "votanUthar",
      eventCount: null,
    })
    fireEvent.click(screen.getByTestId("master-table-sort-total"))
    expect(search().get("sort")).toBeNull()
  })

  it("sorts from an event's Points sub-header too, which alone shows the sort", async () => {
    renderPage("?events=astarLysander,votanUthar&points=all")
    await ready()
    await waitFor(() => rowOf("bloodDante"))
    const pointsHead = (event: string) =>
      screen
        .getAllByRole("columnheader", { hidden: true, name: /^Points/ })
        .find((head) => head.dataset.event === event)!
    expect(pointsHead("total")).toHaveAttribute("aria-sort", "descending")
    fireEvent.click(
      within(pointsHead("votanUthar")).getByRole("button", { hidden: true })
    )
    expect(search().get("sort")).toBe("votanUthar")
    expect(pointsHead("votanUthar")).toHaveAttribute("aria-sort", "descending")
    expect(pointsHead("total")).toHaveAttribute("aria-sort", "none")
  })

  it("asks to pick an event when none is selected", async () => {
    renderPage("?events=votanUthar")
    await ready()
    openFilters()
    const [uthar] = await screen.findAllByTestId("master-table-event-option")
    fireEvent.click(within(uthar!).getByRole("checkbox"))
    expect(
      await screen.findByTestId("master-table-no-events")
    ).toHaveTextContent("Pick at least one event")
    expect(search().get("events")).toBe("")
    expect(data.capture).toHaveBeenCalledWith({
      type: "legendary_event_master_table_changed",
      control: "events",
      value: null,
      eventCount: 0,
    })
  })

  it("shows No unit matches with Clear search", async () => {
    renderPage("?q=zzz")
    await ready()
    expect(await screen.findByTestId("master-table-no-rows")).toHaveTextContent(
      "No unit matches"
    )
    fireEvent.click(
      within(screen.getByTestId("master-table-no-rows")).getByRole("button", {
        name: "Clear search",
      })
    )
    await waitFor(() =>
      expect(screen.queryByTestId("master-table-no-rows")).toBeNull()
    )
  })

  it("filters by name", async () => {
    renderPage("?q=dan")
    await ready()
    await waitFor(() => expect(rowIds()).toEqual(["bloodDante"]))
  })

  it("filters as the search is typed and writes q to the URL after the pause, clearing at once", async () => {
    renderPage()
    await ready()
    await waitFor(() => expect(rowIds()).toContain("bloodDante"))
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] })
    vi.setSystemTime(new Date("2026-10-06T12:00:00Z"))
    const input = screen.getByTestId("master-table-search")

    fireEvent.change(input, { target: { value: "da" } })
    fireEvent.change(input, { target: { value: "dan" } })
    expect(input).toHaveValue("dan")
    expect(rowIds()).toEqual(["bloodDante"])
    expect(search().get("q")).toBeNull()

    act(() => {
      vi.advanceTimersByTime(199)
    })
    expect(search().get("q")).toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(search().get("q")).toBe("dan")
    expect(input).toHaveValue("dan")

    fireEvent.change(input, { target: { value: "" } })
    expect(search().get("q")).toBeNull()
    expect(rowIds()).toContain("bloodDante")
    expect(rowIds().length).toBeGreaterThan(1)
  })

  it("keeps the sorted rows across an unrelated render and re-sorts on a new query", async () => {
    const { rerenderPage } = renderPage()
    await ready()
    await waitFor(() => expect(rowIds()).toContain("bloodDante"))
    const sorts = vi.mocked(sortMasterTable).mock.calls.length

    rerenderPage()
    expect(vi.mocked(sortMasterTable).mock.calls.length).toBe(sorts)

    fireEvent.change(screen.getByTestId("master-table-search"), {
      target: { value: "dan" },
    })
    expect(vi.mocked(sortMasterTable).mock.calls.length).toBeGreaterThan(sorts)
  })

  it("marks the selected segments with the primary tint and checked state", async () => {
    renderPage("?units=all&points=remaining")
    await ready()
    // Segmented (spacing 0): the selected-segment tint only applies inside such a group.
    openFilters()
    for (const id of ["unit-set", "points-mode"]) {
      expect(
        // Points sits behind the open Filters dialog, so it is aria-hidden meanwhile.
        within(screen.getByTestId(`master-table-${id}`)).getByRole(
          "radiogroup",
          {
            hidden: true,
          }
        )
      ).toHaveAttribute("data-spacing", "0")
    }
    const onClasses = [
      "group-data-[spacing=0]/toggle-group:data-[state=on]:bg-primary/10",
    ]
    for (const id of ["unit-set-all", "points-remaining"]) {
      const chip = screen.getByTestId(`master-table-${id}`)
      expect(chip).toHaveAttribute("data-state", "on")
      expect(chip).toHaveAttribute("aria-checked", "true")
      expect(chip).toHaveClass(...onClasses)
    }
    for (const id of ["unit-set-unlocked", "points-all"]) {
      const chip = screen.getByTestId(`master-table-${id}`)
      expect(chip).toHaveAttribute("data-state", "off")
      expect(chip).toHaveAttribute("aria-checked", "false")
    }
  })

  it("defaults to In teams when a selected plan has a team, counting team coverage", async () => {
    data.plans = {
      status: "ready",
      data: [
        {
          eventId: "astarLysander",
          revision: 1,
          catalogVersion: "1",
          notes: null,
          showPaidOptions: false,
          teams: [
            {
              id: "assault",
              laneId: "gamma",
              name: "Assault",
              sortOrder: 0,
              memberUnitIds: [
                "bloodDante",
                "bloodDeathCompany",
                "bloodTerminator",
              ],
              reserveUnitId: null,
              objectiveIndexes: [2, 4],
              runDepths: [],
            },
          ],
        },
      ],
    }
    renderPage("?events=astarLysander&points=all")
    await ready()
    expect(unitSetOption("inTeams")).toHaveAttribute("data-state", "on")
    await waitFor(() =>
      expect(rowIds().toSorted(compareCodeUnits)).toEqual([
        "bloodDante",
        "bloodDeathCompany",
        "bloodTerminator",
      ])
    )
    const [points, detail] = [
      within(rowOf("bloodDante")).getByTestId("master-table-cell-points"),
      within(rowOf("bloodDante")).getByTestId("master-table-cell-detail"),
    ]
    expect(points).toHaveTextContent("3,078")
    expect(detail).toHaveTextContent("1")
    expect(detail).toHaveTextContent("Gamma")
  })

  it("calls out a selected event without teams in In teams and offers All", async () => {
    data.plans = {
      status: "ready",
      data: [
        {
          eventId: "astarLysander",
          revision: 1,
          catalogVersion: "1",
          notes: null,
          showPaidOptions: false,
          teams: [
            {
              id: "assault",
              laneId: "gamma",
              name: "Assault",
              sortOrder: 0,
              memberUnitIds: [
                "bloodDante",
                "bloodDeathCompany",
                "bloodTerminator",
              ],
              reserveUnitId: null,
              objectiveIndexes: [2, 4],
              runDepths: [],
            },
          ],
        },
      ],
    }
    renderPage("?events=astarLysander,tauFarsight&points=all")
    await ready()
    expect(
      await screen.findByTestId("master-table-no-teams")
    ).toHaveTextContent("No complete teams planned for Farsight yet")
    await waitFor(() => expect(rowIds()).toContain("bloodDante"))
    const farsightPoints = within(rowOf("bloodDante"))
      .getAllByTestId("master-table-cell-points")
      .find((cell) => cell.dataset.event === "tauFarsight")
    expect(farsightPoints).toHaveTextContent("—")
    // Farsight collapses to one "No teams" column: one header (its portrait named in a hint),
    // one cell per row and no detail cell (LE audit 3, M3).
    const noTeamsHead = screen.getByTestId("master-table-no-teams-head")
    expect(noTeamsHead).toHaveAttribute("data-event", "tauFarsight")
    expect(noTeamsHead).toHaveTextContent("No teams")
    expect(
      within(noTeamsHead).getByRole("button", {
        hidden: true,
        name: "Farsight",
      })
    ).toBeInTheDocument()
    expect(farsightPoints).toHaveAccessibleName(
      "No teams planned for this event"
    )
    expect(
      within(rowOf("bloodDante"))
        .queryAllByTestId("master-table-cell-detail")
        .filter((cell) => cell.dataset.event === "tauFarsight")
    ).toHaveLength(0)

    fireEvent.click(screen.getByRole("button", { name: "Show all units" }))
    expect(unitSetOption("all")).toHaveAttribute("data-state", "on")
    expect(screen.queryByTestId("master-table-no-teams")).toBeNull()
  })

  it("stays on All when the selected plan's only team is incomplete", async () => {
    data.plans = {
      status: "ready",
      data: [
        {
          eventId: "astarLysander",
          revision: 1,
          catalogVersion: "1",
          notes: null,
          showPaidOptions: false,
          teams: [
            {
              id: "short",
              laneId: "gamma",
              name: "Short",
              sortOrder: 0,
              memberUnitIds: ["bloodDante", "bloodDeathCompany"],
              reserveUnitId: null,
              objectiveIndexes: [2, 4],
              runDepths: [],
            },
          ],
        },
      ],
    }
    renderPage("?events=astarLysander&points=all")
    await ready()
    expect(unitSetOption("all")).toHaveAttribute("data-state", "on")
  })

  it("disables In teams with Teams unavailable when the plan list fails", async () => {
    data.plans = { status: "error" }
    renderPage("?units=inTeams")
    await ready()
    expect(unitSetOption("inTeams")).toBeDisabled()
    expect(screen.getByTestId("master-table-unit-set-hint")).toHaveTextContent(
      "Teams unavailable"
    )
    expect(unitSetOption("all")).toHaveAttribute("data-state", "on")
  })

  it("disables Unlocked and Estimated without a roster", async () => {
    reads.fail("tacticus-planner-player-data/characters")
    renderPage()
    await ready()
    await waitFor(() => expect(unitSetOption("unlocked")).toBeDisabled())
    // A failed local read retries once before it reports the error.
    expect(
      await screen.findByTestId("master-table-unit-set-hint")
    ).toHaveTextContent("Sync your roster")
    expect(screen.getByTestId("master-table-points-estimated")).toBeDisabled()
  })

  it("labels Remaining when synced progress failed", async () => {
    reads.fail("lre-progress")
    renderPage("?events=astarLysander,votanUthar")
    await ready()
    expect(await screen.findByTestId("master-table-no-progress")).toBeVisible()
    await waitFor(() =>
      expect(
        within(rowOf("bloodDante")).getByTestId("master-table-total")
      ).toHaveTextContent("11,538")
    )
  })

  it("shows Remaining with a note when a link asks for Estimated without estimates", async () => {
    reads.fail("lre-battles")
    renderPage("?points=estimated")
    await ready()
    expect(
      await screen.findByTestId("master-table-estimated-fallback")
    ).toHaveTextContent("Estimated needs clear estimates")
    expect(screen.getByTestId("master-table-points-remaining")).toHaveAttribute(
      "data-state",
      "on"
    )
    expect(screen.getByTestId("master-table-points-hint")).toHaveTextContent(
      "Needs clear estimates"
    )
  })

  it("records a points mode change", async () => {
    renderPage()
    await ready()
    fireEvent.click(screen.getByTestId("master-table-points-all"))
    expect(search().get("points")).toBe("all")
    expect(data.capture).toHaveBeenCalledWith({
      type: "legendary_event_master_table_changed",
      control: "pointsMode",
      value: "all",
      eventCount: null,
    })
  })

  it("shows skeleton rows while the catalog loads, and an error with Retry when it fails", async () => {
    // The first render precedes the asynchronous catalog read.
    const { unmount } = renderPage()
    expect(screen.getByTestId("master-table-loading")).toBeVisible()
    unmount()
    reads.fail("lres")
    renderPage()
    expect(await screen.findByTestId("master-table-error")).toHaveTextContent(
      "Retry"
    )
  })

  it("renders cards with one line per event and a View sheet with Sort by on mobile", async () => {
    setViewportWidth(390)
    renderPage("?events=astarLysander,votanUthar&points=all")
    await ready()
    expect(screen.queryByTestId("master-table")).toBeNull()
    const card = await waitFor(() => rowOf("bloodDante"))
    expect(
      within(card)
        .getAllByTestId("master-table-event-line")
        .map((line) => line.textContent)
    ).toEqual([
      "Ûthar · 5,004 · 3 objectives",
      "Lysander · 6,534 · 5 objectives",
    ])
    // Points and Sort by sit in the View sheet; Units and Events sit in Filters, beside the search on the one toolbar row (audit M1).
    expect(screen.getByTestId("master-table-filters")).toBeVisible()
    fireEvent.click(screen.getByTestId("master-table-view"))
    const sheet = await screen.findByTestId("page-toolbar-view-sheet")
    expect(within(sheet).queryByTestId("master-table-unit-set")).toBeNull()
    expect(within(sheet).getByTestId("master-table-points-mode")).toBeVisible()
    expect(within(sheet).getByTestId("master-table-sort")).toBeVisible()
  })

  it("names the objectives a unit meets in each lane that allows it", async () => {
    renderPage("?events=astarLysander&units=all")
    await ready()
    const row = await waitFor(() => rowOf("bloodDante"))
    // Beta (No Imperials) is left out.
    expect(
      within(row)
        .getAllByTestId("master-table-objectives")
        .map((lane) => within(lane).getByText(/:/).textContent)
    ).toEqual([
      "Alpha: Flying, No Resilient",
      "Gamma: No Bolter, Min 3 hits, Rapid Assault",
    ])
    // Every objective of both lanes has an icon; the five Dante misses are faded.
    const icons = within(row).getAllByTestId("objective-icon")
    expect(icons).toHaveLength(10)
    expect(icons.filter((icon) => icon.dataset.muted)).toHaveLength(5)
  })

  it("names an event's objectives on a phone card from one button", async () => {
    setViewportWidth(390)
    renderPage("?events=astarLysander&units=all")
    await ready()
    const card = await waitFor(() => rowOf("bloodDante"))
    expect(
      within(card).getByRole("button", {
        name: "Alpha: Flying, No Resilient. Gamma: No Bolter, Min 3 hits, Rapid Assault",
      })
    ).toBeVisible()
  })

  it("has no new characters switch when the version added none", async () => {
    renderPage("?new=1")
    await ready()
    await waitFor(() => rowOf("bloodDante"))
    expect(rowIds().length).toBeGreaterThan(1)
    openFilters()
    expect(screen.queryByRole("switch")).toBeNull()
  })

  it("lists only the version's new characters, in the URL and the badge", async () => {
    await seedGameCatalog({
      characters: characters.map((unit) =>
        unit.id === "bloodDante" ? { ...unit, addedInVersion: "1.45" } : unit
      ),
    })
    renderPage()
    await ready()
    await waitFor(() => rowOf("bloodDante"))
    openFilters()
    fireEvent.click(screen.getByRole("switch", { name: "New in 1.45" }))
    await waitFor(() => expect(rowIds()).toEqual(["bloodDante"]))
    expect(search().get("new")).toBe("1")
    expect(changedEvents()).toEqual([
      {
        type: "legendary_event_master_table_changed",
        control: "onlyNew",
        value: "on",
        eventCount: null,
      },
    ])
    fireEvent.click(screen.getByTestId("master-table-filters-clear"))
    expect(search().get("new")).toBeNull()
    await waitFor(() => expect(rowIds().length).toBeGreaterThan(1))
  })

  it("registers the four tour steps, pointing at the View button for points on mobile", async () => {
    renderPage()
    await ready()
    const steps = data.steps as {
      desktop: { target: string }[]
      mobile: { target: string }[]
    }
    const targets = [
      '[data-testid="master-table-controls"]',
      '[data-testid="master-table-filters"]',
      '[data-testid="master-table-points-mode"]',
      '[data-testid="master-table-first-row"]',
    ]
    expect(steps.desktop.map((step) => step.target)).toEqual(targets)
    expect(steps.mobile.map((step) => step.target)).toEqual(
      targets.with(2, '[data-testid="master-table-view"]')
    )
  })

  it("renders every mobile tour target with the View sheet closed", async () => {
    setViewportWidth(390)
    renderPage()
    await ready()
    await screen.findByTestId("master-table-first-row")
    expect(screen.queryByTestId("page-toolbar-view-sheet")).toBeNull()
    const steps = data.steps as { mobile: { target: string }[] }
    for (const { target } of steps.mobile) {
      const element = document.querySelector<HTMLElement>(target)
      expect(element, target).not.toBeNull()
      expect(element).toBeVisible()
    }
  })

  it("keeps a linked Unlocked while the roster loads: spinner, no hint, skeleton rows, then the table", async () => {
    const release = holdRoster()
    renderPage("?events=astarLysander,votanUthar&units=unlocked&points=all")
    await ready()
    const unlocked = unitSetOption("unlocked")
    expect(unlocked).toBeDisabled()
    expect(unlocked).toHaveAttribute("data-state", "on")
    expect(within(unlocked).getByLabelText("Loading roster")).toBeVisible()
    expect(screen.queryByTestId("master-table-unit-set-hint")).toBeNull()
    expect(screen.getByTestId("master-table-rows-loading")).toHaveTextContent(
      "Loading units"
    )
    expect(viewedEvents()).toEqual([])

    release()
    await waitFor(() => expect(rowIds()).toEqual(["bloodDante"]))
    expect(unlocked).toHaveAttribute("data-state", "on")
    expect(viewedEvents()).toEqual([
      {
        type: "legendary_event_master_table_viewed",
        eventCount: 2,
        unitSet: "unlocked",
        pointsMode: "all",
      },
    ])
  })

  it("keeps a linked Estimated loading (not unavailable) while the roster loads", async () => {
    const release = holdRoster()
    renderPage("?events=astarLysander&points=estimated")
    await ready()
    expect(screen.getByTestId("master-table-points-estimated")).toHaveAttribute(
      "data-state",
      "on"
    )
    expect(
      within(
        screen.getByTestId("master-table-points-estimated")
      ).getByLabelText("Loading clear estimates")
    ).toBeVisible()
    expect(screen.queryByTestId("master-table-estimated-fallback")).toBeNull()
    expect(screen.queryByTestId("master-table-points-hint")).toBeNull()
    expect(screen.getByTestId("master-table-rows-loading")).toBeVisible()
    expect(viewedEvents()).toEqual([])

    release()
    await waitFor(() =>
      expect(screen.queryByTestId("master-table-rows-loading")).toBeNull()
    )
    expect(screen.getByTestId("master-table-points-estimated")).toHaveAttribute(
      "data-state",
      "on"
    )
    expect(screen.queryByTestId("master-table-estimated-fallback")).toBeNull()
    await waitFor(() =>
      expect(viewedEvents()).toEqual([
        expect.objectContaining({ unitSet: "all", pointsMode: "estimated" }),
      ])
    )
  })

  it("keeps a linked In teams while the plans load and records the view once they settle", async () => {
    data.plans = { status: "loading" }
    const { rerenderPage } = renderPage("?events=astarLysander&units=inTeams")
    await ready()
    const inTeams = unitSetOption("inTeams")
    expect(inTeams).toHaveAttribute("data-state", "on")
    expect(within(inTeams).getByLabelText("Loading teams")).toBeVisible()
    expect(screen.getByTestId("master-table-rows-loading")).toBeVisible()
    // Roster and battles settle; the plans still load.
    await waitFor(() => expect(unitSetOption("unlocked")).toBeEnabled())
    expect(viewedEvents()).toEqual([])

    data.plans = { status: "ready", data: [] }
    rerenderPage()
    await waitFor(() =>
      expect(screen.queryByTestId("master-table-rows-loading")).toBeNull()
    )
    expect(inTeams).toHaveAttribute("data-state", "on")
    await waitFor(() =>
      expect(viewedEvents()).toEqual([
        {
          type: "legendary_event_master_table_viewed",
          eventCount: 1,
          unitSet: "inTeams",
          pointsMode: "remaining",
        },
      ])
    )
    rerenderPage()
    expect(viewedEvents()).toHaveLength(1)
  })

  it("falls back to All once a linked In teams settles to failed plans", async () => {
    data.plans = { status: "error" }
    renderPage("?units=inTeams")
    await ready()
    await waitFor(() => expect(viewedEvents()).toHaveLength(1))
    expect(viewedEvents()[0]).toMatchObject({ unitSet: "all" })
  })

  it("names the missing roster in the Estimated fallback note", async () => {
    // No characters chunk has synced.
    await resetTestDatabases()
    await seedCatalog()
    renderPage("?points=estimated")
    await ready()
    expect(
      await screen.findByTestId("master-table-estimated-fallback")
    ).toHaveTextContent("Estimated needs a synced roster")
  })

  it("shows both unit-set hints when the plans failed and there is no roster", async () => {
    data.plans = { status: "error" }
    reads.fail("tacticus-planner-player-data/characters")
    renderPage()
    await ready()
    await waitFor(() =>
      expect(
        screen
          .getAllByTestId("master-table-unit-set-hint")
          .map((hint) => hint.textContent)
      ).toEqual(["Sync your roster", "Teams unavailable"])
    )
  })

  it("records nothing and keeps the URL when a control is set to its current value", async () => {
    renderPage("?events=astarLysander,votanUthar&points=all&sort=votanUthar")
    await ready()
    await waitFor(() => rowOf("bloodDante"))
    const before = search().toString()
    fireEvent.click(screen.getByTestId("master-table-sort-votanUthar"))
    fireEvent.click(screen.getByTestId("master-table-points-all"))
    fireEvent.click(unitSetOption("all"))
    expect(search().toString()).toBe(before)
    expect(changedEvents()).toEqual([])
  })
})
