import type { i18n as I18n } from "i18next"
import { beforeAll, describe, expect, it, vi } from "vitest"

import type { LegendaryEventProgress } from "@/entities/legendary-event"
import { lysanderEvent } from "@/test/fixtures/legendary-events"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import { buildProgressGridViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"
import { LaneSummary } from "./lane-summary"

let i18n: I18n

const complete = { objectivesCleared: [0, 1, 2, 3, 4, 5], highScore: 37 }
// Alpha: progress-grid.test.tsx's battles 1–7 (2,091) plus 6 more complete ones (37 + 37 + 32 +
// 375 = 481 each), so 7 of 13 battles are fully cleared and 4,977 points are earned.
const alphaEncounters = [
  { objectivesCleared: [0, 2, 3], highScore: 31 },
  { objectivesCleared: [0], highScore: 28 },
  { objectivesCleared: [0, 1], highScore: 33 },
  complete,
  { objectivesCleared: [0, 1, 2], highScore: 44 },
  { objectivesCleared: [0, 1, 2, 3], highScore: 48 },
  { objectivesCleared: [0, 1, 2, 3, 5], highScore: 45 },
  ...Array.from({ length: 6 }, () => complete),
].map((encounter) => ({ ...encounter, encounterPoints: encounter.highScore }))
const entry = {
  id: "astarLysander",
  alpha: { encounters: alphaEncounters },
  beta: { encounters: [] },
  gamma: null,
} as unknown as LegendaryEventProgress

function renderSummary(
  progress: LegendaryEventProgress | undefined | "error",
  onJumpToLane = vi.fn(),
  potentials?: LanePotentialsViewModel
) {
  render(
    <LaneSummary
      event={lysanderEvent}
      onJumpToLane={onJumpToLane}
      potentials={potentials}
      progressGrid={buildProgressGridViewModel(lysanderEvent, progress)}
    />,
    { wrapper: i18nWrapper(i18n) }
  )
  return onJumpToLane
}

const row = (lane: string) =>
  screen
    .getAllByTestId("lane-summary-row")
    .find((r) => r.dataset.lane === lane)!

describe("LaneSummary", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  it("shows each lane's name, earned points of its maximum, the percentage, a bar and the cleared battles", () => {
    renderSummary(entry)
    expect(screen.getAllByTestId("lane-summary-row")).toHaveLength(3)
    const alpha = row("alpha")
    expect(within(alpha).getByTestId("lane-summary-points")).toHaveTextContent(
      "4,977 / 9,000"
    )
    expect(within(alpha).getByTestId("lane-summary-percent")).toHaveTextContent(
      "55%"
    )
    expect(within(alpha).getByTestId("lane-summary-battles")).toHaveTextContent(
      "7 fully cleared"
    )
    const bar = within(alpha).getByTestId("lane-summary-bar")
    expect(bar.querySelector('[data-slot="progress-indicator"]')).toHaveStyle({
      transform: `translateX(-${100 - (4977 / 9000) * 100}%)`,
    })
    // No fully cleared battle yet: nothing to say.
    expect(within(row("beta")).queryByTestId("lane-summary-battles")).toBeNull()
    expect(
      within(row("gamma")).getByTestId("lane-summary-points")
    ).toHaveTextContent(/^0 \//)
    expect(
      within(row("gamma")).getByTestId("lane-summary-battles")
    ).toHaveTextContent("No progress in this lane")
  })

  it("shows one cleared count per lane objective", () => {
    renderSummary(entry)
    const alpha = within(row("alpha")).getAllByTestId("lane-summary-objective")
    expect(alpha).toHaveLength(5)
    expect(alpha.map((item) => item.textContent)).toEqual([
      "Eviscerate: 11 / 18 cleared11/18",
      "Suppressive Fire: 11 / 18 cleared11/18",
      "Flying: 10 / 18 cleared10/18",
      "≥Min 5 hits: 7 / 18 cleared7/18",
      "No Resilient: 8 / 18 cleared8/18",
    ])
    expect(
      within(alpha[0]!)
        .getByTestId("lane-summary-objective-bar")
        .querySelector('[data-slot="progress-indicator"]')
    ).toHaveStyle({ transform: `translateX(-${100 - (11 / 18) * 100}%)` })
    expect(
      within(row("gamma"))
        .getAllByTestId("lane-summary-objective")
        .map((item) => item.textContent)
    ).toEqual(
      expect.arrayContaining([expect.stringMatching(/: 0 \/ 18 cleared/)])
    )
    // The row's label names the action; its figures are read as the description.
    expect(row("alpha")).toHaveAccessibleName("Open the Alpha progress grid")
    expect(row("alpha")).toHaveAccessibleDescription(
      expect.stringContaining("Eviscerate: 11 / 18 cleared")
    )
  })

  it("shows 0 of the maximum for every lane without a synced entry", () => {
    renderSummary(undefined)
    for (const lane of ["alpha", "beta", "gamma"]) {
      expect(
        within(row(lane)).getByTestId("lane-summary-points")
      ).toHaveTextContent(/^0 \/ [\d,]+$/)
    }
  })

  it("shows synced data unavailable, still activatable, when the read failed", () => {
    const onJumpToLane = renderSummary("error")
    expect(
      within(row("alpha")).getByTestId("lane-summary-unavailable")
    ).toHaveTextContent("Synced data unavailable")
    expect(
      within(row("alpha")).queryByTestId("lane-summary-objectives")
    ).toBeNull()
    fireEvent.click(row("alpha"))
    expect(onJumpToLane).toHaveBeenCalledWith("alpha")
  })

  it("activating Beta asks the page to jump to the Beta grid", () => {
    const onJumpToLane = renderSummary(entry)
    fireEvent.click(row("beta"))
    expect(onJumpToLane).toHaveBeenCalledWith("beta")
    expect(row("beta")).toHaveAccessibleName("Open the Beta progress grid")
  })

  it("previews the roster potential when Roster potential is picked", () => {
    // Alpha's roster reaches 2,000 more points and the first objective in battles 1-14.
    const cells = Array.from({ length: 18 }, (_, battle) =>
      Array.from({ length: 6 }, (_, column) =>
        column === 1 && battle < 14 ? ("roster" as const) : ("out" as const)
      )
    )
    const potentials = {
      alpha: {
        kind: "ready",
        potential: {
          defeatAllDepth: 14,
          objectiveDepths: [14, 0, 0, 0, 0],
          pointsLeft: 2000,
          lanePointsLeft: 4023,
          fallsBehindBattle: 15,
          uncoveredObjectiveIndexes: [],
        },
        cells,
      },
      beta: { kind: "loading" },
      gamma: { kind: "loading" },
    } as LanePotentialsViewModel
    renderSummary(entry, vi.fn(), potentials)
    const alpha = row("alpha")
    expect(alpha).toHaveAttribute("data-mode", "now")
    expect(within(alpha).queryByTestId("lane-summary-gain")).toBeNull()

    fireEvent.click(screen.getByTestId("lane-summary-mode-potential"))

    expect(row("alpha")).toHaveAttribute("data-mode", "potential")
    expect(
      within(row("alpha")).getByTestId("lane-summary-points")
    ).toHaveTextContent("6,977 / 9,000")
    expect(
      within(row("alpha")).getByTestId("lane-summary-percent")
    ).toHaveTextContent("77%")
    expect(
      within(row("alpha")).getByTestId("lane-summary-gain")
    ).toHaveTextContent("(+2,000)")
    // The synced part stays solid, the reachable part lighter behind it.
    expect(
      within(row("alpha"))
        .getByTestId("lane-summary-bar-earned")
        .querySelector('[data-slot="progress-indicator"]')
    ).toHaveStyle({ transform: `translateX(-${100 - (4977 / 9000) * 100}%)` })
    expect(
      within(row("alpha"))
        .getByTestId("lane-summary-bar-potential")
        .querySelector('[data-slot="progress-indicator"]')
    ).toHaveStyle({ transform: `translateX(-${100 - (6977 / 9000) * 100}%)` })
    expect(
      within(row("alpha")).getAllByTestId("lane-summary-objective")[0]
    ).toHaveTextContent("Eviscerate: 14 / 18 cleared or within reach")
    expect(
      within(row("alpha")).getAllByTestId("lane-summary-objective")[0]
    ).toHaveTextContent("14/18(+3)")
    expect(
      within(row("alpha")).queryAllByTestId("lane-summary-objective-gain")
    ).toHaveLength(1)
    // A lane whose potential is not ready keeps its synced figures.
    expect(
      within(row("beta")).getByTestId("lane-summary-points")
    ).toHaveTextContent(/^0 \//)
  })

  it("offers Roster potential only once a potential is ready", () => {
    renderSummary(entry)
    expect(screen.getByTestId("lane-summary-mode-potential")).toHaveAttribute(
      "aria-disabled",
      "true"
    )
    fireEvent.click(screen.getByTestId("lane-summary-mode-potential"))
    expect(row("alpha")).toHaveAttribute("data-mode", "now")
  })
})
