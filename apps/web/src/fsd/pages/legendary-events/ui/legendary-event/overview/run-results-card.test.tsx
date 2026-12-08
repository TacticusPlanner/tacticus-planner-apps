import type { i18n as I18n } from "i18next"
import { MemoryRouter } from "react-router"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { fireEvent, render, screen, within } from "@/test/render"

import { RunResultsCard } from "./run-results-card"

let i18n: I18n
beforeAll(async () => {
  i18n = await createTestI18n("en")
})

const schedule = {
  eventStageStartDatesUtc: ["2026-08-30T00:00:00Z", "2026-12-13T00:00:00Z"],
}

describe("RunResultsCard (LE audit 4, A1)", () => {
  it("leads with the run's points against the plan, the unit's stars now and Plan run 3", () => {
    const onSeeDetails = vi.fn()
    render(
      <MemoryRouter>
        <RunResultsCard
          onSeeDetails={onSeeDetails}
          planHref="/legendary-events/astarLysander/plan/edit?from=overview"
          progression="Legendary:RedThreeStars"
          results={{
            run: 2,
            progressAt: "2026-12-19T22:00:00Z",
            points: 16_356,
            target: { points: 16_468, reached: false, gap: 112 },
            nextRun: 3,
          }}
          schedule={schedule}
        />
      </MemoryRouter>,
      { wrapper: i18nWrapper(i18n) }
    )

    expect(
      screen.getByRole("heading", { name: "Run 2 results" })
    ).toBeInTheDocument()
    expect(screen.getByTestId("run-results-points")).toHaveTextContent(
      "16,356 event points"
    )
    expect(screen.getByTestId("run-results-target")).toHaveTextContent(
      "Planned 16,468 points: 112 short"
    )
    // The stars as icons, named by their text (ui-style-guide rule 6).
    expect(screen.getByTestId("run-results-stars")).toHaveTextContent(/Now at/)
    expect(
      within(screen.getByTestId("run-results-stars")).getByRole("img", {
        name: /★/,
      })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Plan run 3" })).toHaveAttribute(
      "href",
      "/legendary-events/astarLysander/plan/edit?from=overview"
    )
    fireEvent.click(screen.getByRole("button", { name: "See each lane" }))
    expect(onSeeDetails).toHaveBeenCalledOnce()
  })
})
