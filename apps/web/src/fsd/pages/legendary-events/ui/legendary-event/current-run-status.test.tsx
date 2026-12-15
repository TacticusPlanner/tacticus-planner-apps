import type { i18n as I18n } from "i18next"
import userEvent from "@testing-library/user-event"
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

/** The steps the goal line draws as rarity and stars, in order (the star count is their text). */
const steps = () =>
  screen
    .queryAllByTestId("run-status-step-icon")
    .map((icon) => icon.getAttribute("data-progression"))

describe("CurrentRunStatus", () => {
  it("shows each fact once: tokens, points and shards tiles, the milestone and the step", () => {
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
    expect(table).toHaveTextContent("Now → End of run 1")
    // Points and shards as tiles, each led by its resource's icon, named for screen readers: the
    // number now, then the end of the run and its gain. Chests and currency left the card
    // (feedback Dec 9).
    const points = screen.getByTestId("run-status-row-points")
    expect(within(points).getByRole("img", { name: "Points" })).toBeVisible()
    expect(points).toHaveTextContent(/^12,413End of run 1 → 12,508\+95$/)
    expect(screen.getByTestId("run-status-row-shards")).toBeInTheDocument()
    expect(screen.queryByTestId("run-status-row-currency")).toBeNull()
    expect(screen.queryByTestId("run-status-row-chests")).toBeNull()
    const milestone = screen.getByTestId("run-status-milestone")
    expect(milestone).toHaveTextContent("Milestone 27 · 87 to go · +300")
    expect(within(milestone).getByRole("img", { name: "Points" })).toBeVisible()
    expect(
      within(milestone).getByRole("img", { name: "Currency" })
    ).toBeVisible()
    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "3 at token 1 this run · then 4 (costs 120 ), 120 short"
    )
    expect(steps()).toEqual([
      "Legendary:RedThreeStars",
      "Legendary:RedFourStars",
    ])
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
          next: {
            step: "unlock",
            threshold: 400,
            shardsTowardStep: 375,
            stepSize: 400,
          },
          shardsMissing: 25,
        },
        stepAt: 3,
        stepRun: 2,
      })
    )

    expect(screen.getByTestId("run-status-goal")).toHaveTextContent(
      "Next: 3 (costs 400 ) · 25 short at the end of the run · reached at token 4 (run 2)"
    )
    expect(steps()).toEqual(["Legendary:RedThreeStars"])
  })

  it("names the next step's shard cost so its star count doesn't read as shards (REQ-307)", () => {
    // A Legendary 4★ unit with 5 shards: 5★ costs 180, so 175 are short. The badge reads "5" (its
    // stars) right before the shard figures; the cost keeps it from looking like "5 + 175".
    renderStatus(
      currentRunView({
        run: {
          endingShards: 5,
          stepsReached: [],
          next: {
            step: "fiveStars",
            threshold: 180,
            shardsTowardStep: 5,
            stepSize: 180,
          },
          shardsMissing: 175,
        },
        stepAt: null,
      })
    )

    const goal = screen.getByTestId("run-status-goal")
    expect(goal).toHaveTextContent(
      "Next: 5 (costs 180 ) · 175 short at the end of the run"
    )
    expect(steps()).toEqual(["Legendary:RedFiveStars"])
    expect(within(goal).getAllByRole("img", { name: "Shards" })).toHaveLength(2)
  })

  it("says how many tokens the run is short of the next step and what covers them", () => {
    renderStatus(
      currentRunView({
        run: {
          endingShards: 375,
          stepsReached: [],
          next: {
            step: "unlock",
            threshold: 400,
            shardsTowardStep: 375,
            stepSize: 400,
          },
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
      "Next: 3 (costs 400 ) · 3 tokens short this run · bonus delivery covers it"
    )
    const shards = screen.getByTestId("run-status-goal-shards")
    expect(shards).toHaveTextContent(
      "25 short at the end of the run · reached at token 4 (run 2)"
    )
    expect(within(shards).getByRole("img", { name: "Shards" })).toBeVisible()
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
      "3 at token 1 this run · then 4 (costs 120 ), 1 token short this run, 120 short · watching the daily ads covers it"
    )
    expect(steps()).toEqual([
      "Legendary:RedThreeStars",
      "Legendary:RedFourStars",
    ])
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
      "3 at token 6 this run · counts on 2 ad tokens and bonus delivery · then 4 (costs 120 ), 120 short"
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
      /^12,413$/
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

  it("lists the end-of-run figures with the plan's goals done in the column's info", async () => {
    const user = userEvent.setup()
    renderWithGoals()
    expect(screen.queryByTestId("run-status-with-goals")).toBeNull()
    await user.click(
      screen.getByRole("button", { name: "About the end of run figures" })
    )
    expect(screen.getByTestId("run-status-goals-note")).toHaveTextContent(
      "Counts your synced roster. With the goal in Lysander done:"
    )
    const withGoals = screen.getByTestId("run-status-with-goals")
    expect(withGoals).toHaveAttribute("data-row", "points")
    expect(withGoals).toHaveTextContent("12,900")
    expect(screen.getByRole("link", { name: "Open project" })).toHaveAttribute(
      "href",
      "/goals"
    )
  })

  it("says what the run earns in currency in the column's info", async () => {
    const user = userEvent.setup()
    renderWithGoals()
    await user.click(
      screen.getByRole("button", { name: "About the end of run figures" })
    )
    expect(screen.getByTestId("run-status-currency-earned")).toHaveTextContent(
      "The run earns 300; 110 are left after opening the chests."
    )
  })

  it("leaves it out when the goals change nothing", async () => {
    const user = userEvent.setup()
    renderWithGoals(currentRunView())
    await user.click(
      screen.getByRole("button", { name: "About the end of run figures" })
    )
    expect(screen.getByTestId("run-status-goals-note")).toBeInTheDocument()
    expect(screen.queryByTestId("run-status-with-goals")).toBeNull()
  })

  it("leaves it out without open goals", async () => {
    const user = userEvent.setup()
    renderWithGoals(undefined, null)
    await user.click(
      screen.getByRole("button", { name: "About the end of run figures" })
    )
    expect(screen.queryByTestId("run-status-goals-note")).toBeNull()
  })
})
