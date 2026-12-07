import { describe, expect, it } from "vitest"

import { projectCompletion, projectRemaining } from "./project-card-progress"

const plan = {
  goalDates: new Map([
    ["a", "2026-12-01"],
    ["b", "2026-12-20"],
    ["c", "2026-12-05"],
  ]),
  plannedGoalIds: ["a", "b", "c", "blocked"],
  onslaughtWaitDate: null,
}

describe("projectCompletion", () => {
  it("takes the latest date of the project's goals and counts the undated ones", () => {
    expect(projectCompletion(["a", "c", "blocked"], plan)).toEqual({
      completionDate: "2026-12-05",
      unestimatedGoalCount: 1,
    })
  })

  it("ignores goals the run did not plan", () => {
    expect(projectCompletion(["a", "paused"], plan)).toEqual({
      completionDate: "2026-12-01",
      unestimatedGoalCount: 0,
    })
  })

  it("has no date when nothing can be estimated", () => {
    expect(projectCompletion(["blocked"], plan)).toEqual({
      completionDate: null,
      unestimatedGoalCount: 1,
    })
  })

  it("extends a date by the Onslaught wait but never creates one", () => {
    const waiting = { ...plan, onslaughtWaitDate: "2026-12-10" }
    expect(projectCompletion(["a"], waiting).completionDate).toBe("2026-12-10")
    expect(projectCompletion(["b"], waiting).completionDate).toBe("2026-12-20")
    expect(projectCompletion(["blocked"], waiting).completionDate).toBeNull()
  })
})

describe("projectRemaining", () => {
  const run = {
    estimates: new Map([
      ["a", { energyTotal: 1000, days: 1, date: "2026-12-01", raidsTotal: 10 }],
      ["b", { energyTotal: 500, days: 20, date: "2026-12-20", raidsTotal: 5 }],
      ["blocked", { status: "Blocked" as const, reason: "NoFarmLocation" }],
    ]),
    plannedGoalIds: ["a", "b", "blocked"],
    upgradesToFarmByGoalId: new Map([
      ["a", 12],
      ["blocked", 3],
    ]),
  } as unknown as Parameters<typeof projectRemaining>[1]

  it("sums the project's goals' energy and upgrades, once per goal", () => {
    expect(projectRemaining(["a", "b", "a"], run)).toEqual({
      energy: 1500,
      upgrades: 12,
    })
  })

  it("counts a blocked goal's upgrades but no energy, and skips unplanned goals", () => {
    expect(projectRemaining(["blocked", "paused"], run)).toEqual({
      energy: 0,
      upgrades: 3,
    })
  })
})
