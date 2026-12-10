import { useState } from "react"
import type { i18n as I18n } from "i18next"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"

import type {
  LegendaryEventAnnotation,
  LegendaryEventAnnotationStatus,
  LegendaryEventLaneId,
  LegendaryEventProgress,
} from "@/entities/legendary-event"
import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen, within } from "@/test/render"

import { buildProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import type { ReadValue } from "../../../model/legendary-event/legendary-event-page.view-model"
import { buildMarksByLane } from "../../../model/legendary-event/progress/progress-marks"
import type { ProgressMarksViewModel } from "../../../model/legendary-event/progress/progress-marks"
import { ProgressSection } from "./progress-section"

let i18n: I18n

// The game reports `encounterPoints` (the kill score) equal to `highScore`; earned points are the
// kill score plus the high score plus the cleared scores.
const encounter = (objectivesCleared: number[], highScore: number) => ({
  objectivesCleared,
  highScore,
  encounterPoints: highScore,
})

// Alpha: synced battles 1–7 (defeat-all 32; Eviscerate 75, Suppressive Fire 95, Flying 80, Min 5
// hits 85, No Resilient 40; battlesPoints 32, 28, 33, 37, 44, 48, 45); battle 1 partly cleared,
// battle 4 complete.
const alphaEncounters = [
  encounter([0, 2, 3], 31), // 31 + 31 + 32 + 95 + 80 = 269
  encounter([0], 28), // 28 + 28 + 32 = 88
  encounter([0, 1], 33), // 33 + 33 + 32 + 75 = 173
  encounter([0, 1, 2, 3, 4, 5], 37), // 37 + 37 + 32 + 375 = 481
  encounter([0, 1, 2], 44), // 44 + 44 + 202 = 290
  encounter([0, 1, 2, 3], 48), // 48 + 48 + 282 = 378
  encounter([0, 1, 2, 3, 5], 45), // 45 + 45 + 322 = 412
]
// Battles 1–10, summing to 3,410 points: battles 1–7 (2,091), then battles 8 and 9 complete at full
// scores (battlesPoints 48 and 44) and battle 10 partly cleared.
const syncedEncounters = [
  ...alphaEncounters,
  encounter([0, 1, 2, 3, 4, 5], 48), // 48 + 48 + 407 = 503
  encounter([0, 1, 2, 3, 4, 5], 44), // 44 + 44 + 407 = 495
  encounter([0, 2, 3, 5], 37), // 37 + 37 + 32 + 95 + 80 + 40 = 321
]
const entry = {
  id: "astarLysander",
  alpha: { encounters: syncedEncounters },
  beta: { encounters: [] },
  gamma: null,
} as unknown as LegendaryEventProgress
// Alpha battles 1 and 2 complete, then battle 3 open.
const leadingClearedEntry = {
  ...entry,
  alpha: {
    encounters: [
      encounter([0, 1, 2, 3, 4, 5], 32),
      encounter([0, 1, 2, 3, 4, 5], 28),
      encounter([0], 33),
    ],
  },
} as unknown as LegendaryEventProgress

function renderProgress(
  progress: ReadValue<LegendaryEventProgress | undefined>,
  layout: "grid" | "rows" = "grid",
  laneId: LegendaryEventLaneId = "alpha"
) {
  return render(
    <ProgressSection
      event={lysanderEvent}
      laneIds={[laneId]}
      layout={layout}
      progressGrid={buildProgressGridViewModel(lysanderEvent, progress)}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
}

const lane = (laneId: LegendaryEventLaneId) =>
  screen
    .getAllByTestId("progress-lane")
    .find((element) => element.dataset.lane === laneId)!
/** A lane's rows in battle order (cleared battles render below the open ones). */
const rowsIn = (laneId: LegendaryEventLaneId, scope?: HTMLElement) =>
  within(
    scope
      ? within(scope)
          .getAllByTestId("progress-lane")
          .find((element) => element.dataset.lane === laneId)!
      : lane(laneId)
  )
    .getAllByTestId("progress-row")
    .toSorted((a, b) => Number(a.dataset.battle) - Number(b.dataset.battle))
const clearedFlags = (row: HTMLElement) =>
  within(row)
    .getAllByTestId("progress-cell")
    .map((cell) => cell.dataset.cleared === "true")

describe("ProgressSection", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("puts the shown lanes side by side on desktop and stacks them on mobile", () => {
    const progressGrid = buildProgressGridViewModel(lysanderEvent, entry)
    const { rerender } = render(
      <ProgressSection
        event={lysanderEvent}
        laneIds={["alpha", "beta"]}
        layout="grid"
        progressGrid={progressGrid}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    expect(screen.getByTestId("progress-lanes")).toHaveClass("@3xl:grid-cols-2")

    rerender(
      <ProgressSection
        event={lysanderEvent}
        laneIds={["alpha", "beta"]}
        layout="rows"
        progressGrid={progressGrid}
      />
    )
    expect(screen.getByTestId("progress-lanes")).not.toHaveClass(
      "@3xl:grid-cols-2"
    )
  })

  it("puts three lanes side by side only when the section fits every table (LE audit 4, R6)", () => {
    const progressGrid = buildProgressGridViewModel(lysanderEvent, entry)
    render(
      <ProgressSection
        event={lysanderEvent}
        laneIds={["alpha", "beta", "gamma"]}
        layout="grid"
        progressGrid={progressGrid}
      />,
      { wrapper: i18nWrapper(i18n) }
    )
    const lanes = screen.getByTestId("progress-lanes")
    // A 1024px window leaves the section ~45rem: two up, never three ~14rem tables that clip Points.
    expect(lanes).toHaveClass("@3xl:grid-cols-2", "@min-[68rem]:grid-cols-3")
    expect(lanes).not.toHaveClass("lg:grid-cols-3")
    expect(lanes.parentElement).toHaveClass("@container")
  })

  it("heads the lane with points earned of the maximum, a bar and the stable heading id", () => {
    renderProgress(entry)
    expect(
      within(lane("alpha")).getByTestId("progress-lane-total")
    ).toHaveTextContent("3,410 / 9,000")
    const bar = within(lane("alpha")).getByTestId("progress-lane-bar")
    // 3,410 / 9,000 ≈ 37.9 %.
    expect(Number(bar.getAttribute("aria-valuenow"))).toBe(38)
    expect(document.getElementById("legendary-event-progress-alpha")).toBe(
      within(lane("alpha")).getByRole("heading", { level: 3 })
    )
  })

  it("heads the defeat-all column with its asset and the objectives with theirs", () => {
    renderProgress(entry)
    const columns = screen.getAllByTestId("progress-column")
    expect(columns).toHaveLength(6)
    expect(columns[0]!.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("defeat-all")
    )
    expect(columns[0]!.querySelector("svg")).toBeNull()
    expect(columns[4]!.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("ui_icon_stat_hit_01")
    )
    expect(
      within(columns[4]!).getByTestId("objective-icon-badge-min")
    ).toBeInTheDocument()
  })

  it("reads the high score as a word on mobile rows and lines the rows up on one grid", () => {
    renderProgress(entry, "rows")
    const [first] = rowsIn("alpha")
    const highScore = within(first!).getByTestId("progress-row-high-score")
    // One word, no "HS" abbreviation (audit E16).
    expect(highScore).toHaveTextContent(/^Best 31$/)
    // Every row is a subgrid of the one table grid, so the columns align row to row.
    expect(screen.getByTestId("progress-rows")).toHaveClass("grid")
    expect(first).toHaveClass("grid-cols-subgrid")
    expect(screen.getByTestId("progress-rows-header")).toHaveClass(
      "grid-cols-subgrid"
    )
  })

  it("maps a partly cleared battle: 269 / 471 and high score 31", () => {
    renderProgress(entry)
    const [first] = rowsIn("alpha")
    // defeat-all, Eviscerate, Suppressive Fire, Flying, Min 5 hits, No Resilient
    expect(clearedFlags(first!)).toEqual([
      true,
      false,
      true,
      true,
      false,
      false,
    ])
    expect(within(first!).getByTestId("progress-row-points")).toHaveTextContent(
      "269 / 471"
    )
    expect(
      within(first!).getByTestId("progress-row-high-score")
    ).toHaveTextContent("Best 31")
    expect(first!.dataset.complete).toBe("false")
  })

  it("marks the complete battle", () => {
    renderProgress(entry)
    const fourth = rowsIn("alpha")[3]!
    expect(clearedFlags(fourth).every(Boolean)).toBe(true)
    expect(fourth.dataset.complete).toBe("true")
    expect(within(fourth).getByTestId("progress-row-points")).toHaveTextContent(
      "481 / 481"
    )
  })

  it("lists every battle in battle order, tinting the cleared ones in place", () => {
    renderProgress(entry)
    const order = within(lane("alpha"))
      .getAllByTestId("progress-row")
      .map((row) => Number(row.dataset.battle))
    // Battles 4, 8 and 9 are complete; battle 1 isn't, so nothing is folded (LE audit 3, R6).
    expect(order).toEqual(Array.from({ length: 18 }, (_, index) => index + 1))
    expect(
      within(lane("alpha")).queryByRole("button", { name: /^Battles? 1/ })
    ).toBeNull()
    expect(rowsIn("alpha")[3]).toHaveClass("text-muted-foreground")
    expect(rowsIn("alpha")[0]).not.toHaveClass("text-muted-foreground")
  })

  it.each(["grid", "rows"] as const)(
    "folds the cleared battles from battle 1 behind one row (%s)",
    async (layout) => {
      renderProgress(leadingClearedEntry, layout)
      const toggle = within(lane("alpha")).getByRole("button", {
        name: /^Battles 1–2 cleared/,
      })
      expect(toggle).toHaveTextContent("Battles 1–2 cleared")
      expect(toggle).toHaveAttribute("aria-expanded", "false")
      const battlesShown = () =>
        within(lane("alpha"))
          .getAllByTestId("progress-row")
          .map((row) => Number(row.dataset.battle))
      expect(battlesShown()[0]).toBe(3)

      await userEvent.click(toggle)
      expect(toggle).toHaveAttribute("aria-expanded", "true")
      expect(battlesShown().slice(0, 3)).toEqual([1, 2, 3])
    }
  )

  it("leaves battles beyond the synced encounters uncleared at 0 points", () => {
    renderProgress(entry)
    const rows = rowsIn("alpha")
    expect(rows).toHaveLength(18)
    for (const row of rows.slice(10)) {
      expect(clearedFlags(row).some(Boolean)).toBe(false)
      expect(within(row).getByTestId("progress-row-points")).toHaveTextContent(
        /^0 \//
      )
      expect(within(row).queryByTestId("progress-row-high-score")).toBeNull()
    }
  })

  it("exposes cleared and not-cleared text on every cell", () => {
    renderProgress(entry)
    const [first] = rowsIn("alpha")
    expect(within(first!).getByText("Defeat all: cleared")).toBeInTheDocument()
    expect(
      within(first!).getByText("Suppressive Fire: cleared")
    ).toBeInTheDocument()
    expect(
      within(first!).getByText("Min 5 hits: not cleared")
    ).toBeInTheDocument()
  })

  it("shows a null lane as no progress with 0 of its maximum", () => {
    renderProgress(entry, "grid", "gamma")
    const gamma = lane("gamma")
    expect(within(gamma).getByTestId("progress-no-lane")).toHaveTextContent(
      "No progress in this lane."
    )
    expect(within(gamma).getByTestId("progress-lane-total")).toHaveTextContent(
      /^0 \//
    )
    expect(within(gamma).queryByTestId("progress-grid")).toBeNull()
  })

  it("shows the no-synced-progress body with the lane maximum when the event is absent", () => {
    renderProgress(undefined, "grid", "beta")
    expect(
      within(lane("beta")).getByTestId("progress-no-event")
    ).toHaveTextContent("No synced progress for this event yet.")
    expect(
      within(lane("beta")).getByTestId("progress-lane-total")
    ).toHaveTextContent(/^0 \/ [\d,]+$/)
  })

  it("explains how points work with the same closed disclosure as the lane overview", () => {
    renderProgress(entry)
    const disclosure = screen.getByTestId("legendary-event-how-points")
    expect(disclosure).not.toHaveAttribute("open")
    expect(disclosure).toHaveTextContent("How points work")
  })

  it("reports a failed read", () => {
    renderProgress("error")
    expect(screen.getByTestId("progress-unavailable")).toBeInTheDocument()
  })

  it("renders compact rows with a sticky icon header on mobile", () => {
    renderProgress(entry, "rows")
    expect(screen.queryByTestId("progress-grid")).toBeNull()
    const header = screen.getByTestId("progress-rows-header")
    expect(header).toHaveClass("sticky")
    expect(screen.getAllByTestId("progress-row")).toHaveLength(18)
    expect(
      within(rowsIn("alpha")[0]!).getByTestId("progress-row-points")
    ).toHaveTextContent("269 / 471")
  })
})

// Alpha for the marks scenarios: battle 4 complete, battle 7 with defeat-all cleared and Flying not,
// battle 9 with only Suppressive Fire cleared.
const markedEncounters = [
  ...alphaEncounters.slice(0, 6),
  encounter([0], 120), // battle 7
  encounter([], 0), // battle 8
  encounter([2], 50), // battle 9
]
const markedEntry = {
  ...entry,
  alpha: { encounters: markedEncounters },
} as unknown as LegendaryEventProgress

const annotation = (
  battleIndex: number,
  objectiveId: number,
  status: LegendaryEventAnnotationStatus
): LegendaryEventAnnotation => ({
  laneId: "alpha",
  battleIndex,
  objectiveId,
  status,
  updatedAt: "2026-10-10T00:00:00Z",
})

/** The page's wiring in miniature: annotations held in state, shown at once, every write spied. */
function MarkedProgress({
  progress,
  initial = [],
  layout = "grid",
  writes,
}: {
  progress: LegendaryEventProgress
  initial?: LegendaryEventAnnotation[]
  layout?: "grid" | "rows"
  writes: {
    cell: ProgressMarksViewModel["onMarkCell"]
    battle: ProgressMarksViewModel["onMarkBattle"]
  }
}) {
  const [annotations, setAnnotations] = useState(initial)
  const apply = (
    battleIndex: number,
    objectiveIds: number[],
    status: LegendaryEventAnnotationStatus | null
  ) =>
    setAnnotations((current) => [
      ...current.filter(
        (item) =>
          item.battleIndex !== battleIndex ||
          !objectiveIds.includes(item.objectiveId)
      ),
      ...(status === null
        ? []
        : objectiveIds.map((id) => annotation(battleIndex, id, status))),
    ])
  const marks: ProgressMarksViewModel = {
    editable: true,
    byLane: buildMarksByLane(annotations, progress),
    onMarkCell: (laneId, battleIndex, objectiveId, status) => {
      writes.cell(laneId, battleIndex, objectiveId, status)
      apply(battleIndex, [objectiveId], status)
    },
    onMarkBattle: (laneId, battle, status) => {
      writes.battle(laneId, battle, status)
      const ids = battle.cleared.flatMap((cleared, id) => (cleared ? [] : [id]))
      apply(battle.index, ids, status)
    },
  }
  return (
    <ProgressSection
      event={lysanderEvent}
      laneIds={["alpha"]}
      layout={layout}
      marks={marks}
      progressGrid={buildProgressGridViewModel(lysanderEvent, progress)}
    />
  )
}

function renderMarked(
  progress: LegendaryEventProgress,
  options: {
    initial?: LegendaryEventAnnotation[]
    layout?: "grid" | "rows"
  } = {}
) {
  const writes = {
    cell: vi.fn<ProgressMarksViewModel["onMarkCell"]>(),
    battle: vi.fn<ProgressMarksViewModel["onMarkBattle"]>(),
  }
  render(<MarkedProgress progress={progress} writes={writes} {...options} />, {
    wrapper: i18nWrapper(i18n),
  })
  return writes
}

const marksOf = (row: HTMLElement) =>
  within(row)
    .getAllByTestId("progress-cell")
    .map(
      (cell) =>
        cell.dataset.mark ??
        (cell.dataset.cleared === "true" ? "cleared" : "plain")
    )

describe("ProgressSection marks", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("marks one cell Stop here at once with one cell write", async () => {
    const user = userEvent.setup()
    const writes = renderMarked(markedEntry)
    const battle7 = rowsIn("alpha")[6]!

    await user.click(
      within(battle7).getByRole("button", { name: "Flying: not cleared" })
    )
    await user.click(screen.getByRole("menuitemradio", { name: "Stop here" }))

    expect(writes.cell).toHaveBeenCalledTimes(1)
    expect(writes.cell).toHaveBeenCalledWith("alpha", 6, 3, "stopHere")
    expect(
      within(rowsIn("alpha")[6]!).getByRole("button", {
        name: "Flying: not cleared, marked Stop here",
      })
    ).toHaveAttribute("data-mark", "stopHere")
  })

  it("marks a whole battle's not-cleared cells from its row action, leaving the cleared cell", async () => {
    const user = userEvent.setup()
    const writes = renderMarked(markedEntry)

    await user.click(screen.getByRole("button", { name: "Mark battle 9" }))
    await user.click(screen.getByRole("menuitem", { name: "Maybe clear" }))

    expect(writes.battle).toHaveBeenCalledTimes(1)
    expect(writes.battle).toHaveBeenCalledWith(
      "alpha",
      expect.objectContaining({
        index: 8,
        cleared: [false, false, true, false, false, false],
      }),
      "maybeClear"
    )
    expect(marksOf(rowsIn("alpha")[8]!)).toEqual([
      "maybeClear",
      "maybeClear",
      "cleared",
      "maybeClear",
      "maybeClear",
      "maybeClear",
    ])
  })

  it("renders a cell sync has cleared as cleared, with no mark, no control and no write", () => {
    const writes = renderMarked(entry, {
      initial: [annotation(6, 3, "stopHere")],
    })
    const battle7 = rowsIn("alpha")[6]!

    expect(within(battle7).getByText("Flying: cleared")).toBeInTheDocument()
    expect(within(battle7).queryByText(/marked Stop here/)).toBeNull()
    expect(marksOf(battle7)[3]).toBe("cleared")
    expect(writes.cell).not.toHaveBeenCalled()
    expect(writes.battle).not.toHaveBeenCalled()
  })

  it("gives a complete battle six cleared cells, no mark and no row action", () => {
    renderMarked(markedEntry, { initial: [annotation(3, 0, "maybeClear")] })
    const battle4 = rowsIn("alpha")[3]!

    expect(marksOf(battle4)).toEqual(new Array(6).fill("cleared"))
    expect(within(battle4).queryByTestId("progress-row-action")).toBeNull()
    expect(
      within(rowsIn("alpha")[6]!).getByTestId("progress-row-action")
    ).toBeInTheDocument()
  })

  it("leaves the lane total and the row points unchanged by marks", () => {
    const figures = () => [
      within(lane("alpha")).getByTestId("progress-lane-total").textContent,
      within(rowsIn("alpha")[8]!).getByTestId("progress-row-points")
        .textContent,
    ]
    const { unmount } = renderProgress(markedEntry)
    const unmarked = figures()
    unmount()

    renderMarked(markedEntry, {
      initial: [0, 1, 3, 4, 5].map((id) => annotation(8, id, "maybeClear")),
    })
    expect(figures()).toEqual(unmarked)
  })

  it("explains the two marks in a legend, only while marks are editable", async () => {
    renderMarked(markedEntry)
    // One info button holds the marks key and the estimates note (LE audit 3, R3).
    await userEvent.click(
      screen.getByRole("button", { name: "About marks and estimates" })
    )
    const legend = await screen.findByRole("dialog")
    expect(legend).toHaveTextContent("All estimates compare raw power only.")
    expect(legend).toHaveTextContent("Maybe clear: worth a try")
    expect(legend).toHaveTextContent("Stop here: not worth your tokens.")
  })

  it("has no legend, cell controls or row actions without marks", () => {
    renderProgress(markedEntry)
    expect(screen.queryByTestId("progress-marks-legend")).toBeNull()
    expect(screen.queryByTestId("progress-row-action")).toBeNull()
    expect(
      within(rowsIn("alpha")[6]!).queryByRole("button", {
        name: "Flying: not cleared",
      })
    ).toBeNull()
  })

  it("shows saved marks read-only on mobile; Edit marks opens them full screen", async () => {
    const user = userEvent.setup()
    renderMarked(markedEntry, {
      layout: "rows",
      initial: [annotation(6, 3, "stopHere")],
    })
    const flying = (scope?: HTMLElement) =>
      within(rowsIn("alpha", scope)[6]!)
        .getAllByTestId("progress-cell")
        .find((cell) => cell.dataset.mark === "stopHere")!

    expect(flying()).toHaveTextContent("Flying: not cleared, marked Stop here")
    expect(flying().tagName).toBe("SPAN")

    await user.click(screen.getByRole("button", { name: "Edit marks" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit marks" })
    expect(flying(dialog).tagName).toBe("BUTTON")
    await user.click(within(dialog).getByRole("button", { name: "Done" }))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("cycles a cell's mark with a tap in the phone sheet, and a battle's from its number (feedback Dec 10)", async () => {
    const user = userEvent.setup()
    const writes = renderMarked(markedEntry, { layout: "rows" })
    // Marks stay off on mobile until Edit marks is on, so scrolling past the rows edits nothing.
    expect(screen.queryByTestId("progress-row-action")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Edit marks" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit marks" })
    const row = (index: number) => rowsIn("alpha", dialog)[index]!
    const flying = () =>
      within(row(6)).getByRole("button", { name: /^Flying, battle 7/ })

    // One cell size for every cell, cleared or not.
    expect(flying()).toHaveClass("size-9")
    expect(
      within(row(6))
        .getAllByTestId("progress-cell")
        .find((cell) => cell.dataset.cleared === "true")
    ).toHaveClass("size-9")
    expect(within(row(3)).queryByTestId("progress-row-action")).toBeNull()

    await user.click(flying())
    expect(writes.cell).toHaveBeenLastCalledWith("alpha", 6, 3, "maybeClear")
    expect(flying()).toHaveAttribute("data-mark", "maybeClear")
    await user.click(flying())
    expect(writes.cell).toHaveBeenLastCalledWith("alpha", 6, 3, "stopHere")
    await user.click(flying())
    expect(writes.cell).toHaveBeenLastCalledWith("alpha", 6, 3, null)
    expect(flying()).not.toHaveAttribute("data-mark")
    // No menu ever opens.
    expect(screen.queryByRole("menu")).toBeNull()

    await user.click(
      within(row(8)).getByRole("button", {
        name: "Battle 9: switch the mark of every objective not cleared",
      })
    )
    expect(writes.battle).toHaveBeenLastCalledWith(
      "alpha",
      expect.objectContaining({ index: 8 }),
      "maybeClear"
    )
    expect(
      within(dialog).getByTestId("progress-marks-sheet-counts")
    ).toHaveTextContent(/maybe · 0 battles stopped/)
  })
})
