import type { i18n as I18n } from "i18next"
import { MemoryRouter } from "react-router"
import { beforeAll, describe, expect, it } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen, within } from "@/test/render"

import { CurrentRunStatus } from "./current-run-status"
import { currentRunView, syncedRunStatus } from "./current-run-status.fixtures"

let i18n: I18n

beforeAll(async () => {
  i18n = await createTestI18n("en")
})

const renderStatus = (view = currentRunView()) =>
  render(
    <CurrentRunStatus nowMs={0} runStatus={syncedRunStatus} view={view} />,
    { wrapper: i18nWrapper(i18n) }
  )

describe("CurrentRunStatus", () => {
  it("shows each fact once: tokens, a Now / End of run table, the milestone and the step", () => {
    renderStatus()

    expect(screen.getByTestId("run-status-run")).toHaveTextContent(
      "Event 1 of 3"
    )
    expect(screen.getByTestId("run-status-tokens")).toHaveTextContent(
      "0/12 tokens, next token ready"
    )
    expect(screen.getByTestId("run-status-run-tokens")).toHaveTextContent(
      "1 left this run"
    )
    const table = screen.getByTestId("run-status-table")
    expect(within(table).getByText("End of run 1")).toBeInTheDocument()
    expect(screen.getByTestId("run-status-row-points")).toHaveTextContent(
      "Points12,41312,508+95"
    )
    expect(screen.getByTestId("run-status-row-currency")).toHaveTextContent(
      "Currency160110 left· 300 earned"
    )
    expect(screen.getByTestId("run-status-milestone")).toHaveTextContent(
      "Milestone 27 · 87 points to go · +300 currency"
    )
    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Unlock at token 1 this run · then 4 stars, 120 shards short"
    )
    expect(screen.queryByTestId("reward-outlook-next")).toBeNull()
  })

  it("lists the run's ad tokens and flags today's unwatched ad", () => {
    renderStatus(
      currentRunView({
        run: {
          supply: {
            run: 1,
            state: "now",
            unknownRun: false,
            free: 28,
            ad: 4,
            adTodayPending: true,
            bonusDelivery: 0,
            total: 32,
            unplanned: { ad: 0, bonusDelivery: 0 },
          },
          tokensUsed: 6,
          tokensLeftOver: 26,
        },
      })
    )

    expect(screen.getByTestId("run-status-run-tokens")).toHaveTextContent(
      "32 left this run · 4 from ads · 26 with nothing to play"
    )
    expect(screen.getByTestId("run-status-ad-today")).toHaveTextContent(
      "Includes today's ad token, not watched yet"
    )
  })

  it("names the shortfall and the later token when the run falls short", () => {
    renderStatus(
      currentRunView({
        run: {
          endingShards: 375,
          stepsReached: [],
          next: { step: "unlock", threshold: 400 },
          shardsMissing: 25,
        },
        stepAt: 3,
        stepRun: 2,
      })
    )

    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Next: Unlock · 25 shards short at the end of the run · reached at token 4 (run 2)"
    )
  })

  it("says how many tokens the run is short of the next step and what covers them", () => {
    renderStatus(
      currentRunView({
        run: {
          endingShards: 375,
          stepsReached: [],
          next: { step: "unlock", threshold: 400 },
          shardsMissing: 25,
        },
        stepAt: 3,
        stepRun: 2,
        tokenShortfall: {
          run: 1,
          step: "unlock",
          tokens: 3,
          coveredBy: "bonusDelivery",
          unplanned: { ad: 0, bonusDelivery: 6 },
        },
      })
    )

    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Next: Unlock · 3 tokens short this run · bonus delivery covers it"
    )
    expect(screen.getByTestId("run-status-goal-shards")).toHaveTextContent(
      "25 shards short at the end of the run · reached at token 4 (run 2)"
    )
  })

  it("names the next step's token shortfall after a step reached this run", () => {
    renderStatus(
      currentRunView({
        tokenShortfall: {
          run: 1,
          step: "fourStars",
          tokens: 1,
          coveredBy: "ads",
          unplanned: { ad: 4, bonusDelivery: 0 },
        },
      })
    )

    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Unlock at token 1 this run · then 4 stars, 1 token short this run (120 shards) · watching the daily ads covers it"
    )
  })

  it("flags a step reached this run that counts on ad and bonus delivery tokens", () => {
    renderStatus(
      currentRunView({
        run: {
          supply: {
            run: 1,
            state: "now",
            unknownRun: false,
            free: 2,
            ad: 2,
            adTodayPending: false,
            bonusDelivery: 6,
            total: 10,
            unplanned: { ad: 0, bonusDelivery: 0 },
          },
        },
        stepAt: 5,
      })
    )

    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Unlock at token 6 this run · counts on 2 ad tokens and bonus delivery · then 4 stars, 120 shards short"
    )
  })

  it("counts the chests and shards past Two blue stars once every step is reached", () => {
    renderStatus(
      currentRunView({
        run: {
          next: { step: "fullyAscended" },
          shardsMissing: 0,
          pastLastStep: { chests: 1, shards: 25 },
        },
        stepAt: null,
      })
    )

    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Every reward step reached · 1 chest past Two blue stars (+25 shards)"
    )
  })

  it("shows only the Now column while the plan loads", () => {
    renderStatus({ kind: "loading" })

    expect(screen.getByTestId("run-status-row-points")).toHaveTextContent(
      "Points12,413"
    )
    expect(screen.queryByText(/End of run/)).toBeNull()
    expect(screen.queryByTestId("run-status-goal")).toBeNull()
  })
})

describe("CurrentRunStatus goals-done points", () => {
  const goalsNote = { count: 1, projectName: "Lysander", href: "/goals" }
  const renderWithGoals = (
    goalsView = currentRunView({ run: { endingPoints: 12_900 } }),
    note: typeof goalsNote | null = goalsNote
  ) =>
    render(
      // The goals note links to the project, so it needs a router.
      <MemoryRouter>
        <CurrentRunStatus
          goalsNote={note}
          goalsView={goalsView}
          nowMs={0}
          planned
          runStatus={syncedRunStatus}
          view={currentRunView()}
        />
      </MemoryRouter>,
      { wrapper: i18nWrapper(i18n) }
    )

  it("adds the end-of-run points once the plan's goals are done under the synced figure", () => {
    renderWithGoals()
    expect(screen.getByTestId("run-status-with-goals")).toHaveTextContent(
      "12,900 once goals are done"
    )
    expect(
      within(screen.getByTestId("run-status-row-points")).getByTestId(
        "run-status-with-goals"
      )
    ).toBeInTheDocument()
  })

  it("leaves it out when the goals change nothing", () => {
    renderWithGoals(currentRunView())
    expect(screen.queryByTestId("run-status-with-goals")).toBeNull()
  })

  it("leaves it out without open goals", () => {
    renderWithGoals(undefined, null)
    expect(screen.queryByTestId("run-status-with-goals")).toBeNull()
  })
})
