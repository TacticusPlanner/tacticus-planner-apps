import { describe, expect, it } from "vitest"

import { todayEnergyUsage } from "./today-energy-usage"

describe("todayEnergyUsage", () => {
  it("reads today's real energy used of the daily energy", () => {
    expect(
      todayEnergyUsage({ dailyEnergy: 288, realEnergyUsedToday: 120 })
    ).toEqual({
      used: 120,
      daily: 288,
      percent: (120 / 288) * 100,
      overLimit: false,
    })
  })

  it("keeps the percentage uncapped and flags the limit once it is reached", () => {
    const usage = todayEnergyUsage({
      dailyEnergy: 288,
      realEnergyUsedToday: 300,
    })
    expect(usage.percent).toBeCloseTo(104.2, 1)
    expect(usage.overLimit).toBe(true)
    expect(
      todayEnergyUsage({ dailyEnergy: 288, realEnergyUsedToday: 288 }).overLimit
    ).toBe(true)
  })

  it("treats a daily energy of 0 as no limit", () => {
    expect(
      todayEnergyUsage({ dailyEnergy: 0, realEnergyUsedToday: 400 })
    ).toEqual({ used: 400, daily: 0, percent: 0, overLimit: false })
  })
})
