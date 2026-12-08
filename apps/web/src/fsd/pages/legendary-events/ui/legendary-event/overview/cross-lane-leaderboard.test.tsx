import userEvent from "@testing-library/user-event"
import { useState } from "react"
import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { objectiveFilterKey } from "@/entities/legendary-event"
import type {
  CrossLaneLeaderboardRow,
  LegendaryEventProgress,
} from "@/entities/legendary-event"
import {
  fixtureCharacter,
  legendaryEventCharacters,
} from "@/test/fixtures/legendary-event-characters"
import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { act, fireEvent, render, screen, within } from "@/test/render"

import {
  buildLeaderboardRows,
  buildProgressGridViewModel,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import type {
  LeaderboardGoalsViewModel,
  LeaderboardRowsViewModel,
  ProgressGridViewModel,
} from "../../../model/legendary-event/legendary-event-page.view-model"
import { CrossLaneLeaderboard } from "./cross-lane-leaderboard"

let i18n: I18n

const dante = fixtureCharacter("bloodDante")
const row = (
  unit: CrossLaneLeaderboardRow["unit"],
  lanes: CrossLaneLeaderboardRow["lanes"],
  satisfiedKeys: string[] = []
): CrossLaneLeaderboardRow => ({
  unit,
  ownership: "owned",
  satisfiedKeys,
  lanes,
})
// The spec's example: Dante 2,736 on Alpha, 1,200 on Beta, not allowed on Gamma (sum 3,936).
const danteRow = row(dante, {
  alpha: { pointsPerBattle: 152, remainingPoints: 2736 },
  beta: { pointsPerBattle: 100, remainingPoints: 1200 },
  gamma: undefined,
})
const otherRow = row(
  { ...dante, id: "other" as never, name: "Other" },
  {
    alpha: { pointsPerBattle: 300, remainingPoints: 3000 },
    beta: undefined,
    gamma: undefined,
  }
)
const flying = objectiveFilterKey({
  kind: "Trait",
  target: "Flying",
  exclude: false,
})
const noResilient = objectiveFilterKey({
  kind: "Trait",
  target: "Resilient",
  exclude: true,
})
// Alpha clears Flying (id 3) in 3 of 18 battles; Beta and Gamma have no record.
const progress: ProgressGridViewModel = buildProgressGridViewModel(
  lysanderEvent,
  {
    id: "astarLysander",
    alpha: {
      encounters: Array.from({ length: 3 }, () => ({
        objectivesCleared: [0, 3],
        highScore: 30,
        encounterPoints: 30,
      })),
    },
    beta: null,
    gamma: null,
  } as unknown as LegendaryEventProgress
)
const ready: LeaderboardRowsViewModel = {
  kind: "ready",
  rowsByLane: { alpha: [], beta: [], gamma: [] },
  crossLaneRows: [otherRow, danteRow],
  rosterAvailable: true,
  progressAvailable: true,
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
  progressGrid = progress,
  goals = noGoals,
  onAddToTeam,
  teamUnitIds,
  laneIds = ["alpha", "beta", "gamma"],
}: {
  rows: LeaderboardRowsViewModel
  layout: "table" | "list"
  progressGrid?: ProgressGridViewModel
  goals?: LeaderboardGoalsViewModel
  onAddToTeam?: (unitId: string, laneId: "alpha" | "beta" | "gamma") => void
  /** The page's shown lanes. */
  laneIds?: readonly ("alpha" | "beta" | "gamma")[]
  teamUnitIds?: Record<"alpha" | "beta" | "gamma", ReadonlySet<string>>
}) {
  const [query, setQuery] = useState("")
  const [onlyUnlocked, setOnlyUnlocked] = useState(false)
  const [onlyInTeams, setOnlyInTeams] = useState(false)
  const [deductScored, setDeductScored] = useState(true)
  const [selectedObjectives, setSelectedObjectives] = useState<
    ReadonlySet<string>
  >(new Set())
  return (
    <CrossLaneLeaderboard
      event={lysanderEvent}
      laneIds={laneIds}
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
        clears: { kind: "hidden" },
        goals,
        onAddToTeam,
      }}
      progressGrid={progressGrid}
    />
  )
}

const renderOverview = (
  layout: "table" | "list" = "table",
  rows = ready,
  progressGrid = progress
) =>
  render(<Harness layout={layout} progressGrid={progressGrid} rows={rows} />, {
    wrapper: i18nWrapper(i18n),
  })
/** The filters live in the Filters dialog: open it (once) before reaching a filter. */
const openFilters = () => {
  if (!screen.queryByTestId("leaderboard-filters-panel"))
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }))
}
const closeFilters = () =>
  fireEvent.click(screen.getByRole("button", { name: "Done" }))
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
const units = () =>
  screen.getAllByTestId("leaderboard-row").map((r) => r.dataset.unit)
const laneFigures = (unit: string) =>
  within(
    screen
      .getAllByTestId("leaderboard-row")
      .find((r) => r.dataset.unit === unit)!
  )
    .getAllByTestId("leaderboard-lane-points")
    .map((cell) => cell.textContent)

describe("CrossLaneLeaderboard", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })
  beforeEach(() => {
    localStorage.clear()
  })

  it("hides the filters behind a Filters button that counts the active ones", () => {
    renderOverview()
    expect(screen.queryByTestId("leaderboard-filters-panel")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Filters" }))
    expect(screen.getByRole("dialog", { name: "Filters" })).toBeVisible()
    act(() => {
      fireEvent.click(screen.getAllByTestId("leaderboard-objective-chip")[0]!)
    })
    closeFilters()
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
  })

  it("compares only the page's shown lanes", () => {
    render(
      <Harness laneIds={["beta", "gamma"]} layout="table" rows={ready} />,
      {
        wrapper: i18nWrapper(i18n),
      }
    )
    expect(screen.queryByRole("columnheader", { name: /Alpha/ })).toBeNull()
    expect(laneFigures("bloodDante")).toEqual(["1,200", "—"])
    expect(screen.queryByRole("button", { name: /^Lanes/ })).toBeNull()
    openFilters()
    expect(
      screen
        .getAllByTestId("leaderboard-objective-group")
        .map((g) => g.dataset.lane)
    ).toEqual(["beta", "gamma"])
  })

  it("drops a lane's sort when the page hides that lane", () => {
    const view = render(<Harness layout="table" rows={ready} />, {
      wrapper: i18nWrapper(i18n),
    })
    fireEvent.click(
      within(screen.getByRole("columnheader", { name: /^Beta/ })).getByRole(
        "button"
      )
    )
    view.rerender(<Harness laneIds={["alpha"]} layout="table" rows={ready} />)
    view.rerender(<Harness layout="table" rows={ready} />)
    expect(
      screen.getByRole("columnheader", { name: /^Beta/ })
    ).not.toHaveAttribute("aria-sort", "descending")
  })

  it("sorts by a lane, rarity or rank from the column headings", () => {
    renderOverview("table", {
      ...ready,
      crossLaneRows: [
        {
          ...otherRow,
          rank: "Iron1",
          rarity: "Epic",
          progression: "Epic:RedTwoStars",
        },
        {
          ...danteRow,
          rank: "Diamond3",
          rarity: "Rare",
          progression: "Rare:FourStars",
        },
      ],
    })
    expect(units()).toEqual(["bloodDante", "other"])
    const sortBy = (name: RegExp) =>
      fireEvent.click(
        within(screen.getByRole("columnheader", { name })).getByRole("button")
      )
    sortBy(/^Beta/)
    expect(units()).toEqual(["bloodDante", "other"])
    sortBy(/^Rarity/)
    expect(units()).toEqual(["other", "bloodDante"])
    expect(
      screen.getByRole("columnheader", { name: /^Rarity/ })
    ).toHaveAttribute("aria-sort", "descending")
    sortBy(/^Rank/)
    expect(units()).toEqual(["bloodDante", "other"])
    expect(
      within(screen.getAllByTestId("leaderboard-row")[0]!).getByTestId(
        "leaderboard-progression"
      )
    ).toHaveTextContent("4")
  })

  it("copies the rows as CSV in the order the table's sort shows", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    })
    renderOverview("table", {
      ...ready,
      crossLaneRows: [
        { ...otherRow, rank: "Iron1", progression: "Epic:RedTwoStars" },
        { ...danteRow, rank: "Diamond3", progression: "Rare:FourStars" },
      ],
    })
    fireEvent.click(
      within(screen.getByRole("columnheader", { name: /^Rarity/ })).getByRole(
        "button"
      )
    )
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy as CSV" }))
    })
    const [header, first, second] = String(writeText.mock.calls[0]?.[0]).split(
      "\r\n",
      3
    )
    expect(header).toBe(
      "Unit,Progression,Rank,Alpha (Remaining),Beta (Remaining),Gamma (Remaining),Total (Remaining),Alpha objectives,Beta objectives,Gamma objectives"
    )
    expect(first).toMatch(/,Epic 2★,Iron I,/)
    expect(second).toMatch(/^Dante,Rare 4★,Diamond III,/)
  })

  it("puts the actions menu right after the unit's name", () => {
    renderOverview()
    const first = screen.getAllByTestId("leaderboard-row")[0]!
    const name = within(first).getByTestId("leaderboard-unit-name")
    const menu = within(first).getByTestId("leaderboard-row-menu")
    expect(name.closest("td")).toContainElement(menu)
  })

  it("shows one figure per lane, — for a disallowed lane, ordered by the sum", () => {
    renderOverview()
    expect(screen.getByTestId("cross-lane-table")).toBeInTheDocument()
    expect(units()).toEqual(["bloodDante", "other"])
    expect(laneFigures("bloodDante")).toEqual(["2,736", "1,200", "—"])
    const cells = within(
      screen.getAllByTestId("leaderboard-row")[0]!
    ).getAllByTestId("leaderboard-lane-points")
    expect(cells[0]).toHaveAttribute("aria-label", "Alpha: 2,736")
    expect(cells[2]).toHaveAttribute("aria-label", "Gamma: not allowed")
    expect(
      screen.getByRole("columnheader", { name: "Alpha" })
    ).toBeInTheDocument()
    expect(screen.getByTestId("leaderboard-figure-head")).toHaveTextContent(
      "Remaining"
    )
  })

  it("keeps only the units the shown lanes' teams use with Only in my teams", async () => {
    const user = userEvent.setup()
    const teamUnitIds = {
      alpha: new Set<string>(),
      beta: new Set(["bloodDante"]),
      gamma: new Set<string>(),
    }
    const view = render(
      <Harness layout="table" rows={ready} teamUnitIds={teamUnitIds} />,
      { wrapper: i18nWrapper(i18n) }
    )
    openFilters()
    await user.click(filterOption("Units", "In teams"))
    expect(units()).toEqual(["bloodDante"])
    closeFilters()
    expect(
      screen.getByRole("button", { name: "Filters, 1 active" })
    ).toBeInTheDocument()
    // Beta hidden by the page: no shown lane's team uses a unit any more.
    view.rerender(
      <Harness
        laneIds={["alpha", "gamma"]}
        layout="table"
        rows={ready}
        teamUnitIds={teamUnitIds}
      />
    )
    expect(screen.queryAllByTestId("leaderboard-row")).toHaveLength(0)
    expect(
      screen.getByText("Your teams here have no units yet.")
    ).toBeInTheDocument()
  })

  it("disables Only in my teams while the plan is unavailable", () => {
    renderOverview()
    openFilters()
    expect(filterOption("Units", "In teams")).toHaveAttribute(
      "aria-disabled",
      "true"
    )
  })

  it("re-orders by points per battle when Deduct scored points is off", () => {
    renderOverview()
    fireEvent.click(filterOption("Points", "All"))
    expect(units()).toEqual(["other", "bloodDante"])
    expect(laneFigures("bloodDante")).toEqual(["152", "100", "—"])
  })

  it("renders row cards with one labelled line per lane on mobile", () => {
    renderOverview("list")
    expect(screen.getByTestId("cross-lane-list")).toBeInTheDocument()
    expect(screen.queryByTestId("cross-lane-table")).toBeNull()
    expect(laneFigures("bloodDante")).toEqual(["2,736", "1,200", "—"])
    const lines = within(
      screen
        .getAllByTestId("leaderboard-row")
        .find((r) => r.dataset.unit === "bloodDante")!
    ).getAllByTestId("leaderboard-lane-cell")
    expect(lines.map((line) => line.dataset.lane)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ])
    expect(lines[0]).toHaveTextContent(/^Alpha/)
    expect(
      within(lines[0]!).getByTestId("leaderboard-lane-objective-count")
    ).toHaveTextContent(/^\d+ \/ 5$/)
  })

  it("groups the chips per lane under Alpha, Beta and Gamma with cleared counts", () => {
    renderOverview()
    openFilters()
    const groups = screen.getAllByTestId("leaderboard-objective-group")
    expect(groups.map((group) => group.dataset.lane)).toEqual([
      "alpha",
      "beta",
      "gamma",
    ])
    expect(
      groups.map(
        (group) =>
          within(group).getByTestId("leaderboard-objective-group-label")
            .textContent
      )
    ).toEqual(["Alpha objectives", "Beta objectives", "Gamma objectives"])
    const chips = screen.getAllByTestId("leaderboard-objective-chip")
    expect(chips).toHaveLength(15)
    expect(chips.map((chip) => chip.textContent)).toEqual(
      expect.arrayContaining(["Flying3 / 18", "Orks0 / 18", "Healer0 / 18"])
    )
    expect(
      within(groups[0]!)
        .getAllByTestId("leaderboard-objective-count")
        .map((count) => count.textContent)
    ).toEqual(["0 / 18", "0 / 18", "3 / 18", "0 / 18", "0 / 18"])
  })

  it("shows no counts when the progress read failed", () => {
    renderOverview("table", ready, { kind: "unavailable" })
    openFilters()
    expect(screen.getAllByTestId("leaderboard-objective-chip")).toHaveLength(15)
    expect(screen.queryAllByTestId("leaderboard-objective-count")).toEqual([])
  })

  it("shows how many of each lane's objectives the unit meets above the figure, none for a disallowed lane", async () => {
    const user = userEvent.setup()
    renderOverview("table", {
      ...ready,
      crossLaneRows: [
        otherRow,
        { ...danteRow, satisfiedKeys: [flying, noResilient] },
      ],
    })
    const cells = within(
      screen
        .getAllByTestId("leaderboard-row")
        .find((r) => r.dataset.unit === "bloodDante")!
    ).getAllByTestId("leaderboard-lane-cell")
    const count = (cell: HTMLElement) =>
      within(cell).queryByTestId("leaderboard-lane-objective-count")
        ?.textContent
    expect(count(cells[0]!)).toBe("2 / 5")
    expect(count(cells[1]!)).toBe(
      `0 / ${lysanderEvent.beta.unitsRestrictions.length}`
    )
    expect(count(cells[2]!)).toBeUndefined()
    const trigger = within(cells[0]!).getByTestId("leaderboard-lane-objectives")
    expect(trigger).toHaveAccessibleName(/^Alpha: meets 2 of 5 objectives/)
    await user.hover(trigger)
    const hint = (await screen.findAllByRole("tooltip"))[0]!
    // Alpha's objectives in lane order: only Flying (3rd) and No Resilient (5th) are met.
    expect(
      within(hint)
        .getAllByTestId("leaderboard-objective")
        .map((item) => item.dataset.met)
    ).toEqual(["false", "false", "true", "false", "true"])
    expect(within(hint).getByText("Flying: met")).toBeInTheDocument()
  })

  it("filters by objective across lanes and offers to clear an empty result", () => {
    const rows: LeaderboardRowsViewModel = {
      ...ready,
      crossLaneRows: [otherRow, { ...danteRow, satisfiedKeys: [flying] }],
    }
    renderOverview("table", rows)
    openFilters()
    const chip = screen
      .getAllByTestId("leaderboard-objective-chip")
      .find((element) => element.dataset.objective === flying)!
    act(() => {
      fireEvent.click(chip)
    })
    expect(units()).toEqual(["bloodDante"])

    const healer = screen
      .getAllByTestId("leaderboard-objective-chip")
      .find((element) => element.dataset.objective === "Trait:Healer:is")!
    act(() => {
      fireEvent.click(healer)
    })
    expect(screen.getByTestId("leaderboard-none-match")).toBeInTheDocument()
    act(() => {
      fireEvent.click(screen.getByTestId("leaderboard-clear-filter"))
    })
    expect(units()).toEqual(["bloodDante", "other"])
  })

  it("searches the units by name", () => {
    renderOverview()
    const search = screen.getByRole("searchbox", { name: "Search units" })
    fireEvent.change(search, { target: { value: "dante" } })
    expect(units()).toEqual(["bloodDante"])
    fireEvent.change(search, { target: { value: "nobody" } })
    expect(
      screen.getByTestId("leaderboard-none-match-search")
    ).toHaveTextContent("No unit matches “nobody”.")
  })

  it("builds real rows from the catalog: Farsight only on Beta", () => {
    renderOverview("table", {
      ...ready,
      crossLaneRows: [],
    })
    expect(screen.getByTestId("leaderboard-no-eligible")).toBeInTheDocument()
    expect(legendaryEventCharacters.length).toBeGreaterThan(0)
  })

  it("opens Create goal from a row's actions menu with no lane", async () => {
    const onCreateGoal = vi.fn()
    render(
      <Harness
        goals={{ ...noGoals, onCreateGoal }}
        layout="table"
        rows={ready}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    const menu = screen.getAllByRole("button", { name: /^Actions for / })[0]!
    fireEvent.pointerDown(menu, { button: 0, ctrlKey: false })
    fireEvent.click(await screen.findByTestId("leaderboard-create-goal"))
    expect(onCreateGoal).toHaveBeenCalledWith(
      screen.getAllByTestId("leaderboard-row")[0]!.dataset.unit,
      null
    )
  })

  describe.each(["table", "list"] as const)(
    "Add to new team (%s)",
    (layout) => {
      // Real rows: Dante is allowed on Alpha and Gamma, not on Beta; the roster owns nobody.
      const realRows = buildLeaderboardRows(
        lysanderEvent,
        legendaryEventCharacters,
        [],
        progress
      )
      const openDanteMenu = async () => {
        // Phones list 10 cards before Show all (audit 3 T2).
        const showAll = screen.queryByRole("button", { name: /^Show all/ })
        if (showAll) fireEvent.click(showAll)
        const dantes = screen
          .getAllByTestId("leaderboard-row")
          .find((entry) => entry.dataset.unit === "bloodDante")!
        expect(dantes).toHaveAttribute("data-ownership", "locked")
        fireEvent.pointerDown(
          within(dantes).getByTestId("leaderboard-row-menu"),
          { button: 0, ctrlKey: false }
        )
        await screen.findByTestId("leaderboard-create-goal")
      }

      it("lists one item per lane allowing the unit, after Create goal", async () => {
        const onAddToTeam = vi.fn()
        render(
          <Harness layout={layout} onAddToTeam={onAddToTeam} rows={realRows} />,
          { wrapper: i18nWrapper(i18n) }
        )
        await openDanteMenu()
        expect(
          screen.getAllByRole("menuitem").map((item) => item.textContent)
        ).toEqual([
          "Create goal",
          "Add to new team on Alpha",
          "Add to new team on Gamma",
        ])
        fireEvent.click(screen.getByText("Add to new team on Gamma"))
        expect(onAddToTeam).toHaveBeenCalledWith("bloodDante", "gamma")
      })

      it("offers no Add to new team while teams cannot be edited", async () => {
        render(<Harness layout={layout} rows={realRows} />, {
          wrapper: i18nWrapper(i18n),
        })
        await openDanteMenu()
        expect(screen.queryByTestId("leaderboard-add-to-team")).toBeNull()
      })
    }
  )
})
