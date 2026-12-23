import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { BattleId } from "@workspace/game-domain"

import { act, render, screen } from "@/test/render"
import { setViewportWidth } from "@/test/viewport"

import { RaidsWidget } from "./raids-widget"
import { readPreference, storedPreference, writePreference } from "@/shared/lib"

const { useDailyRaidsMock } = vi.hoisted(() => ({
  useDailyRaidsMock: vi.fn(),
}))

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init: vi.fn() },
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      values ? `${key}:${JSON.stringify(values)}` : key,
  }),
}))
vi.mock("@/features/daily-raids", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/daily-raids")>()
  return { ...actual, useDailyRaids: () => useDailyRaidsMock() }
})

function entry(overrides: Record<string, unknown> = {}) {
  return {
    goalId: "goal-a",
    resourceId: "upgrade-1",
    battleId: "node-1" as BattleId,
    raidsPerformed: 2,
    itemsFarmed: 2,
    energySpent: 12,
    dailyAttempts: 5,
    ...overrides,
  }
}

/** A ready plan with one location and the given energy. */
function readyRaids(energy: {
  dailyEnergy: number
  realEnergyUsedToday: number
}) {
  return {
    status: "ready",
    today: { entries: [entry({ battleId: "node-1" })] },
    bonus: { entries: [] },
    raidsLeftToday: { entries: [] },
    attemptsLeftByBattle: new Map(),
    locationsByBattleId: new Map(),
    resourceLabels: new Map(),
    resourceVisuals: new Map(),
    resourceTotals: new Map(),
    ...energy,
  }
}

/** Today's stand-in: shows the navigation state the link arrived with. */
function ArrivalState() {
  return (
    <span data-testid="arrival-state">
      {JSON.stringify(useLocation().state)}
    </span>
  )
}

/** Opens Today from the widget's header link; returns the navigation state Today received. */
async function openToday() {
  const user = userEvent.setup()
  useDailyRaidsMock.mockReturnValue({ status: "no-farmable" })
  render(
    <MemoryRouter initialEntries={["/home"]}>
      <Routes>
        <Route path="/home" element={<RaidsWidget />} />
        <Route path="/dailies/raids" element={<ArrivalState />} />
      </Routes>
    </MemoryRouter>
  )
  await user.click(screen.getByTestId("home-raids-open-today"))
  return screen.getByTestId("arrival-state").textContent
}

describe("RaidsWidget", () => {
  it("shows no-goals guidance when the account has no active goals", () => {
    useDailyRaidsMock.mockReturnValue({ status: "no-goals" })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-no-goals")).toBeInTheDocument()
  })

  it("shows a distinct error when the plan fails to load, not no-goals guidance", () => {
    useDailyRaidsMock.mockReturnValue({ status: "error" })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-schedule-error")).toBeInTheDocument()
    expect(screen.queryByTestId("home-raids-no-goals")).not.toBeInTheDocument()
  })

  it("shows a loading state", () => {
    useDailyRaidsMock.mockReturnValue({ status: "loading" })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-loading")).toBeInTheDocument()
  })

  it("draws as many placeholder rows as there were locations last time", () => {
    localStorage.clear()
    writePreference(storedPreference("home", "raidLocationCount"), 2)
    useDailyRaidsMock.mockReturnValue({ status: "loading" })

    render(<RaidsWidget />, { route: "/" })

    const loading = screen.getByTestId("home-raids-loading")
    // Two two-line rows and no "Show more" (the card shows up to three on a phone, five otherwise).
    // eslint-disable-next-line testing-library/no-node-access -- skeletons have no role or name
    expect(loading.querySelectorAll("[data-slot=skeleton]")).toHaveLength(2)
    localStorage.clear()
  })

  it("remembers a message as no rows for next time's placeholder", () => {
    localStorage.clear()
    useDailyRaidsMock.mockReturnValue({ status: "no-farmable" })

    render(<RaidsWidget />, { route: "/" })

    expect(readPreference(storedPreference("home", "raidLocationCount"))).toBe(
      0
    )
    localStorage.clear()
  })

  it("keeps the remembered rows when the plan fails to load", () => {
    localStorage.clear()
    writePreference(storedPreference("home", "raidLocationCount"), 5)
    useDailyRaidsMock.mockReturnValue({ status: "error" })

    render(<RaidsWidget />, { route: "/" })

    expect(readPreference(storedPreference("home", "raidLocationCount"))).toBe(
      5
    )
    localStorage.clear()
  })

  it("shows an empty state when there is nothing to raid", () => {
    useDailyRaidsMock.mockReturnValue({ status: "no-farmable" })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-empty")).toBeInTheDocument()
  })

  it("shows the empty state, with no caption, when a ready plan has only Onslaught runs or later raids", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [] },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      dailyEnergy: 288,
      realEnergyUsedToday: 30,
      attemptsLeftByBattle: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-empty")).toBeInTheDocument()
    expect(screen.queryByTestId("home-raids-plan-done")).not.toBeInTheDocument()
  })

  it("flattens entries to one row per location, merging goals that share a node", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: {
        entries: [
          entry({
            goalId: "goal-a",
            battleId: "node-1",
            raidsPerformed: 2,
          }),
          entry({
            goalId: "goal-b",
            battleId: "node-1",
            raidsPerformed: 3,
          }),
          entry({
            goalId: "goal-a",
            battleId: "node-2",
            raidsPerformed: 1,
          }),
        ],
      },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map(),
      resourceLabels: new Map([["upgrade-1", "Upgrade"]]),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raid-location-node-1")).toBeInTheDocument()
    expect(screen.getByTestId("home-raid-location-node-2")).toBeInTheDocument()
    // node-1 shows the combined 5x across both goals, not two separate rows.
    expect(screen.getAllByTestId(/home-raid-location-node-1/)).toHaveLength(1)
  })

  it("lists Today's entries only below the energy limit, so it follows the filtered Today and not Bonus or the Plan", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [entry({ battleId: "node-bonus" })] },
      planDays: [{ entries: [entry({ battleId: "node-plan" })] }],
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raid-location-node-1")).toBeInTheDocument()
    expect(
      screen.queryByTestId("home-raid-location-node-bonus")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("home-raid-location-node-plan")
    ).not.toBeInTheDocument()
  })

  it("excludes a location whose real attempts today are exhausted", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map([["node-1" as BattleId, 0]]),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-empty")).toBeInTheDocument()
  })

  it("lists Bonus Raids with a limit caption once today's energy spend reaches the daily limit", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [entry({ battleId: "node-bonus" })] },
      // Every raid still open today: the plan's own material keeps its remaining farming.
      raidsLeftToday: {
        entries: [
          entry({ battleId: "node-plan-left" }),
          entry({ battleId: "node-bonus" }),
          entry({ battleId: "node-spent" }),
        ],
      },
      dailyEnergy: 288,
      realEnergyUsedToday: 300,
      attemptsLeftByBattle: new Map([["node-spent" as BattleId, 0]]),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(
      screen.getByTestId("home-raids-energy-limit-reached")
    ).toHaveTextContent("home.raids.limitReached")
    expect(
      screen.getByTestId("home-raid-location-node-bonus")
    ).toBeInTheDocument()
    expect(
      screen.getByTestId("home-raid-location-node-plan-left")
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId("home-raid-location-node-1")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("home-raid-location-node-spent")
    ).not.toBeInTheDocument()
  })

  it("shows the limit caption and the empty message when no bonus raid is left", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [] },
      dailyEnergy: 288,
      realEnergyUsedToday: 288,
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(
      screen.getByTestId("home-raids-energy-limit-reached")
    ).toBeInTheDocument()
    expect(screen.getByTestId("home-raids-empty")).toBeInTheDocument()
    expect(
      screen.queryByTestId("home-raid-location-node-1")
    ).not.toBeInTheDocument()
  })

  it("keeps the plan with no limit caption below the daily limit", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [entry({ battleId: "node-bonus" })] },
      dailyEnergy: 288,
      realEnergyUsedToday: 120,
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(
      screen.queryByTestId("home-raids-energy-limit-reached")
    ).not.toBeInTheDocument()
    expect(screen.getByTestId("home-raid-location-node-1")).toBeInTheDocument()
    expect(
      screen.queryByTestId("home-raid-location-node-bonus")
    ).not.toBeInTheDocument()
  })

  it("lists Bonus Raids in the plan's place once every plan node is raided out, as Today does", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [entry({ battleId: "node-bonus" })] },
      dailyEnergy: 288,
      realEnergyUsedToday: 120,
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map([["node-1" as BattleId, 0]]),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-plan-done")).toHaveTextContent(
      "home.raids.planDone"
    )
    expect(
      screen.queryByTestId("home-raids-energy-limit-reached")
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId("home-raid-location-node-bonus")
    ).toBeInTheDocument()
    expect(screen.queryByTestId("home-raids-empty")).not.toBeInTheDocument()
  })

  it("reads a lone location exactly as Today does — campaign, tier and battle on one row, with its X/Y", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map([
        [
          "node-1" as BattleId,
          {
            id: "node-1",
            campaignName: "Indomitus",
            nodeLabel: "Elite 3",
            difficultyLabel: "Elite",
            campaignKey: "indomitus-elite",
            shortLabel: "Indomitus E 3",
            challenge: false,
            icon: undefined,
          },
        ],
      ]),
      resourceLabels: new Map([["upgrade-1", "Upgrade"]]),
      resourceVisuals: new Map(),
      resourceTotals: new Map([["upgrade-1", { owned: 3, target: 10 }]]),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(
      screen.queryByRole("heading", { level: 3, name: "Indomitus Elite" })
    ).not.toBeInTheDocument()
    const row = screen.getByTestId("home-raid-location-node-1")
    expect(row).toHaveTextContent("Indomitus Elite 3")
    expect(row).not.toHaveTextContent("schedule.battle")
    // The reward's owned/target count, as on Today.
    expect(
      screen.getByTestId("home-raid-location-node-1-stock")
    ).toHaveTextContent("3/10")
  })

  it("omits the second line entirely for a location the catalog has no descriptor for", () => {
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: { entries: [entry({ battleId: "node-1" })] },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map([
        [
          "node-1" as BattleId,
          {
            id: "node-1",
            campaignName: "node-1",
            nodeLabel: "",
            shortLabel: "node-1",
            challenge: false,
            icon: undefined,
          },
        ],
      ]),
      resourceLabels: new Map([["upgrade-1", "Upgrade"]]),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    const lines = screen
      .getByTestId("home-raid-location-node-1")
      .querySelectorAll(".wrap-break-word")
    expect([...lines].map((line) => line.textContent)).toEqual(["node-1"])
  })

  it("links to Today from the header instead of making the whole card a button", () => {
    useDailyRaidsMock.mockReturnValue({ status: "no-farmable" })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getByTestId("home-raids-widget")).not.toHaveAttribute("role")
    expect(screen.getByTestId("home-raids-open-today")).toHaveAttribute(
      "href",
      "/dailies/raids"
    )
  })

  describe("Open today's raids", () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it("asks Today to scroll to its plan on a phone", async () => {
      setViewportWidth(390)

      expect(await openToday()).toBe(JSON.stringify({ jumpToTodayPlan: true }))
    })

    it("opens Today as is on desktop", async () => {
      setViewportWidth(1280)

      expect(await openToday()).toBe("null")
    })
  })

  it("shows the first 5 locations and reveals the rest on demand", async () => {
    const user = userEvent.setup()
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: {
        entries: Array.from({ length: 12 }, (_, index) =>
          entry({ battleId: `node-${index}` })
        ),
      },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map(),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    expect(screen.getAllByTestId(/^home-raid-location-/)).toHaveLength(5)
    const toggle = screen.getByTestId("home-raids-toggle")
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(toggle).toHaveTextContent('home.raids.showMore:{"count":7}')

    await user.click(toggle)

    expect(screen.getAllByTestId(/^home-raid-location-/)).toHaveLength(12)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(toggle).toHaveTextContent("home.raids.showLess")
  })
  it("groups rows the way Today groups the same upgrades, across the show-more boundary", async () => {
    const user = userEvent.setup()
    // [campaign, upgrade] per row in plan order. Upgrade r2 is farmed at B then A, so its A row
    // joins r1's A group; r4's A rows come after C and stay in a group of their own.
    const rows = [
      ["a", "r1"],
      ["b", "r2"],
      ["a", "r2"],
      ["c", "r3"],
      ["a", "r4"],
      ["a", "r4"],
      ["c", "r5"],
    ] as const
    const names = { a: "Indomitus", b: "Octarius", c: "Saim-Hann" }
    useDailyRaidsMock.mockReturnValue({
      status: "ready",
      today: {
        entries: rows.map(([, resourceId], index) =>
          entry({ battleId: `node-${index}`, resourceId })
        ),
      },
      bonus: { entries: [] },
      raidsLeftToday: { entries: [] },
      attemptsLeftByBattle: new Map(),
      locationsByBattleId: new Map(
        rows.map(([campaign], index) => [
          `node-${index}` as BattleId,
          {
            id: `node-${index}`,
            campaignName: names[campaign],
            nodeLabel: `Elite ${index + 1}`,
            difficultyLabel: "Elite",
            campaignKey: `${campaign}-elite`,
            shortLabel: `${campaign} E ${index + 1}`,
            challenge: false,
            icon: undefined,
          },
        ])
      ),
      resourceLabels: new Map(),
      resourceVisuals: new Map(),
      resourceTotals: new Map(),
    })

    render(<RaidsWidget />, { route: "/" })

    const groupRows = () =>
      screen
        .getAllByTestId(/^campaign-group-/)
        .map((group) =>
          [...group.querySelectorAll("[data-testid^=home-raid-location-]")].map(
            (row) => row.getAttribute("data-testid")?.slice(-1)
          )
        )
    expect(groupRows()).toEqual([["0", "2"], ["1"], ["3"], ["4"]])
    // A campaign's lone row names its location in full, with no header.
    expect(screen.getByTestId("home-raid-location-node-1")).toHaveTextContent(
      "Octarius Elite 2"
    )

    await user.click(screen.getByTestId("home-raids-toggle"))

    expect(groupRows()).toEqual([["0", "2"], ["1"], ["3"], ["4", "5"], ["6"]])

    // Grouped by upgrade (picked on Dailies > Raids, here from another tab), every row stands
    // alone in plan order, naming its location in full.
    act(() => {
      writePreference(storedPreference("dailies", "raidGrouping"), "upgrade")
      window.dispatchEvent(
        new StorageEvent("storage", { key: "dailies.raid-grouping.v1" })
      )
    })

    expect(groupRows()).toEqual([
      ["0"],
      ["1"],
      ["2"],
      ["3"],
      ["4"],
      ["5"],
      ["6"],
    ])
    expect(screen.getByTestId("home-raid-location-node-0")).toHaveTextContent(
      "Indomitus Elite 1"
    )

    // An unknown stored value reads as the default, so the campaign groups come back.
    act(() => {
      writePreference(storedPreference("dailies", "raidGrouping"), "nonsense")
      window.dispatchEvent(
        new StorageEvent("storage", { key: "dailies.raid-grouping.v1" })
      )
    })

    expect(groupRows()).toEqual([["0", "2"], ["1"], ["3"], ["4", "5"], ["6"]])
  })
  describe("energy total in the header", () => {
    it("shows today's energy used of the daily energy, as Today's glance does", () => {
      useDailyRaidsMock.mockReturnValue(
        readyRaids({ dailyEnergy: 288, realEnergyUsedToday: 120.4 })
      )

      render(<RaidsWidget />, { route: "/" })

      const energy = screen.getByTestId("home-raids-energy")
      expect(energy).toHaveTextContent("home.raids.energyLabel")
      expect(energy).toHaveTextContent(
        'home.raids.energyValue:{"used":120,"daily":288}'
      )
      expect(energy).not.toHaveClass("text-energy-over")
    })

    it("marks the total once the daily limit is reached", () => {
      useDailyRaidsMock.mockReturnValue(
        readyRaids({ dailyEnergy: 288, realEnergyUsedToday: 300 })
      )

      render(<RaidsWidget />, { route: "/" })

      const energy = screen.getByTestId("home-raids-energy")
      expect(energy).toHaveTextContent(
        'home.raids.energyValue:{"used":300,"daily":288}'
      )
      expect(energy).toHaveClass("text-energy-over")
    })

    it("shows only the energy used when the daily energy is 0 (no limit)", () => {
      useDailyRaidsMock.mockReturnValue(
        readyRaids({ dailyEnergy: 0, realEnergyUsedToday: 400 })
      )

      render(<RaidsWidget />, { route: "/" })

      const energy = screen.getByTestId("home-raids-energy")
      expect(energy).toHaveTextContent(/400$/)
      expect(energy).not.toHaveTextContent("home.raids.energyValue")
    })

    it.each(["loading", "no-goals", "no-farmable", "error"])(
      "is hidden when there is no plan (%s)",
      (status) => {
        useDailyRaidsMock.mockReturnValue({ status })

        render(<RaidsWidget />, { route: "/" })

        expect(
          screen.queryByTestId("home-raids-energy")
        ).not.toBeInTheDocument()
      }
    )
  })
})
