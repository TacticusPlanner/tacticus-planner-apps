import { describe, expect, it } from "vitest"

import { totalsBarView } from "./totals-bar.view-model"

const week = (income?: { free: number; bonusShipment: number }) =>
  ({ estimatedWeeklyIncome: income }) as never

describe("totalsBarView", () => {
  it("totals bought plus still to buy and compares it with the free income", () => {
    const event = {
      weeks: [
        week({ free: 750, bonusShipment: 1000 }),
        week({ free: 750, bonusShipment: 1000 }),
      ],
    }

    expect(totalsBarView(event, { bought: 300, stillToBuy: 550 })).toEqual({
      total: 850,
      freeLeft: 650,
    })
  })

  it("goes negative when the list is over the free income", () => {
    const event = { weeks: [week({ free: 500, bonusShipment: 300 })] }

    expect(totalsBarView(event, { bought: 0, stillToBuy: 650 })).toEqual({
      total: 650,
      freeLeft: -150,
    })
  })

  it("still totals the list when the event has no income estimate", () => {
    const event = { weeks: [week()] }

    expect(totalsBarView(event, { bought: 15, stillToBuy: 30 })).toEqual({
      total: 45,
      freeLeft: null,
    })
  })
})
