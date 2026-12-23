import type { ComponentProps } from "react"
import { MemoryRouter } from "react-router"
import type { i18n as I18n } from "i18next"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { render, screen } from "@/test/render"

import type { CreatedPlan } from "../../model/plan-wizard/plan-placement"
import { GoalPlacementChoice } from "./goal-placement-choice"
import { PlanCreated } from "./plan-created"

let i18n: I18n

beforeAll(async () => {
  i18n = await createTestI18n("en")
})

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn())
})

const PLAN: CreatedPlan = {
  action: "create",
  goals: 3,
  existingGoals: 0,
  teams: 1,
  placement: "after",
  startWith: null,
  readyDate: "2027-02-22",
  undated: 0,
  projectId: "project-1",
}

const show = (plan: Partial<CreatedPlan>) =>
  render(
    <MemoryRouter>
      <PlanCreated eventPath="/event" plan={{ ...PLAN, ...plan }} />
    </MemoryRouter>,
    { wrapper: i18nWrapper(i18n) }
  )

describe("PlanCreated", () => {
  it.each([
    ["create", {}, "Plan created"],
    [
      "addGoals",
      { goals: 0, teams: 0, existingGoals: 2 },
      "2 goals added to the project",
    ],
    ["farmFirst", { goals: 0, teams: 0, placement: "first" }, "Plan saved"],
    ["saveRunInputs", { goals: 0, teams: 0, placement: null }, "Plan saved"],
    ["removeTeams", { goals: 0, teams: 0, placement: null }, "Plan saved"],
  ] as const)("is headed by what %s did", (action, plan, heading) => {
    show({ action, ...plan })
    expect(screen.getByRole("heading")).toHaveTextContent(heading)
    expect(screen.getAllByText(heading)).toHaveLength(1)
  })

  it("says all are ready only when every goal has a date", () => {
    const { unmount } = show({})
    const next = () => screen.getByTestId("plan-wizard-created-next")
    expect(next()).toHaveTextContent(/all ready by Feb 22/)
    unmount()
    show({ undated: 2 })
    expect(next()).toHaveTextContent(/those with a date are ready by Feb 22/)
  })
})

describe("GoalPlacementChoice", () => {
  it("dates only the goals that have a date", () => {
    const outcome = (undated: number, needOrbs = 0) => ({
      date: "2027-02-22",
      undated,
      needOrbs,
      fit: null,
      inTime: 0,
      of: 2,
    })
    const state = (
      undated: number,
      needOrbs: number
    ): ComponentProps<typeof GoalPlacementChoice>["state"] => ({
      status: "ready",
      placement: "after",
      first: outcome(undated, needOrbs),
      after: outcome(undated, needOrbs),
      moved: [],
      choosable: false,
    })
    const choice = (undated: number, needOrbs = 0) => (
      <GoalPlacementChoice
        locked={false}
        onChoose={() => undefined}
        run={3}
        state={state(undated, needOrbs)}
      />
    )
    const { rerender } = render(choice(0), { wrapper: i18nWrapper(i18n) })
    const ready = () => screen.getByTestId("plan-wizard-placement-ready")
    expect(ready()).toHaveTextContent(/^All ready by Feb 22/)
    rerender(choice(2))
    expect(ready()).toHaveTextContent(/^Goals with a date are ready by Feb 22/)
    expect(screen.getByText(/^2 goals have no date/)).toBeInTheDocument()
    rerender(choice(3, 2))
    expect(
      screen.getByText(
        "1 goal has no date: something it needs can’t be farmed yet. 2 goals have no date: they still need orbs."
      )
    ).toBeInTheDocument()
  })
})
