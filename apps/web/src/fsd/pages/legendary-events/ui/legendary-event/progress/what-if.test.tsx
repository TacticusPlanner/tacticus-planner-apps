import type { i18n as I18n } from "i18next"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"

import type { LegendaryEventProgress } from "@/entities/legendary-event"
import { whatIfCellKey } from "@/features/legendary-event-tokens"
import { required } from "@/shared/lib"
import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen, within } from "@/test/render"

import { buildProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import type {
  WhatIfSummary,
  WhatIfViewModel,
} from "../../../model/legendary-event/what-if.view-model"
import { ProgressSection } from "./progress-section"

let i18n: I18n

beforeAll(async () => {
  i18n = await createTestI18n("en")
})

const entry = {
  id: "astarLysander",
  alpha: {
    encounters: [
      { objectivesCleared: [0, 2], highScore: 31, encounterPoints: 31 },
    ],
  },
  beta: { encounters: [] },
  gamma: null,
} as unknown as LegendaryEventProgress

const summary: WhatIfSummary = {
  battles: 2,
  tokens: 3,
  endRun: { run: 1, unknown: false },
  rows: [
    {
      key: "points",
      now: { from: 12_413, to: 12_600 },
      end: { from: 12_508, to: 12_700 },
    },
    {
      key: "currency",
      now: { from: 160, to: 160 },
      end: { from: 110, to: 140 },
    },
    { key: "chests", now: { from: 15, to: 15 }, end: { from: 16, to: 16 } },
    { key: "shards", now: { from: 375, to: 375 }, end: { from: 400, to: 400 } },
  ],
  milestone: undefined,
  goal: {
    kind: "later",
    step: "fourStars",
    stepShards: 120,
    shardsShort: 20,
    tokensShort: { tokens: 2, coveredBy: "none" },
    at: null,
  },
}

function renderWhatIf(
  whatIf: Partial<WhatIfViewModel> = {},
  {
    layout = "grid",
    laneIds = ["alpha"],
  }: {
    layout?: "grid" | "rows"
    laneIds?: ("alpha" | "beta")[]
  } = {}
) {
  const model: WhatIfViewModel = {
    cells: new Set(),
    onToggle: vi.fn(),
    onReset: vi.fn(),
    summary: null,
    ...whatIf,
  }
  render(
    <ProgressSection
      event={lysanderEvent}
      laneIds={laneIds}
      layout={layout}
      progressGrid={buildProgressGridViewModel(lysanderEvent, entry)}
      whatIf={model}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
  return model
}

const rowOf = (battle: number) =>
  required(
    screen
      .getAllByTestId("progress-row")
      .find((row) => row.dataset.battle === String(battle)),
    `battle ${battle}'s row`
  )

describe("ProgressSection what-if (REQ-252)", () => {
  it("turns not-cleared cells into ticks and shows the hint until one is ticked", async () => {
    const user = userEvent.setup()
    const model = renderWhatIf()

    expect(screen.queryByTestId("what-if-panel")).toBeNull()
    await user.click(screen.getByTestId("progress-what-if-toggle"))

    expect(screen.getByTestId("what-if-hint")).toHaveTextContent(
      "Tick the battles and objectives you expect to clear"
    )
    const battle1 = rowOf(1)
    // Battle 1's first not-cleared cell is Eviscerate (objective id 1).
    const [eviscerate] = within(battle1).getAllByRole("checkbox", {
      name: /What if: clear .* in battle 1/,
    })
    await user.click(required(eviscerate, "Eviscerate cell"))

    // Battle 1 is won in sync, so its objective ticks alone.
    expect(model.onToggle).toHaveBeenCalledWith("alpha", 0, 1, true)
  })

  it("shows ticked cells checked and the changes with them, and resets when turned off", async () => {
    const user = userEvent.setup()
    const model = renderWhatIf({
      cells: new Set([whatIfCellKey("alpha", 1, 0)]),
      summary,
    })
    await user.click(screen.getByTestId("progress-what-if-toggle"))

    const battle2 = rowOf(2)
    expect(
      within(battle2)
        .getAllByRole("checkbox", { checked: true })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([expect.stringContaining("in battle 2")])

    const panel = screen.getByTestId("what-if-panel")
    expect(panel).toHaveTextContent("What if: 2 battles (3 tokens)")
    expect(screen.getByTestId("what-if-row-points")).toHaveTextContent(
      // The phone-only short value repeats the new value (CSS hides one of the two).
      "Points12,413 → 12,60012,600+18712,508 → 12,70012,700+192"
    )
    expect(screen.getByTestId("what-if-row-chests")).toHaveTextContent(
      "Chests1516"
    )
    expect(screen.getByTestId("what-if-goal")).toHaveTextContent(
      "Next: 4 (costs 120 ) · 2 tokens short this run"
    )
    expect(
      within(screen.getByTestId("what-if-goal")).getByTestId(
        "run-status-step-icon"
      )
    ).toHaveAttribute("data-progression", "Legendary:RedFourStars")

    await user.click(screen.getByTestId("what-if-reset"))
    expect(model.onReset).toHaveBeenCalledTimes(1)
    await user.click(screen.getByTestId("progress-what-if-toggle"))
    expect(model.onReset).toHaveBeenCalledTimes(2)
    expect(screen.queryByTestId("what-if-panel")).toBeNull()
  })
})

describe("ProgressSection what-if on a phone (feedback Dec 10)", () => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole("button", { name: "What if" }))
    return screen.findByRole("dialog", { name: "What if" })
  }

  it("shows one lane at a time with a lane switch, explained once in the header", async () => {
    const user = userEvent.setup()
    renderWhatIf({}, { layout: "rows", laneIds: ["alpha", "beta"] })
    const dialog = await open(user)
    expect(dialog).toHaveTextContent(
      "Tap a battle number to tick the whole battle. Nothing is saved."
    )
    const lanes = () =>
      within(dialog)
        .getAllByTestId("progress-lane")
        .map((lane) => lane.dataset.lane)
    expect(lanes()).toEqual(["alpha"])
    await user.click(within(dialog).getByRole("radio", { name: "Beta" }))
    expect(lanes()).toEqual(["beta"])
    // No card in the sheet, and no hint repeated under the rows.
    expect(within(dialog).queryByTestId("what-if-hint")).toBeNull()
    expect(
      within(dialog).getByTestId("what-if-sheet-battles")
    ).toHaveTextContent("No battle ticked yet")
  })

  it("switches between all three lanes when the page shows one, opening on the page's lane", async () => {
    const user = userEvent.setup()
    renderWhatIf({}, { layout: "rows", laneIds: ["beta"] })
    const dialog = await open(user)
    const switcher = within(dialog).getByTestId("progress-sheet-lanes")
    expect(
      within(switcher)
        .getAllByRole("radio")
        .map((item) => item.textContent)
    ).toEqual(["Alpha", "Beta", "Gamma"])
    expect(within(switcher).getByRole("radio", { name: "Beta" })).toBeChecked()
    await user.click(within(switcher).getByRole("radio", { name: "Alpha" }))
    expect(
      within(dialog)
        .getAllByTestId("progress-lane")
        .map((lane) => lane.dataset.lane)
    ).toEqual(["alpha"])
  })

  it("ticks a whole battle from its number, defeat-all first", async () => {
    const user = userEvent.setup()
    const model = renderWhatIf({}, { layout: "rows" })
    const dialog = await open(user)
    const battle2 = within(dialog)
      .getAllByTestId("progress-row")
      .find((row) => row.dataset.battle === "2")!
    expect(
      within(battle2)
        .getAllByTestId("progress-cell")
        .every((cell) => cell.classList.contains("size-9"))
    ).toBe(true)
    await user.click(
      within(battle2).getByRole("button", {
        name: "What if: clear every objective of battle 2",
      })
    )
    expect(vi.mocked(model.onToggle).mock.calls.map((call) => call[2])).toEqual(
      [0, 1, 2, 3, 4, 5]
    )
    expect(model.onToggle).toHaveBeenCalledWith("alpha", 1, 0, false)
  })

  it("pins the result above Reset and Done, with Details expanding the table", async () => {
    const user = userEvent.setup()
    const model = renderWhatIf(
      { cells: new Set([whatIfCellKey("alpha", 1, 0)]), summary },
      { layout: "rows" }
    )
    const dialog = await open(user)
    const body = dialog.querySelector('[data-slot="responsive-dialog-body"]')!
    const panel = within(dialog).getByTestId("what-if-panel")
    expect(body).not.toContainElement(panel)
    expect(panel).toHaveTextContent("2 battles · 3 tokens")
    expect(within(panel).getByTestId("what-if-sheet-points")).toHaveTextContent(
      "Points 12,413 → 12,600+187"
    )
    const details = within(panel).getByTestId("what-if-sheet-details")
    expect(details).toHaveAttribute("aria-expanded", "false")
    expect(within(panel).getByTestId("what-if-table")).not.toBeVisible()
    await user.click(details)
    expect(within(panel).getByTestId("what-if-table")).toBeVisible()
    expect(within(panel).getByTestId("what-if-milestone")).toBeVisible()

    await user.click(within(dialog).getByTestId("what-if-reset"))
    expect(model.onReset).toHaveBeenCalledTimes(1)
    await user.click(within(dialog).getByTestId("progress-sheet-done"))
    // Done leaves What if: nothing of it is kept.
    expect(model.onReset).toHaveBeenCalledTimes(2)
  })
})
