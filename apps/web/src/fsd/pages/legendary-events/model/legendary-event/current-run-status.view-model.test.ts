import { describe, expect, it } from "vitest"

import {
  buildCurrentRunStatusModel,
  goalsDoneEnd,
  planGoalsNote,
} from "./current-run-status.view-model"
import {
  currentRunView,
  syncedRunStatus,
} from "../../ui/legendary-event/current-run-status.fixtures"

describe("buildCurrentRunStatusModel", () => {
  it("puts each resource's now and end-of-run values on one row", () => {
    const model = buildCurrentRunStatusModel(syncedRunStatus, currentRunView())

    expect(model.rows).toEqual([
      { key: "points", now: 12_413, end: 12_508, gain: 95 },
      { key: "currency", now: 160, end: 110, gain: 300 },
      { key: "chests", now: 15, end: 16, gain: 1 },
      { key: "shards", now: 375, end: 400, gain: 25 },
    ])
    expect(model.tokensLeft).toBe(1)
    expect(model.unused).toBe(0)
    expect(model.endRun).toEqual({ run: 1, unknown: false })
  })

  it("names the step the run reaches and what follows it", () => {
    expect(
      buildCurrentRunStatusModel(syncedRunStatus, currentRunView()).goal
    ).toEqual({
      kind: "thisRun",
      step: "unlock",
      token: 1,
      countsOn: null,
      then: {
        step: "fourStars",
        stepShards: 120,
        shardsShort: 120,
        tokensShort: null,
      },
      past: null,
    })
  })

  it("names the shortfall and the later token when the run falls short", () => {
    const view = currentRunView({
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

    expect(buildCurrentRunStatusModel(syncedRunStatus, view).goal).toEqual({
      kind: "later",
      step: "unlock",
      stepShards: 400,
      shardsShort: 25,
      tokensShort: null,
      at: { token: 4, run: 2 },
    })
  })

  it("carries the token shortfall for the run's next step (REQ-252)", () => {
    const view = currentRunView({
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
        coveredBy: "ads",
        unplanned: { ad: 4, bonusDelivery: 0 },
      },
    })

    expect(
      buildCurrentRunStatusModel(syncedRunStatus, view).goal
    ).toMatchObject({
      kind: "later",
      tokensShort: { tokens: 3, coveredBy: "ads" },
    })
  })

  it("counts on the ad and bonus tokens a what-if's ticks took too", () => {
    const goalWith = (supply: Record<string, unknown>) =>
      buildCurrentRunStatusModel(
        syncedRunStatus,
        currentRunView({ run: { supply }, stepAt: 4 })
      ).goal

    expect(
      goalWith({
        free: 0,
        ad: 2,
        bonusDelivery: 6,
        overspend: { ad: 2, bonusDelivery: 0, unpaid: 0 },
      })
    ).toMatchObject({ countsOn: { ad: 4, bonusDelivery: true } })
    expect(
      goalWith({
        free: 0,
        ad: 0,
        bonusDelivery: 6,
        overspend: { ad: 4, bonusDelivery: 0, unpaid: 0 },
      })
    ).toMatchObject({ countsOn: { ad: 4, bonusDelivery: true } })
  })

  it("reads every step reached once the ladder is done", () => {
    const view = currentRunView({
      run: {
        next: { step: "fullyAscended" },
        shardsMissing: 0,
        pastLastStep: { chests: 3, shards: 75 },
      },
      stepAt: null,
    })

    expect(buildCurrentRunStatusModel(syncedRunStatus, view).goal).toEqual({
      kind: "allSteps",
      past: { chests: 3, shards: 75 },
    })
  })

  it("counts unused tokens only when the plan plays some", () => {
    const played = currentRunView({
      run: { tokensUsed: 2, tokensLeftOver: 3 },
    })
    const none = currentRunView({ run: { tokensUsed: 0, tokensLeftOver: 1 } })

    expect(buildCurrentRunStatusModel(syncedRunStatus, played).unused).toBe(3)
    expect(buildCurrentRunStatusModel(syncedRunStatus, none).unused).toBe(0)
  })

  it("has only the Now column without a forecast", () => {
    const model = buildCurrentRunStatusModel(syncedRunStatus, {
      kind: "loading",
    })

    expect(model.endRun).toBeNull()
    expect(model.goal).toBeNull()
    expect(
      model.rows.every((row) => row.end === null && row.gain === null)
    ).toBe(true)
  })
})

describe("planGoalsNote", () => {
  const project = (projectId: string, openGoals: number | null) => ({
    project: { projectId, name: `Project ${projectId}` },
    openGoals,
  })

  it("names the first linked project with open goals", () => {
    expect(planGoalsNote([project("a", 0), project("b", 2)])).toEqual({
      count: 2,
      projectName: "Project b",
      href: "/plan/goals?project=b",
    })
  })

  it("skips a project whose goals are all done, and waits for the goals to load", () => {
    expect(planGoalsNote([project("a", 0)])).toBeNull()
    expect(planGoalsNote([project("a", null)])).toBeNull()
  })
})

describe("goalsDoneEnd", () => {
  const withEnd = (end: number | null) => {
    const model = buildCurrentRunStatusModel(syncedRunStatus, currentRunView())
    return {
      ...model,
      rows: model.rows.map((row) =>
        row.key === "points" ? { ...row, end } : row
      ),
    }
  }

  it("gives the goals-done end points when they differ from the synced ones", () => {
    expect(goalsDoneEnd(withEnd(16_356), withEnd(16_724))).toBe(16_724)
  })

  it("adds nothing when the goals change nothing or there is no figure", () => {
    expect(goalsDoneEnd(withEnd(16_356), withEnd(16_356))).toBeNull()
    expect(goalsDoneEnd(withEnd(16_356), withEnd(null))).toBeNull()
  })

  it("gives currency, chests and shards with the goals done too (LE audit 4, N4)", () => {
    const synced = buildCurrentRunStatusModel(syncedRunStatus, currentRunView())
    const goals = {
      ...synced,
      rows: synced.rows.map((row) =>
        row.key === "shards" && row.end !== null
          ? { ...row, end: row.end + 25 }
          : row
      ),
    }
    const shards = synced.rows.find((row) => row.key === "shards")?.end
    if (shards === null || shards === undefined) throw new Error("no shards")
    expect(goalsDoneEnd(synced, goals, "shards")).toBe(shards + 25)
    expect(goalsDoneEnd(synced, goals, "currency")).toBeNull()
  })
})
