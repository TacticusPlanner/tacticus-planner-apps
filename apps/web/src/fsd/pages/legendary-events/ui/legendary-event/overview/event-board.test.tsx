import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it, vi } from "vitest"

import {
  DEFAULT_UNIT_TILE_VIEW,
  UnitTileSettingsContext,
} from "@/entities/legendary-event"
import type {
  LegendaryEventLaneId,
  LegendaryEventPlan,
  LegendaryEventRosterUnit,
  LegendaryEventTeam,
  UnitTileView,
} from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import type { TeamsSectionState } from "../../../model/legendary-event/teams/teams.view-model"
import { EventBoard } from "./event-board"

// Every member derives objective 0 only, so a team covers objective 0 when it stores it.
vi.mock("@/entities/legendary-event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/legendary-event")>()),
  derivedTeamCoverage: () => [0],
}))

// The lanes' enemy factions come from the catalog battles; a test sets them here.
const enemyFactions = vi.hoisted(() => ({
  value: undefined as
    Record<"alpha" | "beta" | "gamma", readonly string[]> | undefined,
}))
vi.mock(
  "../../../model/legendary-event/overview/use-lane-enemy-factions",
  () => ({ useLaneEnemyFactions: () => enemyFactions.value })
)

let i18n: I18n

const team = (
  id: string,
  laneId: LegendaryEventTeam["laneId"],
  name: string
): LegendaryEventTeam => ({
  id,
  laneId,
  name,
  sortOrder: 0,
  memberUnitIds: ["ultraCalgar", "ultraTigurius", "ultraTitus"],
  reserveUnitId: null,
  objectiveIndexes: [0],
  runDepths: [],
})

const plan: LegendaryEventPlan = {
  eventId: "astarLysander",
  revision: 1,
  catalogVersion: "1",
  notes: null,
  showPaidOptions: false,
  runs: [],
  annotations: [],
  teams: [team("a1", "alpha", "Alpha squad"), team("b1", "beta", "Beta squad")],
}

const ready: TeamsSectionState = {
  kind: "ready",
  plan,
  units: [],
  roster: undefined,
}

const rosterUnit = (unitId: string): LegendaryEventRosterUnit =>
  ({
    unitId,
    rank: "Gold2",
    progressionIndex: "Legendary:RedFourStars",
    abilities: [
      { abilityId: "active", level: 35 },
      { abilityId: "passive", level: 28 },
    ],
  }) as unknown as LegendaryEventRosterUnit

const withUnits: TeamsSectionState = {
  kind: "ready",
  plan,
  units: legendaryEventCharacters as never,
  roster: [rosterUnit("ultraCalgar")],
}

function renderBoard(
  teams: TeamsSectionState = ready,
  catalog: Parameters<typeof EventBoard>[0]["catalog"] = teams.kind === "ready"
    ? { units: teams.units, roster: teams.roster }
    : { units: "loading", roster: undefined },
  laneIds: readonly LegendaryEventLaneId[] = ["alpha", "beta", "gamma"],
  view: UnitTileView = DEFAULT_UNIT_TILE_VIEW,
  /** Every objective a Suggest teams proposal covers, by default: "No team" may mark any. */
  suggested: (laneId: LegendaryEventLaneId) => ReadonlySet<number> = (laneId) =>
    new Set(lysanderEvent[laneId].unitsRestrictions.map((entry) => entry.index))
) {
  const onAddTeam = vi.fn()
  // The Legendary Events pages provide the account's unit tile view around the board.
  const { unmount } = render(
    <UnitTileSettingsContext.Provider
      value={{ view, relicOf: () => undefined }}
    >
      <EventBoard
        catalog={catalog}
        event={lysanderEvent}
        laneFigures={(laneId) => <p data-testid="lane-figures">{laneId}</p>}
        laneIds={laneIds}
        laneSuggestedObjectives={suggested}
        onAddTeam={onAddTeam}
        progressGrid={{ kind: "unavailable" }}
        teams={teams}
        unitPower={null}
      />
    </UnitTileSettingsContext.Provider>,
    { wrapper: i18nWrapper(i18n) }
  )
  return { onAddTeam, unmount }
}

const lane = (laneId: string) =>
  screen
    .getAllByTestId("event-board-lane")
    .find((column) => column.dataset.lane === laneId)!

describe("EventBoard", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("draws every chip with the account's unit tile view", () => {
    const shaded = () =>
      screen
        .getAllByTestId("event-board-unit")
        .filter((chip) => chip.dataset.shaded === "true").length
    const { unmount } = renderBoard(withUnits)
    expect(shaded()).toBeGreaterThan(0)
    expect(
      screen.getAllByTestId("event-board-unit-name").length
    ).toBeGreaterThan(0)
    unmount()

    renderBoard(withUnits, undefined, undefined, {
      ...DEFAULT_UNIT_TILE_VIEW,
      name: false,
      rankShading: false,
    })
    expect(shaded()).toBe(0)
    expect(screen.queryAllByTestId("event-board-unit-name")).toHaveLength(0)
    expect(screen.queryByRole("switch", { name: "Rank shading" })).toBeNull()
  }, 15_000)

  it("shows every given lane with its objectives and figures, the teams left to Selected teams", () => {
    renderBoard()
    expect(screen.getAllByTestId("event-board-lane")).toHaveLength(3)
    for (const laneId of ["alpha", "beta", "gamma"] as const) {
      const column = within(lane(laneId))
      expect(column.getAllByTestId("event-board-objective")).toHaveLength(
        lysanderEvent[laneId].unitsRestrictions.length
      )
      expect(column.getByTestId("lane-figures")).toHaveTextContent(laneId)
      expect(column.queryByTestId("legendary-event-teams")).toBeNull()
    }
    expect(
      within(lane("alpha")).getByTestId("legendary-event-lane-label")
    ).toHaveTextContent(/^Alpha$/)
    // Without the units to name the factions, the rule stays as text.
    expect(lane("alpha")).toHaveTextContent("No Xenos")
  })

  it("names a lane's allowed factions with the shared chip, its rule in the hint", () => {
    renderBoard(withUnits, undefined, ["alpha"])
    const allowed = within(lane("alpha")).getByTestId(
      "event-board-lane-allowed"
    )
    expect(allowed).toHaveAccessibleName(/^Allowed factions: .+\. No Xenos$/)
    expect(allowed).not.toHaveAccessibleName(/Necrons|Tyranids|Orks|Tau/)
  })

  it("names a lane's enemy factions in a second chip, most enemies first, once the battles load", () => {
    const { unmount } = renderBoard(withUnits, undefined, ["alpha"])
    expect(
      within(lane("alpha")).queryByTestId("event-board-lane-enemies")
    ).toBeNull()
    unmount()

    enemyFactions.value = {
      alpha: ["ThousandSons", "BlackLegion"],
      beta: [],
      gamma: [],
    }
    try {
      renderBoard(withUnits, undefined, ["alpha", "beta"])
      expect(
        within(lane("alpha")).getByTestId("event-board-lane-enemies")
      ).toHaveAccessibleName("Enemy factions: Thousand Sons, Black Legion")
      expect(
        within(lane("beta")).queryByTestId("event-board-lane-enemies")
      ).toBeNull()
    } finally {
      enemyFactions.value = undefined
    }
  })

  it("keeps the sticky heading row as wide as the columns so it scrolls sideways with them", () => {
    renderBoard(ready, undefined, ["alpha"])
    const table = within(lane("alpha")).getByTestId("event-board-table")
    const content = within(table).getByTestId("event-board-table-content")
    // The scroll box holds one content block at least as wide as the columns' minimum, and
    // the sticky heading row and the columns both sit inside it.
    expect(content.parentElement).toBe(table)
    // Sideways it always scrolls; up and down only from 768px (on a phone the page scrolls).
    expect(table).toHaveClass("overflow-x-auto", "md:overflow-y-auto")
    expect(content).toHaveClass("w-full")
    const columnCount = lysanderEvent.alpha.unitsRestrictions.length
    expect(content.style.minWidth).toContain(`${columnCount * 8}rem`)
    const heading = within(content).getByRole("group", { name: "Objectives" })
    expect(heading).toHaveClass("sticky")
    expect(content).toContainElement(
      within(content).getAllByTestId("event-board-column")[0]!
    )
  })

  it("renders only the shown lanes", () => {
    renderBoard(ready, undefined, ["beta"])
    expect(
      screen.getAllByTestId("event-board-lane").map((c) => c.dataset.lane)
    ).toEqual(["beta"])
  })

  it("marks the objectives no saved team covers", () => {
    renderBoard()
    const alpha = within(lane("alpha")).getAllByTestId("event-board-objective")
    const covered = alpha.filter((entry) => !entry.dataset.uncovered)
    expect(covered).toHaveLength(1)
    expect(
      within(lane("gamma"))
        .getAllByTestId("event-board-objective")
        .every((entry) => entry.dataset.uncovered === "true")
    ).toBe(true)
  })

  it("marks no objective that no Suggest teams proposal covers (feedback Dec 9)", () => {
    renderBoard(ready, undefined, undefined, undefined, () => new Set())
    expect(
      screen
        .getAllByTestId("event-board-objective")
        .some((entry) => entry.dataset.uncovered === "true")
    ).toBe(false)
  })

  it("shows objectives without coverage marks while teams load", () => {
    renderBoard({ kind: "loading" })
    expect(
      screen
        .getAllByTestId("event-board-objective")
        .some((entry) => entry.dataset.uncovered === "true")
    ).toBe(false)
  })

  it("lists each objective's units; a unit picks its column's objective", () => {
    const { onAddTeam } = renderBoard(withUnits)
    const alpha = within(lane("alpha"))
    const columns = alpha.getAllByTestId("event-board-column")
    expect(columns).toHaveLength(lysanderEvent.alpha.unitsRestrictions.length)
    expect(alpha.queryByTestId("event-board-create-team")).toBeNull()
    const [firstUnit] = within(columns[0]!).getAllByTestId(
      "event-board-unit-button"
    )
    fireEvent.click(firstUnit!)
    const firstIndex = Math.min(
      ...lysanderEvent.alpha.unitsRestrictions.map(
        (objective) => objective.index
      )
    )
    expect(onAddTeam).not.toHaveBeenCalled()
    const [heading] = alpha.getAllByTestId("event-board-objective")
    expect(heading).toHaveAttribute("aria-checked", "true")

    fireEvent.click(alpha.getByTestId("event-board-create-team"))
    expect(onAddTeam).toHaveBeenCalledExactlyOnceWith("alpha", [firstIndex])

    // A unit in the picked column clears the pick.
    const [pickedUnit] = within(
      alpha.getAllByTestId("event-board-column")[0]!
    ).getAllByTestId("event-board-unit-button")
    fireEvent.click(pickedUnit!)
    expect(alpha.queryByTestId("event-board-create-team")).toBeNull()
  })

  it("makes each unit table one Tab stop and moves between its units with the arrow keys", () => {
    renderBoard(withUnits)
    const alpha = within(lane("alpha"))
    const columns = alpha.getAllByTestId("event-board-column")
    const cells = columns.map((column) =>
      within(column).queryAllByTestId("event-board-unit-button")
    )
    const all = cells.flat()
    expect(all.filter((cell) => cell.tabIndex === 0)).toEqual([cells[0]![0]])
    expect(
      alpha.getByRole("group", {
        description: "Use the arrow keys to move between units.",
      })
    ).toContainElement(cells[0]![0]!)

    const first = cells[0]![0]!
    first.focus()
    fireEvent.keyDown(first, { key: "ArrowDown" })
    expect(cells[0]![1]).toHaveFocus()
    fireEvent.keyDown(cells[0]![1]!, { key: "ArrowRight" })
    const right = cells.findIndex(
      (column, index) => index > 0 && column.length > 0
    )
    expect(cells[right]![Math.min(1, cells[right]!.length - 1)]).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: "End" })
    expect(cells[right]!.at(-1)).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: "Home" })
    expect(cells[right]![0]).toHaveFocus()

    // The focused unit is the table's Tab stop from now on.
    expect(all.filter((cell) => cell.tabIndex === 0)).toEqual([
      cells[right]![0],
    ])
  })

  it("shows all or the best seven in every shown lane at once (feedback Dec 10)", () => {
    renderBoard(withUnits)
    fireEvent.click(
      within(lane("alpha")).getByRole("button", { name: "Show all" })
    )
    for (const laneId of ["alpha", "beta", "gamma"])
      expect(
        within(lane(laneId)).getByRole("button", { name: "Show best 7" })
      ).toHaveAttribute("aria-expanded", "true")
    fireEvent.click(
      within(lane("gamma")).getByRole("button", { name: "Show best 7" })
    )
    for (const laneId of ["alpha", "beta", "gamma"])
      expect(
        within(lane(laneId)).getByRole("button", { name: "Show all" })
      ).toHaveAttribute("aria-expanded", "false")
  })

  it("lists each column's best seven and shows the rest on request", () => {
    renderBoard(withUnits)
    const columns = () =>
      within(lane("alpha")).getAllByTestId("event-board-column")
    const shown = () =>
      columns().map((column) =>
        within(column)
          .queryAllByTestId("event-board-unit")
          .map((chip) => chip.dataset.unitId)
      )
    // Each column's full list, in order, as the column names its count ("12 units").
    const totals = columns().map((column) =>
      Number(column.getAttribute("aria-label")!.match(/\d+/)![0])
    )
    const collapsed = shown()
    expect(Math.max(...totals)).toBeGreaterThan(7)
    collapsed.forEach((units, index) =>
      expect(units).toHaveLength(Math.min(totals[index]!, 7))
    )

    const alpha = within(lane("alpha"))
    // The 8th row counts what each column leaves hidden.
    const hidden = alpha
      .getAllByTestId("event-board-hidden-count")
      .map((cell) => cell.textContent)
    expect(hidden).toEqual(
      totals.filter((total) => total > 7).map((total) => `+${total - 7}`)
    )
    fireEvent.click(alpha.getByRole("button", { name: "Show all" }))
    const expanded = shown()
    expanded.forEach((units, index) => {
      expect(units).toHaveLength(totals[index]!)
      // The best seven stay first, in the same order.
      expect(units.slice(0, collapsed[index]!.length)).toEqual(collapsed[index])
    })
    expect(alpha.queryByTestId("event-board-hidden-row")).toBeNull()

    fireEvent.click(alpha.getByRole("button", { name: "Show best 7" }))
    expect(shown()).toEqual(collapsed)
    fireEvent.click(alpha.getAllByTestId("event-board-hidden-count")[0]!)
    expect(
      alpha.getByRole("button", { name: "Show best 7" })
    ).toBeInTheDocument()
  })

  it("never collapses a lane to its headings: only Show all and the best seven (feedback Dec 10)", () => {
    renderBoard(withUnits)
    const alpha = within(lane("alpha"))
    expect(
      alpha.queryByRole("button", { name: "Collapse" })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /unit lists/ })
    ).not.toBeInTheDocument()
  })

  it("merges the selected objectives into one column and clears them", () => {
    renderBoard(withUnits)
    const alpha = within(lane("alpha"))
    const count = alpha.getAllByTestId("event-board-column").length
    const [first, second] = alpha.getAllByTestId("event-board-objective")
    fireEvent.click(first!)
    fireEvent.click(second!)
    expect(alpha.getAllByTestId("event-board-column")).toHaveLength(count - 1)
    expect(
      alpha
        .getAllByTestId("event-board-objective")
        .filter((entry) => entry.getAttribute("aria-checked") === "true")
    ).toHaveLength(2)
    fireEvent.click(alpha.getByRole("button", { name: "Clear selection" }))
    expect(alpha.getAllByTestId("event-board-column")).toHaveLength(count)
  }, 15_000) // Renders every lane's full unit table, which runs past 5s under a parallel run.

  it("lists units for a signed-out visitor, with ownership unknown", () => {
    renderBoard(
      { kind: "hidden" },
      { units: legendaryEventCharacters as never, roster: undefined }
    )
    const units = within(lane("alpha")).getAllByTestId("event-board-unit")
    expect(units.length).toBeGreaterThan(0)
    expect(units.every((unit) => unit.dataset.owned === undefined)).toBe(true)
  })
})
