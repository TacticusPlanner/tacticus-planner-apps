import { describe, expect, it } from "vitest"

import { withXpDates } from "./xp-dates"
import type { EstimateOutcome } from "../model/estimate.domain"

const referenceDate = new Date(2026, 11, 1)
const materials = (days: number, date: string): EstimateOutcome => ({
  days,
  date,
  energyTotal: 100,
  raidsTotal: 10,
})
const run = (
  outcomes: [string, EstimateOutcome][],
  params: {
    income?: [string, number][]
    manual?: string[]
    xpPerDay?: number | null
  }
) =>
  withXpDates(new Map(outcomes), {
    incomeXpByGoalId: new Map(params.income),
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
