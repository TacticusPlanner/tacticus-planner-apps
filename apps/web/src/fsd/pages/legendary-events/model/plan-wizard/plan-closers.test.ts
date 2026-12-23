import { describe, expect, it } from "vitest"

import { EMPTY_RUN_INPUT_VALUES } from "@/entities/legendary-event"
import type { LegendaryEventRun } from "@/entities/legendary-event"

import { ceilingOf, draftTokenView, stepTargets } from "./plan-ceiling"
import { lostBattleCost, planClosers } from "./plan-closers"
import { createPlanEvaluator } from "./plan-evaluator"
import type { PlanEconomy } from "./plan-inputs"
import { planInputs } from "./plan.fixtures"

const ALL_MISSIONS: PlanEconomy = { runs: [], showPaidOptions: false }
const NO_MISSIONS: PlanEconomy = {
  showPaidOptions: false,
  runs: ([2, 3] as const).map((run) => ({
    ...EMPTY_RUN_INPUT_VALUES,
    run,
    regularMissions: 0,
    updatedAt: "",
  })),
}

/** Uthar in run 2, planned through `horizon` on today's roster. */
function closersInput(horizon: LegendaryEventRun, economy = ALL_MISSIONS) {
  const inputs = planInputs()
  const evaluation = createPlanEvaluator(
    inputs,
    economy,
    undefined,
    horizon
  ).evaluate([])
  return { inputs, economy, horizon, evaluation }
}

function closersOf(input: ReturnType<typeof closersInput>) {
  const target = stepTargets(input.inputs, input.economy, input.horizon)[0]
  if (target?.kind !== "points") throw new Error("no points target")
  return planClosers({ ...input, target, horizonRuns: [2, 3] })
}

describe("lostBattleCost", () => {
  it("is the most the end points drop when one team clears one battle less", () => {
    const input = closersInput(2)
    const cost = lostBattleCost(input)
    expect(cost).toBeGreaterThan(0)
    expect(cost).toBeLessThan(input.evaluation.ceiling!)
  })

  it("is nothing for battles an earlier run already cleared", () => {
    expect(lostBattleCost(closersInput(3))).toBe(0)
  })

  it("counts the battles only the upgraded teams reach, in the last run", () => {
    const input = closersInput(3)
    const teams = input.evaluation.teams.map((team, index) =>
      index === 0
        ? {
            ...team,
            depthByRun: {
              ...team.depthByRun,
              3: (team.depthByRun[3] ?? 0) + 2,
            },
          }
        : team
    )
    const view = draftTokenView(input.inputs, teams, input.economy)
    expect(
      lostBattleCost({
        ...input,
        evaluation: { ...input.evaluation, teams, ceiling: ceilingOf(view, 3) },
      })
    ).toBeGreaterThan(0)
  })

  it("is nothing without teams", () => {
    const input = closersInput(2)
    expect(
      lostBattleCost({
        ...input,
        evaluation: { ...input.evaluation, teams: [] },
      })
    ).toBe(0)
  })
})

describe("planClosers", () => {
  it("lists what adds the most first, and no missions when all are planned", () => {
    const closers = closersOf(closersInput(3))
    const points = closers.map((closer) => closer.points)
    expect(points).toEqual(points.toSorted((a, b) => b - a))
    expect(points.every((value) => value > 0)).toBe(true)
    expect(closers.map((closer) => closer.kind)).toEqual(["battle"])
  })

  it("tries spare tokens on the next battles, weighed by their chance", () => {
    const input = closersInput(3)
    const tokens = closersOf({
      ...input,
      inputs: {
        ...input.inputs,
        config: {
          ...input.inputs.config,
          curve: {
            referencePower: 100_000,
            exponent: -0.1,
            sureRatio: 2.47,
            stretchRatio: 0.79,
          },
        },
      },
    }).find((closer) => closer.kind === "tokens")
    // One battle of one lane is left to try, for at most its 256 points.
    expect(tokens?.count).toBe(1)
    expect(tokens?.points).toBeGreaterThan(0)
    expect(tokens?.points).toBeLessThanOrEqual(256)
  })

  it("names one battle past the team's estimate", () => {
    // Both Alpha teams clear 5 battles; the sixth adds 256 with the better one.
    expect(
      closersOf(closersInput(3)).find((closer) => closer.kind === "battle")
    ).toEqual({ kind: "battle", laneId: "alpha", battle: 6, points: 256 })
  })

  it("counts the missions left out of the runs still to start", () => {
    // Unlock takes 12,500 points with run 3's ten missions and 13,000 without; run 2 is live, so
    // its missions come from the sync.
    expect(
      closersOf(closersInput(3, NO_MISSIONS)).find(
        (closer) => closer.kind === "missions"
      )
    ).toEqual({ kind: "missions", count: 10, points: 500 })
  })

  it("never suggests premium missions, which cost money", () => {
    const paid = closersInput(3, { runs: [], showPaidOptions: true })
    expect(closersOf(paid).some((closer) => closer.kind === "missions")).toBe(
      false
    )
    // With regular ones left out too, only those are counted.
    expect(
      closersOf(
        closersInput(3, { ...NO_MISSIONS, showPaidOptions: true })
      ).find((closer) => closer.kind === "missions")
    ).toMatchObject({ count: 10 })
  })
})
