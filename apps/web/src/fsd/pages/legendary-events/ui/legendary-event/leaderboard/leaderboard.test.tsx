import { useState } from "react"
import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it, vi } from "vitest"

import {
  buildLanePointsModel,
  buildSyncedLaneProgress,
  objectiveFilterKey,
} from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import {
  act,
  cleanup as cleanupRender,
  fireEvent,
  render,
  screen,
  within,
} from "@/test/render"

import { buildLeaderboardRows } from "../../../model/legendary-event/legendary-event-page.view-model"
import type {
  ClearEstimatesViewModel,
  LeaderboardGoalsViewModel,
  LeaderboardRowsViewModel,
  ProgressGridViewModel,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import { LeaderboardSection } from "./leaderboard-section"
import { firstDifference } from "@/shared/lib"

let i18n: I18n

const owned = [
  {
    unitId: "bloodDante",
    rank: "Diamond1",
    progressionIndex: "Legendary:RedFiveStars",
  },
  {
    unitId: "ultraCalgar",
    rank: "Gold2",
    progressionIndex: "Epic:RedTwoStars",
  },
] as never[]

// Alpha: battles 1–5 fully cleared (Dante then has 152 × 13 = 1,976 remaining), the rest empty.
const fiveCleared: ProgressGridViewModel = {
  kind: "ready",
  lanes: {
    alpha: buildSyncedLaneProgress(buildLanePointsModel(lysanderEvent.alpha), {
      encounters: Array.from({ length: 5 }, () => ({
        objectivesCleared: [0, 1, 2, 3, 4, 5],
        highScore: 30,
        encounterPoints: 30,
      })),
    }),
    beta: buildSyncedLaneProgress(
      buildLanePointsModel(lysanderEvent.beta),
      undefined
    ),
    gamma: buildSyncedLaneProgress(
      buildLanePointsModel(lysanderEvent.gamma),
      undefined
    ),
  },
}
const untouched: ProgressGridViewModel = {
  kind: "ready",
  lanes: {
    alpha: buildSyncedLaneProgress(
      buildLanePointsModel(lysanderEvent.alpha),
      undefined
    ),
    beta: fiveCleared.lanes.beta,
    gamma: fiveCleared.lanes.gamma,
  },
}

const noGoals: LeaderboardGoalsViewModel = {
  previewEnabled: false,
  availability: "noGoals",
  onPreviewChange: () => {},
  previewed: new Set(),
  badgeLines: () => [],
  onCreateGoal: () => {},
}

function Harness({
  rows,
  layout,
  laneId = "alpha",
  progressGrid = fiveCleared,
  clears = { kind: "hidden" },
  goals = noGoals,
  onAddToTeam,
  teamUnitIds,
}: {
  rows: LeaderboardRowsViewModel
  layout: "table" | "list"
  laneId?: LegendaryEventLaneId
  progressGrid?: ProgressGridViewModel
  goals?: LeaderboardGoalsViewModel
  clears?: ClearEstimatesViewModel
  onAddToTeam?: (unitId: string, laneId: LegendaryEventLaneId) => void
  teamUnitIds?: Record<LegendaryEventLaneId, ReadonlySet<string>>
}) {
  const [query, setQuery] = useState("")
  const [onlyUnlocked, setOnlyUnlocked] = useState(false)
  const [onlyInTeams, setOnlyInTeams] = useState(false)
  const [deductScored, setDeductScored] = useState(true)
  const [selectedObjectives, setSelectedObjectives] = useState<
    ReadonlySet<string>
  >(new Set())
  return (
    <LeaderboardSection
      event={lysanderEvent}
      laneId={laneId}
      layout={layout}
      leaderboard={{
        ...rows,
        query,
        onQueryChange: setQuery,
        onlyUnlocked,
        onOnlyUnlockedChange: setOnlyUnlocked,
        onlyInTeams,
        onOnlyInTeamsChange: setOnlyInTeams,
        teamUnitIds,
        deductScored,
        onDeductScoredChange: setDeductScored,
        selectedObjectives,
        onSelectedObjectivesChange: setSelectedObjectives,
        clears,
        goals,
        onAddToTeam,
      }}
      progressGrid={progressGrid}
    />
  )
}

function renderLeaderboard(
  props: Partial<Parameters<typeof Harness>[0]> = {},
  progress: ProgressGridViewModel = fiveCleared
) {
  return render(
    <Harness
      layout="table"
      rows={buildLeaderboardRows(
        lysanderEvent,
        legendaryEventCharacters,
        owned,
        progress
      )}
      progressGrid={progress}
      {...props}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

const rows = () => screen.queryAllByTestId("leaderboard-row")
const units = () => rows().map((row) => row.dataset.unit)
const search = () => screen.getByRole("searchbox", { name: "Search units" })
/** Phones list the first 10 cards (audit 3 T2); a row past them is reached through Show all. */
const row = (unit: string) => {
  const showAll = screen.queryByRole("button", { name: /^Show all/ })
  if (showAll && rows().every((entry) => !(entry.dataset.unit === unit)))
    fireEvent.click(showAll)
  return rows().find((entry) => entry.dataset.unit === unit)!
}
const figure = (entry: HTMLElement) =>
  Number(
    within(entry)
      .getByTestId("leaderboard-points")
      .textContent.replaceAll(/\D/g, "")
  )
const objectivesCount = (entry: HTMLElement) =>
  Number(
    within(entry)
      .getByTestId("leaderboard-objectives")
      .textContent.replaceAll(/\D/g, "")
  )
/** The filters live in the Filters dialog: open it (once) before reaching a filter. */
const openFilters = () => {
  if (!screen.queryByTestId("leaderboard-filters-panel"))
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }))
}
const filter = (testId: string) => {
  openFilters()
  return screen.getByTestId(testId)
}
const filterSwitch = (name: string) => {
  openFilters()
  return screen.getByRole("switch", { name })
}
/** A Units or Points option in the Filters panel, by its group and name. */
const filterOption = (group: string, name: string) => {
  openFilters()
  return within(
    within(screen.getByTestId("leaderboard-filters-panel")).getByRole(
      "radiogroup",
      { name: group, hidden: true }
    )
  ).getByRole("radio", { name, hidden: true })
}
const chip = (key: string) => {
  openFilters()
  return screen
    .getAllByTestId("leaderboard-objective-chip")
    .find((element) => element.dataset.objective === key)!
}
const flyingKey = objectiveFilterKey({
  kind: "Trait",
  target: "Flying",
  exclude: false,
})
const noResilientKey = objectiveFilterKey({
  kind: "Trait",
  target: "Resilient",
  exclude: true,
})
const eviscerateKey = objectiveFilterKey({
  kind: "DamageType",
  target: "Eviscerate",
  exclude: false,
})

const estimateFor = (depth: number) => ({
  depth,
  sureDepth: depth,
  stretchDepth: depth,
  battleCount: 18,
  power: 100_000,
  balanceFactor: 1,
  marginAbovePct: 10,
  shortfallToNextPct: 10,
  calibrated: true,
})
const noEstimator = { team: () => null, unit: () => null }
// Dante (owned) is estimated at 6 clears on Alpha; every other unit has no estimate.
const danteClears: ClearEstimatesViewModel = {
  kind: "ready",
  byLane: {
    alpha: {
      team: () => null,
      unit: (unitId) => (unitId === "bloodDante" ? estimateFor(6) : null),
    },
    beta: noEstimator,
    gamma: noEstimator,
  },
}
const clearsOf = (entry: HTMLElement) =>
  within(entry).getByTestId("leaderboard-clears")

describe("LeaderboardSection phone list cap", () => {
  it("lists the first 10 cards, then every card after Show all", () => {
    renderLeaderboard({ layout: "list" })
    expect(rows()).toHaveLength(10)
    const showAll = screen.getByRole("button", { name: /^Show all/ })
    const total = Number(showAll.textContent.replaceAll(/\D/g, ""))
    expect(total).toBeGreaterThan(10)
    fireEvent.click(showAll)
    expect(rows()).toHaveLength(total)
    expect(screen.queryByRole("button", { name: /^Show all/ })).toBeNull()
  })
})

describe("LeaderboardSection clears", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("shows ~n for an owned unit and — for a locked one in a Clears column after Objectives", () => {
    renderLeaderboard({ clears: danteClears })
    expect(screen.getByTestId("leaderboard-clears-head")).toHaveTextContent(
      "Clears"
    )
    // The trailing Actions column follows Clears (Stage 6).
    const headers = screen.getAllByRole("columnheader")
    expect(headers.at(-1)).toHaveTextContent("Actions")
    expect(headers.at(-2)).toHaveTextContent("Clears")
    expect(headers.at(-3)).toHaveTextContent("Objectives")
    expect(clearsOf(row("bloodDante"))).toHaveTextContent("~6")
    const locked = rows().find((entry) => entry.dataset.ownership === "locked")!
    expect(clearsOf(locked)).toHaveTextContent("—")
  })

  it("keeps the default order whatever the estimates", () => {
    renderLeaderboard()
    const order = units()
    cleanupRender()
    renderLeaderboard({ clears: danteClears })
    expect(units()).toEqual(order)
  })

  it("shows a placeholder dash while the estimate inputs load", () => {
    renderLeaderboard({ clears: { kind: "pending" } })
    expect(clearsOf(row("bloodDante"))).toHaveTextContent("–")
    expect(clearsOf(row("bloodDante"))).toHaveAttribute(
      "data-clears",
      "pending"
    )
  })

  it.each(["table", "list"] as const)(
    "announces a pending Clears figure to screen readers in the %s layout",
    (layout) => {
      renderLeaderboard({ clears: { kind: "pending" }, layout })
      expect(clearsOf(row("bloodDante"))).toHaveTextContent(
        "Estimating clears…"
      )
    }
  )

  it("hides the Clears figure when clear estimates are unavailable", () => {
    renderLeaderboard({ clears: { kind: "hidden" } })
    expect(screen.queryByTestId("leaderboard-clears-head")).toBeNull()
    expect(screen.queryAllByTestId("leaderboard-clears")).toHaveLength(0)
  })

  it("reads Objectives: N · Clears: ~n on a mobile row card", () => {
    renderLeaderboard({ clears: danteClears, layout: "list" })
    const dante = row("bloodDante")
    expect(
      within(dante).getByTestId("leaderboard-objectives")
    ).toHaveTextContent("Objectives: 2")
    expect(clearsOf(dante)).toHaveTextContent("Clears: ~6")
    expect(dante).toHaveTextContent("Objectives: 2 · Clears: ~6")
  })
})

describe("LeaderboardSection", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("lists every allowed unit by remaining points, then objectives, then name, with no sort control", () => {
    renderLeaderboard()
    expect(rows()).toHaveLength(lysanderEvent.alpha.availableUnitIds.length)
    const values = rows().map((entry) => [
      figure(entry),
      objectivesCount(entry),
    ])
    const sorted = values.toSorted((a, b) =>
      firstDifference(b[0]! - a[0]!, b[1]! - a[1]!)
    )
    expect(values).toEqual(sorted)
    expect(screen.queryByTestId("leaderboard-sort")).toBeNull()
    expect(screen.queryByRole("button", { name: /sort/i })).toBeNull()
    expect(screen.getByTestId("leaderboard-figure-head")).toHaveTextContent(
      "Remaining"
    )
    // Dante: 152 per battle × 13 uncleared battles = 1,976 remaining, 2 objectives.
    const dante = row("bloodDante")
    expect(within(dante).getByTestId("leaderboard-points")).toHaveTextContent(
      "1,976"
    )
    expect(objectivesCount(dante)).toBe(2)
  })

  it("renders objective icons as indicators, muted when not met, with no glyphs", () => {
    renderLeaderboard()
    const dante = row("bloodDante")
    const indicators = within(dante).getAllByTestId("leaderboard-objective")
    expect(indicators.map((cell) => cell.dataset.met)).toEqual([
      "false",
      "false",
      "true",
      "false",
      "true",
    ])
    expect(within(dante).getByText("No Resilient: met")).toBeInTheDocument()
    expect(within(dante).getByText("Eviscerate: not met")).toBeInTheDocument()
    for (const [index, cell] of indicators.entries()) {
      const icon = within(cell).getByTestId("objective-icon")
      expect(icon.querySelector("img")).not.toBeNull()
      expect(icon.hasAttribute("data-muted")).toBe(index !== 2 && index !== 4)
      expect(cell.querySelector("svg.lucide-check")).toBeNull()
      expect(cell.querySelector("svg.lucide-minus")).toBeNull()
    }
    // The table heads its objective columns with the same icons.
    expect(screen.getAllByTestId("leaderboard-objective-head")).toHaveLength(5)
  })

  it("shows the owned unit's rarity and rank and the locked marker for the rest", () => {
    renderLeaderboard()
    const dante = row("bloodDante")
    const lysander = row("astarLysander")

    expect(dante.dataset.ownership).toBe("owned")
    expect(within(dante).getByTestId("leaderboard-rarity")).toHaveAttribute(
      "data-rarity",
      "Legendary"
    )
    expect(within(dante).getByTestId("leaderboard-rank")).toHaveAttribute(
      "data-rank",
      "Diamond1"
    )
    expect(within(dante).queryByTestId("leaderboard-locked")).toBeNull()

    expect(lysander.dataset.ownership).toBe("locked")
    expect(
      within(lysander).getByTestId("leaderboard-locked")
    ).toHaveTextContent("Locked")
    expect(within(lysander).queryByTestId("leaderboard-rarity")).toBeNull()
    expect(within(lysander).queryByTestId("leaderboard-rank")).toBeNull()
  })

  it("turns Deduct scored points off to show and order by points per battle", () => {
    renderLeaderboard()
    expect(filterOption("Points", "Remaining")).toHaveAttribute(
      "aria-checked",
      "true"
    )

    act(() => {
      fireEvent.click(filterOption("Points", "All"))
    })
    expect(screen.getByTestId("leaderboard-figure-head")).toHaveTextContent(
      "Per battle"
    )
    expect(figure(row("bloodDante"))).toBe(152)
    const values = rows().map((entry) => figure(entry))
    expect(values).toEqual(values.toSorted((a, b) => b - a))
  })

  it("re-orders by remaining points on a partly cleared lane", () => {
    // Untouched: every figure is per battle × 18, so the order matches per battle.
    renderLeaderboard({}, untouched)
    expect(figure(row("bloodDante"))).toBe(2736)
  })

  it("hides locked units with Only unlocked", () => {
    renderLeaderboard()
    fireEvent.click(filterOption("Units", "Unlocked"))
    expect(units()).toEqual(["bloodDante", "ultraCalgar"])
  })

  it("shows the no-unlocked body on a lane none of the owned units can play", () => {
    renderLeaderboard({ laneId: "beta" })
    fireEvent.click(filterOption("Units", "Unlocked"))
    expect(rows()).toHaveLength(0)
    expect(screen.getByTestId("leaderboard-no-unlocked")).toBeInTheDocument()

    act(() => {
      fireEvent.click(
        within(screen.getByTestId("leaderboard-no-unlocked")).getByRole(
          "button",
          // The Filters dialog is still open, so the page behind it is aria-hidden.
          { name: "Clear filters", hidden: true }
        )
      )
    })
    expect(rows().length).toBeGreaterThan(0)
    expect(filterOption("Units", "Unlocked")).toHaveAttribute(
      "aria-checked",
      "false"
    )
  })

  it("keeps only the units the lane's teams use with Only in my teams", () => {
    renderLeaderboard({
      teamUnitIds: {
        alpha: new Set(["bloodDante", "ultraCalgar"]),
        beta: new Set(["ultraTigurius"]),
        gamma: new Set(),
      },
    })
    openFilters()
    act(() => {
      fireEvent.click(filterOption("Units", "In teams"))
    })
    expect(units()).toEqual(["bloodDante", "ultraCalgar"])
  })

  it("shows the none-in-teams body when the lane's teams have no units", () => {
    renderLeaderboard({
      laneId: "gamma",
      teamUnitIds: {
        alpha: new Set(["bloodDante"]),
        beta: new Set(),
        gamma: new Set(),
      },
    })
    openFilters()
    act(() => {
      fireEvent.click(filterOption("Units", "In teams"))
    })
    expect(rows()).toHaveLength(0)
    expect(
      screen.getByText("Your teams here have no units yet.")
    ).toBeInTheDocument()
  })

  it("disables Only in my teams while the plan is unavailable", () => {
    renderLeaderboard()
    openFilters()
    expect(filterOption("Units", "In teams")).toHaveAttribute(
      "aria-disabled",
      "true"
    )
  })

  it("narrows the rows to units satisfying every selected objective", () => {
    renderLeaderboard()
    const before = rows().length
    fireEvent.click(chip(flyingKey))
    expect(rows().length).toBeLessThan(before)
    expect(units()).toContain("bloodDante")
    expect(chip(flyingKey)).toHaveAttribute("data-state", "on")

    fireEvent.click(chip(noResilientKey))
    expect(units()).toContain("bloodDante")
    for (const entry of rows()) {
      const met = within(entry)
        .getAllByTestId("leaderboard-objective")
        .map((cell) => cell.dataset.met)
      expect(met[2]).toBe("true")
      expect(met[4]).toBe("true")
    }
  })

  it("shows the empty body with a clear action when no unit matches", () => {
    renderLeaderboard()
    // No fixture unit both flies and deals Eviscerate damage.
    fireEvent.click(chip(flyingKey))
    fireEvent.click(chip(eviscerateKey))
    expect(rows()).toHaveLength(0)
    expect(screen.getByTestId("leaderboard-none-match")).toHaveTextContent(
      "No unit satisfies these objectives."
    )

    act(() => {
      fireEvent.click(screen.getByTestId("leaderboard-clear-filter"))
    })
    expect(rows().length).toBeGreaterThan(0)
    expect(
      screen
        .getAllByTestId("leaderboard-objective-chip")
        .every((element) => element.dataset.state === "off")
    ).toBe(true)
  })

  it("finds a unit by name, ignoring case and accents, without counting as a filter", () => {
    renderLeaderboard()
    fireEvent.change(search(), { target: { value: "DÁNT" } })
    expect(units()).toEqual(["bloodDante"])
    // Each row still shows which objectives the unit fits.
    expect(
      within(row("bloodDante")).getAllByTestId("leaderboard-objective")
    ).toHaveLength(lysanderEvent.alpha.unitsRestrictions.length)
    expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument()
  })

  it("combines the search with the filters", () => {
    renderLeaderboard()
    fireEvent.click(filterOption("Units", "Unlocked"))
    fireEvent.click(screen.getByRole("button", { name: "Done" }))
    fireEvent.change(search(), { target: { value: "calgar" } })
    expect(units()).toEqual(["ultraCalgar"])

    // A locked unit's name finds it, and Only unlocked is what hides it.
    const [locked] = lysanderEvent.alpha.availableUnitIds.filter(
      (id) => id !== "bloodDante" && id !== "ultraCalgar"
    )
    fireEvent.change(search(), {
      target: { value: i18n.t(locked ?? "", { ns: "characters" }) },
    })
    expect(screen.getByTestId("leaderboard-no-unlocked")).toBeInTheDocument()
  })

  it("says no unit matches the search and clears it", () => {
    renderLeaderboard()
    fireEvent.change(search(), { target: { value: "zzz" } })
    expect(rows()).toHaveLength(0)
    expect(
      screen.getByTestId("leaderboard-none-match-search")
    ).toHaveTextContent("No unit matches “zzz”.")
    expect(screen.queryByTestId("leaderboard-clear-filter")).toBeNull()

    fireEvent.click(screen.getByTestId("leaderboard-clear-search"))
    expect(search()).toHaveValue("")
    expect(rows()).toHaveLength(lysanderEvent.alpha.availableUnitIds.length)
  })

  it("copies the shown rows as CSV, in the table's columns, and is disabled with no rows", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    })
    renderLeaderboard()
    fireEvent.change(search(), { target: { value: "dante" } })
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy as CSV" }))
    })
    expect(writeText).toHaveBeenCalledOnce()
    const [header, dante, end] = String(writeText.mock.calls[0]?.[0]).split(
      "\r\n",
      3
    )
    const objectives = lysanderEvent.alpha.unitsRestrictions.length
    expect(header?.split(",").slice(0, 3)).toEqual([
      "Unit",
      "Progression",
      "Rank",
    ])
    expect(header?.split(",").slice(-2)).toEqual(["Remaining", "Objectives"])
    expect(header?.split(",")).toHaveLength(3 + objectives + 2)
    // Dante: owned Legendary 5★ at Diamond I, 1,976 remaining with 2 objectives met.
    expect(dante).toMatch(/^Dante,Legendary 5★,Diamond I,/)
    expect(dante?.split(",").slice(-2)).toEqual(["1976", "2"])
    expect(end).toBe("")

    fireEvent.change(search(), { target: { value: "zzz" } })
    expect(screen.getByRole("button", { name: "Copy as CSV" })).toBeDisabled()
  })

  it("marks a selected objective chip as pressed with the thick primary border and tint", () => {
    renderLeaderboard()
    fireEvent.click(chip(flyingKey))
    expect(chip(flyingKey)).toHaveAttribute("aria-pressed", "true")
    expect(chip(flyingKey)).toHaveClass(
      "data-[state=on]:border-2",
      "data-[state=on]:border-primary",
      "data-[state=on]:bg-primary/10"
    )
    expect(chip(eviscerateKey)).toHaveAttribute("aria-pressed", "false")
  })

  it("shows unknown ownership with the toggle disabled when the roster is unavailable", () => {
    renderLeaderboard({
      rows: buildLeaderboardRows(
        lysanderEvent,
        legendaryEventCharacters,
        undefined,
        fiveCleared
      ),
    })
    expect(
      screen.getByTestId("leaderboard-roster-not-synced")
    ).toHaveTextContent("Your roster hasn't synced yet")
    expect(filterOption("Units", "Unlocked")).toHaveAttribute(
      "aria-disabled",
      "true"
    )
    expect(screen.queryAllByTestId("leaderboard-locked")).toHaveLength(0)
    expect(screen.queryAllByTestId("leaderboard-rank")).toHaveLength(0)
    expect(rows().every((entry) => entry.dataset.ownership === "unknown")).toBe(
      true
    )
  })

  it("treats a failed roster read like an unsynced roster", () => {
    renderLeaderboard({
      rows: buildLeaderboardRows(
        lysanderEvent,
        legendaryEventCharacters,
        "error",
        fiveCleared
      ),
    })
    expect(
      screen.getByTestId("leaderboard-roster-not-synced")
    ).toBeInTheDocument()
    expect(rows().length).toBeGreaterThan(0)
  })

  it("deducts nothing and says so when the progress read failed", () => {
    renderLeaderboard({}, { kind: "unavailable" })
    expect(
      screen.getByTestId("leaderboard-progress-unavailable")
    ).toHaveTextContent("Synced progress unavailable")
    expect(figure(row("bloodDante"))).toBe(2736)
    expect(screen.queryAllByTestId("leaderboard-objective-count")).toEqual([])
  })

  it("lists one unlabeled chip row for the lane, each chip with its cleared count", () => {
    renderLeaderboard()
    openFilters()
    expect(screen.getAllByTestId("leaderboard-objective-group")).toHaveLength(1)
    expect(screen.queryByTestId("leaderboard-objective-group-label")).toBeNull()
    expect(
      screen
        .getAllByTestId("leaderboard-objective-count")
        .map((count) => count.textContent)
    ).toEqual(["5 / 18", "5 / 18", "5 / 18", "5 / 18", "5 / 18"])
    expect(chip(flyingKey)).toHaveTextContent("Flying5 / 18")
  })

  it("marks Healer and Mechanic units with the trait icon after the name", () => {
    renderLeaderboard()
    const mechanic = within(row("admecDominus")).getByTestId(
      "leaderboard-trait"
    )
    expect(mechanic.dataset.trait).toBe("Mechanic")
    expect(mechanic).toHaveTextContent("Mechanic")
    expect(mechanic.querySelector("img")?.getAttribute("src")).toContain(
      "ui_icon_trait_mechanic_01"
    )
    expect(
      within(row("bloodDante")).queryByTestId("leaderboard-trait")
    ).toBeNull()
  })

  it("shows the no-eligible body for a lane that allows nobody", () => {
    renderLeaderboard({
      rows: buildLeaderboardRows(
        lysanderEvent,
        legendaryEventCharacters.filter((unit) => unit.alliance === "Xenos"),
        owned,
        fiveCleared
      ),
    })
    expect(screen.getByTestId("leaderboard-no-eligible")).toHaveTextContent(
      "No unit can play in this lane."
    )
  })

  it("renders row cards with the figure label and Objectives: N on the list layout", () => {
    renderLeaderboard({ layout: "list" })
    expect(screen.getByTestId("leaderboard-list")).toBeInTheDocument()
    expect(screen.queryByTestId("leaderboard-table")).toBeNull()
    const dante = row("bloodDante")
    expect(within(dante).getByTestId("leaderboard-points")).toHaveTextContent(
      "1,976 remaining"
    )
    expect(
      within(dante).getByTestId("leaderboard-objectives")
    ).toHaveTextContent("Objectives: 2")

    fireEvent.click(filterOption("Points", "All"))
    expect(within(dante).getByTestId("leaderboard-points")).toHaveTextContent(
      "152 per battle"
    )
  })

  describe("goals (Stage 6)", () => {
    const openMenu = async (unit: string) => {
      const trigger = within(row(unit)).getByTestId("leaderboard-row-menu")
      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false })
      return screen.findByTestId("leaderboard-create-goal")
    }

    it("ends each table row with an actions menu whose Create goal names the lane", async () => {
      const onCreateGoal = vi.fn()
      renderLeaderboard({ goals: { ...noGoals, onCreateGoal } })
      expect(
        screen.getByRole("columnheader", { name: "Actions" })
      ).toBeInTheDocument()
      expect(
        within(row("bloodDante")).getByRole("button", {
          name: "Actions for Dante",
        })
      ).toBeInTheDocument()
      const order = units()
      fireEvent.click(await openMenu("bloodDante"))
      expect(onCreateGoal).toHaveBeenCalledWith("bloodDante", "alpha")
      expect(units()).toEqual(order)
    })

    it("puts a 44px actions button in each mobile card's corner", () => {
      renderLeaderboard({ layout: "list" })
      expect(
        within(row("bloodDante")).getByTestId("leaderboard-row-menu")
      ).toHaveClass("size-11")
    })

    it("shows the goal badge and the preview marker", () => {
      renderLeaderboard({
        goals: {
          ...noGoals,
          availability: "ready",
          previewEnabled: true,
          previewed: new Set(["ultraCalgar"]),
          badgeLines: (unitId) =>
            unitId === "ultraCalgar"
              ? ["Rank to Gold II", "Ascension to Legendary Red Three Stars"]
              : [],
        },
      })
      expect(
        within(row("ultraCalgar")).getByRole("button", {
          name: "Goals: Rank to Gold II; Ascension to Legendary Red Three Stars",
        })
      ).toBeInTheDocument()
      expect(
        within(row("ultraCalgar")).getByTestId("leaderboard-preview-marker")
      ).toBeInTheDocument()
      expect(
        within(row("bloodDante")).queryByTestId("unit-goal-badge")
      ).not.toBeInTheDocument()
    })

    it("disables the Goals Preview switch with the reason", () => {
      renderLeaderboard({ goals: { ...noGoals, availability: "failed" } })
      expect(filterSwitch("Goals preview")).toBeDisabled()
      expect(filter("leaderboard-goals-preview-hint")).toHaveTextContent(
        "Goals unavailable"
      )
      cleanupRender()
      renderLeaderboard()
      expect(filter("leaderboard-goals-preview-hint")).toHaveTextContent(
        "No active goals for this event's units"
      )
      cleanupRender()
      renderLeaderboard({ goals: { ...noGoals, availability: "noRoster" } })
      expect(filterSwitch("Goals preview")).toBeDisabled()
      expect(filter("leaderboard-goals-preview-hint")).toHaveTextContent(
        "Sync your roster to preview goals"
      )
    })

    it("turns Goals Preview on through the page", () => {
      const onPreviewChange = vi.fn()
      renderLeaderboard({
        goals: { ...noGoals, availability: "ready", onPreviewChange },
      })
      fireEvent.click(filterSwitch("Goals preview"))
      expect(onPreviewChange).toHaveBeenCalledWith(true)
    })
  })

  describe.each(["table", "list"] as const)(
    "Add to new team (%s)",
    (layout) => {
      const openMenu = async (unit: string) => {
        fireEvent.pointerDown(
          within(row(unit)).getByTestId("leaderboard-row-menu"),
          { button: 0, ctrlKey: false }
        )
        await screen.findByTestId("leaderboard-create-goal")
      }

      it("follows Create goal and opens the editor on the lane with the unit", async () => {
        const onAddToTeam = vi.fn()
        const onCreateGoal = vi.fn()
        renderLeaderboard({
          layout,
          onAddToTeam,
          goals: { ...noGoals, onCreateGoal },
        })
        await openMenu("bloodDante")
        expect(
          screen.getAllByRole("menuitem").map((item) => item.textContent)
        ).toEqual(["Create goal", "Add to new team"])
        fireEvent.click(screen.getByTestId("leaderboard-add-to-team"))
        expect(onAddToTeam).toHaveBeenCalledWith("bloodDante", "alpha")

        await openMenu("bloodDante")
        fireEvent.click(screen.getByTestId("leaderboard-create-goal"))
        expect(onCreateGoal).toHaveBeenCalledWith("bloodDante", "alpha")
      })

      it("offers it for a locked unit", async () => {
        const onAddToTeam = vi.fn()
        renderLeaderboard({ layout, onAddToTeam })
        const locked = rows().find(
          (entry) => entry.dataset.ownership === "locked"
        )!
        await openMenu(locked.dataset.unit!)
        fireEvent.click(screen.getByTestId("leaderboard-add-to-team"))
        expect(onAddToTeam).toHaveBeenCalledWith(locked.dataset.unit, "alpha")
      })
    }
  )
})
