import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import {
  HowPointsDisclosure,
  LaneBattlesLink,
  LaneOverviewFigures,
} from "./lane-overview"
import { RosterPotentialMap } from "./roster-potential-map"
import type {
  LanePotentialViewModel,
  LanePotentialsViewModel,
} from "../../model/legendary-event/lane-potential.view-model"

type Cell = "cleared" | "teams" | "roster" | "out"

// Alpha: battle 1 defeat-all cleared, battles 1–4 reached by teams on defeat-all and Eviscerate,
// battles 5–6 by the roster only, nothing after; Flying and No Resilient covered by no unit.
const alphaCells: Cell[][] = Array.from({ length: 18 }, (_, battle) => {
  if (battle === 0) return ["cleared", "teams", "out", "out", "out", "out"]
  if (battle < 4) return ["teams", "teams", "roster", "out", "out", "out"]
  if (battle < 6) return ["roster", "roster", "out", "out", "out", "out"]
  return ["out", "out", "out", "out", "out", "out"]
})
const READY_ALPHA: LanePotentialViewModel = {
  kind: "ready",
  cells: alphaCells,
  potential: {
    defeatAllDepth: 6,
    objectiveDepths: [6, 4, 0, 0, 0],
    pointsLeft: 1386,
    lanePointsLeft: 8745,
    fallsBehindBattle: 7,
    uncoveredObjectiveIndexes: [2, 4],
  },
}
const LOADING: LanePotentialViewModel = { kind: "loading" }

async function renderFigures(
  laneId: "alpha" | "beta" | "gamma" = "alpha",
  {
    potentials = { alpha: READY_ALPHA, beta: LOADING, gamma: LOADING },
    isMobile = false,
  }: { potentials?: LanePotentialsViewModel; isMobile?: boolean } = {}
) {
  const i18n = await createTestI18n("en")
  return render(
    <>
      <LaneOverviewFigures
        isMobile={isMobile}
        lane={lysanderEvent[laneId]}
        laneId={laneId}
        potential={potentials[laneId]}
      />
      <HowPointsDisclosure />
    </>,
    { wrapper: i18nWrapper(i18n) }
  )
}

// The plan wizard's map: the summary, the map and the legend in place.
async function renderMap({
  view = READY_ALPHA,
  isMobile = false,
}: { view?: LanePotentialViewModel; isMobile?: boolean } = {}) {
  const i18n = await createTestI18n("en")
  return render(
    <RosterPotentialMap
      isMobile={isMobile}
      lane={lysanderEvent.alpha}
      view={view}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

describe("LaneOverviewFigures", () => {
  it("renders Lysander's Alpha lane figures with the roster potential as one link", async () => {
    await renderFigures()
    const alpha = within(screen.getByTestId("legendary-event-lane-figures"))

    // The kill points moved into the battle info (feedback Dec 9).
    expect(alpha.queryByTestId("legendary-event-lane-kill-points")).toBeNull()
    // No map on the board (feedback Dec 9): the line opens it.
    expect(alpha.queryByTestId("roster-potential-map")).toBeNull()
    expect(alpha.getByTestId("roster-potential-open")).toHaveTextContent(
      "Roster potential: up to battle 6"
    )
  })

  it("puts the lane's battle count on its name row as a link to the battles", async () => {
    const i18n = await createTestI18n("en")
    const onViewBattles = vi.fn()
    render(
      <LaneBattlesLink
        lane={lysanderEvent.alpha}
        laneId="alpha"
        onViewBattles={onViewBattles}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    const link = screen.getByRole("button", {
      name: "Alpha: open the battle info for its 18 battles",
    })
    expect(link).toHaveTextContent("18 battles")
    await userEvent.setup().click(link)
    expect(onViewBattles).toHaveBeenCalledOnce()
  })

  it("opens the details, the map and the legend from the line", async () => {
    const user = userEvent.setup()
    await renderFigures()
    await user.click(screen.getByTestId("roster-potential-open"))
    const details = await screen.findByTestId("roster-potential-details")

    // The points left and the legend lead the details (feedback Dec 9).
    expect(
      within(details).getByTestId("roster-potential-points")
    ).toHaveTextContent("1,386 of 8,745 points left")
    expect(
      within(details).getByTestId("roster-potential-details-lines")
    ).toHaveTextContent(
      "Falls behind at battle 7 · no unit for Flying, No Resilient"
    )
    expect(
      within(details).getAllByTestId("roster-potential-column")
    ).toHaveLength(18)
    expect(
      within(within(details).getByTestId("roster-potential-legend"))
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Cleared", "Teams reach", "Roster can reach", "Out of reach"])
  })

  it("lists every battle in the details on mobile", async () => {
    const user = userEvent.setup()
    await renderFigures("alpha", { isMobile: true })
    await user.click(screen.getByTestId("roster-potential-open"))
    const details = await screen.findByTestId("roster-potential-details")
    const rows = within(details).getAllByRole("row")
    // A header row, then one row per battle: its number, points and six state cells.
    expect(within(rows[1]!).getAllByRole("cell")).toHaveLength(8)
    expect(
      within(details).getByTestId("roster-potential-legend")
    ).toBeInTheDocument()
  })

  it("asks for clear estimates when the potential is unavailable", async () => {
    await renderFigures("alpha", {
      potentials: {
        alpha: { kind: "unavailable", cells: alphaCells },
        beta: LOADING,
        gamma: LOADING,
      },
    })

    expect(screen.getByTestId("roster-potential-summary")).toHaveTextContent(
      "Roster potential needs clear estimates"
    )
    expect(screen.queryByTestId("roster-potential-open")).toBeNull()
  })

  it("shows a skeleton while the potential loads", async () => {
    await renderFigures("beta")

    expect(screen.getByTestId("roster-potential-loading")).toBeInTheDocument()
  })

  it("keeps the how-points disclosure collapsed until opened", async () => {
    await renderFigures()
    const disclosure = screen.getByTestId("legendary-event-how-points")

    expect(disclosure).not.toHaveAttribute("open")
    fireEvent.click(within(disclosure).getByText("How points work"))
    expect(disclosure).toHaveAttribute("open")
  })
})

describe("RosterPotentialMap", () => {
  it("labels every battle column", async () => {
    await renderMap()
    const columns = screen.getAllByTestId("roster-potential-column")
    expect(columns).toHaveLength(18)
    expect(columns[0]).toHaveAccessibleName(
      "Battle 1 · 32 points · Defeat all: Cleared · Eviscerate: Teams reach · Suppressive Fire: Out of reach · Flying: Out of reach · Min 5 hits: Out of reach · No Resilient: Out of reach"
    )
    expect(columns[17]).toHaveAccessibleName(
      expect.stringContaining("Battle 18 · 57 points")
    )
  })

  it("summarises how far the roster gets and where it falls behind", async () => {
    await renderMap()
    const summary = screen.getByTestId("roster-potential-summary")

    expect(summary).toHaveTextContent(
      "Roster reaches battle 6 · 1,386 of 8,745 points left"
    )
    expect(summary).toHaveTextContent(
      "Falls behind at battle 7 · no unit for Flying, No Resilient"
    )
  })

  it("draws each cell's state and names every state in the legend", async () => {
    await renderMap()
    const states = screen
      .getAllByTestId("roster-potential-column")
      .map((column) =>
        within(column)
          .getAllByTestId("roster-potential-cell")
          .map((cell) => cell.dataset.state)
      )

    expect(states[0]).toEqual(alphaCells[0])
    expect(states[5]).toEqual(alphaCells[5])
    expect(
      within(screen.getByTestId("roster-potential-legend"))
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Cleared", "Teams reach", "Roster can reach", "Out of reach"])
  })

  it("numbers every third battle on mobile", async () => {
    await renderMap({ isMobile: true })
    const numbers = within(screen.getByTestId("roster-potential-map"))
      .getAllByRole("listitem", { hidden: true })
      .map(
        (column) =>
          column.querySelector<HTMLElement>("[data-labelled]")?.dataset.labelled
      )

    expect(numbers.slice(0, 4)).toEqual(["true", "false", "false", "true"])
  })

  it("names each objective row and keeps Teams reach apart from Cleared (LE audit 4, W6)", async () => {
    await renderMap()
    expect(
      screen
        .getByTestId("roster-potential-rows")
        .querySelectorAll("[data-label]")[1]
    ).toHaveAttribute("data-label", "Eviscerate")
    const swatch = (state: string) =>
      screen
        .getAllByTestId("roster-potential-cell")
        .find((cell) => cell.dataset.state === state)?.className ?? ""
    expect(swatch("teams")).not.toContain("event-legendary")
    expect(swatch("cleared")).toContain("event-legendary")
  })

  it("makes the whole map one tap target on mobile, listing every battle in a sheet (audit X5)", async () => {
    const user = userEvent.setup()
    await renderMap({ isMobile: true })
    expect(screen.queryByTestId("roster-potential-column")).toBeNull()
    await user.click(
      screen.getByRole("button", {
        name: "Roster potential: show every battle",
      })
    )
    const sheet = await screen.findByTestId("roster-potential-battles-sheet")
    const rows = within(sheet).getAllByRole("row")
    // A header row, then one row per battle: its number, points and six state cells.
    expect(within(rows[1]!).getAllByRole("cell")).toHaveLength(8)
    expect(within(rows[1]!).getAllByRole("cell")[0]).toHaveTextContent("1")
  })
})
