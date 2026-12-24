import { describe, expect, it } from "vitest"

import { withXpDates } from "./xp-dates"
import type {
  EstimateOutcome,
  GoalCheckpointEstimate,
} from "../model/estimate.domain"

const referenceDate = new Date(2026, 11, 1)
const materials = (
  days: number,
  date: string,
  checkpoints?: readonly GoalCheckpointEstimate[]
): EstimateOutcome => ({
  days,
  date,
  energyTotal: 100,
  raidsTotal: 10,
  ...(checkpoints && { checkpoints }),
})
const run = (
  outcomes: [string, EstimateOutcome][],
  params: {
    income?: [string, number][]
    checkpoints?: [string, ReadonlyMap<string, number>][]
    manual?: string[]
    xpPerDay?: number | null
  }
) =>
  withXpDates(new Map(outcomes), {
    incomeXpByGoalId: new Map(params.income),
    checkpointIncomeXpByGoalId: new Map(params.checkpoints),
    manualXpGoalIds: new Set(params.manual),
    xpPerDay: params.xpPerDay,
    referenceDate,
  })

describe("withXpDates", () => {
  it("moves a goal to the day its XP is earned when that is later than its materials", () => {
    // 2,500 XP at 1,000 a day takes three days, today included.
    const result = run([["rank", materials(2, "2026-12-02")]], {
      income: [["rank", 2500]],
      xpPerDay: 1000,
    }).get("rank")
    expect(result).toMatchObject({
      days: 3,
      date: "2026-12-03",
      energyTotal: 100,
      xp: {
        status: "Dated",
        days: 3,
        date: "2026-12-03",
        materials: { days: 2, date: "2026-12-02" },
      },
    })
  })

  it("dates each checkpoint by the later of its materials and the XP for its own level", () => {
    const checkpoint = (target: string, days: number, date: string) => ({
      target,
      days,
      date,
      energy: 50,
    })
    const result = run(
      [
        [
          "rank",
          materials(4, "2026-12-04", [
            checkpoint("9", 1, "2026-12-01"),
            checkpoint("10", 2, "2026-12-02"),
            checkpoint("11", 4, "2026-12-04"),
          ]),
        ],
      ],
      {
        income: [["rank", 5000]],
        checkpoints: [
          [
            "rank",
            new Map([
              ["9", 0],
              ["10", 3000],
              ["11", 5000],
            ]),
          ],
        ],
        xpPerDay: 1000,
      }
    ).get("rank")
    expect(result).toMatchObject({
      date: "2026-12-05",
      checkpoints: [
        { target: "9", days: 1, date: "2026-12-01" },
        { target: "10", days: 3, date: "2026-12-03" },
        { target: "11", days: 5, date: "2026-12-05" },
      ],
    })
  })

  it("keeps the materials' date when the XP comes first", () => {
    const result = run([["rank", materials(9, "2026-12-09")]], {
      income: [["rank", 2500]],
      xpPerDay: 1000,
    }).get("rank")
    expect(result).toMatchObject({
      days: 9,
      date: "2026-12-09",
      xp: { status: "Dated", days: 3, date: "2026-12-03" },
    })
  })

  it("dates a goal with no materials estimate by its XP alone", () => {
    const result = run([], {
      income: [["ability", 1000]],
      xpPerDay: 1000,
    }).get("ability")
    expect(result).toMatchObject({
      days: 1,
      date: "2026-12-01",
      energyTotal: 0,
      xp: { status: "Dated", materials: null },
    })
  })

  it("leaves the date alone and says XP is not counted without an income", () => {
    for (const xpPerDay of [null, undefined, 0]) {
      const result = run([["rank", materials(2, "2026-12-02")]], {
        income: [
          ["rank", 2500],
          ["ability", 2500],
        ],
        xpPerDay,
      })
      expect(result.get("rank")).toEqual({
        ...materials(2, "2026-12-02"),
        xp: { status: "NoIncome" },
      })
      expect(result.has("ability")).toBe(false)
    }
  })

  it("marks a manual goal, and leaves blocked and covered goals as they are", () => {
    const blocked: EstimateOutcome = {
      status: "Blocked",
      reason: "NoFarmLocation",
      resourceIds: [],
    }
    const covered = materials(2, "2026-12-02")
    const result = run(
      [
        ["manual", covered],
        ["blocked", blocked],
        ["covered", covered],
      ],
      {
        manual: ["manual"],
        income: [
          ["blocked", 500],
          ["covered", 0],
        ],
        xpPerDay: 100,
      }
    )
    expect(result.get("manual")).toEqual({
      ...covered,
      xp: { status: "Manual" },
    })
    expect(result.get("blocked")).toBe(blocked)
    expect(result.get("covered")).toBe(covered)
  })
})
