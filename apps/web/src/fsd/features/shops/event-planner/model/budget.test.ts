import { describe, expect, it } from "vitest"

import { eventShopBudget, eventShopWeekBudgets } from "./budget"

const week = (income?: { free: number; bonusShipment: number }) =>
  ({ estimatedWeeklyIncome: income }) as never

describe("eventShopBudget", () => {
  it("sums every week's income and spends bought plus still to buy", () => {
    const event = {
      weeks: [
        week({ free: 750, bonusShipment: 1000 }),
        week({ free: 750, bonusShipment: 1000 }),
      ],
    }

    expect(eventShopBudget(event, { bought: 140, stillToBuy: 90 })).toEqual({
      spend: 230,
      free: 1500,
      withBonus: 3500,
    })
  })

  it("has no budget when a week has no estimated income", () => {
    const event = { weeks: [week({ free: 850, bonusShipment: 1100 }), week()] }

    expect(eventShopBudget(event, { bought: 0, stillToBuy: 0 })).toBeNull()
  })

  it("has no budget for an event without weeks", () => {
    expect(
      eventShopBudget({ weeks: [] }, { bought: 0, stillToBuy: 0 })
    ).toBeNull()
  })
})

describe("eventShopWeekBudgets", () => {
  const numbered = (
    number: number,
    income?: { free: number; bonusShipment: number }
  ) => ({ week: number, estimatedWeeklyIncome: income }) as never
  const income = { free: 750, bonusShipment: 1000 }

  it("carries what a week leaves, or overspends, into the next week", () => {
    const event = { weeks: [numbered(1, income), numbered(2, income)] }

    expect(
      eventShopWeekBudgets(event, [
        { week: 1, spend: 800 },
        { week: 2, spend: 300 },
      ])
    ).toEqual([
      {
        week: 1,
        spend: 800,
        free: 750,
        withBonus: 1750,
        freeLeft: -50,
        withBonusLeft: 950,
      },
      {
        week: 2,
        spend: 300,
        free: 750,
        withBonus: 1750,
        freeLeft: 400,
        withBonusLeft: 2400,
      },
    ])
  })

  it("lists a week with nothing planned", () => {
    const event = { weeks: [numbered(1, income), numbered(2, income)] }

    expect(
      eventShopWeekBudgets(event, [{ week: 2, spend: 1000 }])?.map(
        ({ spend, freeLeft }) => [spend, freeLeft]
      )
    ).toEqual([
      [0, 750],
      [1000, 500],
    ])
  })

  it("has none for a one-week event or when a week has no estimate", () => {
    expect(
      eventShopWeekBudgets({ weeks: [numbered(1, income)] }, [])
    ).toBeNull()
    expect(
      eventShopWeekBudgets({ weeks: [numbered(1, income), numbered(2)] }, [])
    ).toBeNull()
  })
})
