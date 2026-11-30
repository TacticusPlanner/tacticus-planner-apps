import { describe, expect, it } from "vitest"

import { freeMilestoneReach, pointsSummary } from "./points-summary"

describe("pointsSummary", () => {
  it("splits December 2026's sources into free and Season Pass points", () => {
    expect(
      pointsSummary({
        freeMissions: 2020,
        premiumMissions: 1000,
        survivalFree: 2025,
        survivalPremium: 405,
        max: 5450,
      })
    ).toEqual({
      free: { total: 4045, missions: 2020, battles: 2025 },
      pass: { total: 1405, missions: 1000, battles: 405 },
      max: 5450,
    })
  })
})

describe("freeMilestoneReach", () => {
  it("counts the milestones free points reach", () => {
    const milestones = [100, 3980, 4400, 5000].map((requiredProgress) => ({
      requiredProgress,
    }))
    expect(freeMilestoneReach(milestones, 4045)).toEqual({
      reached: 2,
      total: 4,
    })
    expect(freeMilestoneReach(milestones, 5450)).toEqual({
      reached: 4,
      total: 4,
    })
  })
})
