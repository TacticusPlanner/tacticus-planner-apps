import { describe, expect, it } from "vitest"

import { totalsBarView } from "./totals-bar.view-model"

const event = (
  ...incomes: ({ free: number; bonusShipment: number } | null)[]
) => ({
  startUtc: "2026-10-26T00:00:00Z",
  dayCount: incomes.length * 7,
  weeks: incomes.map((income, index) => ({
    week: index + 1,
    estimatedWeeklyIncome: income ?? undefined,
  })) as never,
})

const list = (...spends: number[]) => ({
  totals: {
    bought: 0,
    stillToBuy: spends.reduce((sum, spend) => sum + spend, 0),
    missed: 0,
    inCart: 0,
  },
  all: spends.map((spend, index) => ({ week: index + 1, days: [], spend })),
  ended: false,
})

const income = { free: 750, bonusShipment: 1000 }

describe("totalsBarView", () => {
  it("totals bought plus still to buy and compares it with the free income", () => {
    const planned = list(300, 550)
    planned.totals = { ...planned.totals, bought: 300, stillToBuy: 550 }

    expect(totalsBarView(event(income, income), planned, 0)).toEqual({
      total: 850,
      freeLeft: 650,
      weekOver: null,
    })
  })

  it("goes negative when the list is over the free income", () => {
    expect(
      totalsBarView(event({ free: 500, bonusShipment: 300 }), list(650), 0)
    ).toEqual({ total: 650, freeLeft: -150, weekOver: null })
  })

  it("still totals the list when the event has no income estimate", () => {
    expect(totalsBarView(event(null), list(45), 0)).toEqual({
      total: 45,
      freeLeft: null,
      weekOver: null,
    })
  })

  it("names the first week that overspends a list that fits the event", () => {
    expect(
      totalsBarView(event(income, income, income), list(800, 800, 100), 0)
    ).toMatchObject({ freeLeft: 550, weekOver: { week: 1, over: 50 } })
  })

  it("does not warn before the event about a week that fits", () => {
    expect(
      totalsBarView(event(income, income), list(750, 750), -3).weekOver
    ).toBeNull()
  })

  it("leaves out a week that is already past", () => {
    const view = (todayIndex: number) =>
      totalsBarView(event(income, income), list(800, 100), todayIndex).weekOver

    expect(view(6)).toEqual({ week: 1, over: 50 })
    expect(view(7)).toBeNull()
  })

  it("shows the whole event's overspend when both are over", () => {
    expect(
      totalsBarView(event(income, income), list(800, 1000), 0)
    ).toMatchObject({ freeLeft: -300, weekOver: null })
  })
})
