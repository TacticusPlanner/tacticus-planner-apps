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
    shardsShort: 20,
    tokensShort: { tokens: 2, coveredBy: "none" },
    at: null,
  },
}

function renderWhatIf(whatIf: Partial<WhatIfViewModel> = {}) {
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
      laneIds={["alpha"]}
      layout="grid"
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
    expect(panel).toHaveTextContent("What if: 2 battles (2 tokens)")
    expect(screen.getByTestId("what-if-row-points")).toHaveTextContent(
      // The phone-only short value repeats the new value (CSS hides one of the two).
      "Points12,413 → 12,60012,600+18712,508 → 12,70012,700+192"
    )
    expect(screen.getByTestId("what-if-row-chests")).toHaveTextContent(
      "Chests1516"
    )
    expect(screen.getByTestId("what-if-goal")).toHaveTextContent(
      "Next: 4 · 2 tokens short this run"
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
