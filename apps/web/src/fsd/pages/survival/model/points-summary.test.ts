import { describe, expect, it } from "vitest"

import {
  battlePoints,
  chestTotal,
  freeMilestoneReach,
  offerForPointSource,
  pointsSummary,
} from "./points-summary"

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

const points = (amount: number) => [
  { type: "xp_seasonal", min: amount, max: amount },
]

describe("battlePoints", () => {
  it("adds up the event points medals and rarity-ups pay a battle", () => {
    const battle = battlePoints({
      medals: [
        { medal: "iron", wave: 1, rewards: points(20) },
        {
          medal: "silver",
          wave: 6,
          rewards: [{ type: "xpEpic", min: 5, max: 5 }],
        },
        { medal: "gold", wave: 9, rewards: points(20) },
      ],
      rarityMilestones: [
        { rarity: "Uncommon", rewards: points(15) },
        { rarity: "Rare", rewards: points(15) },
      ],
    })
    expect(battle).toEqual({
      perBattle: 70,
      medals: [
        { medal: "iron", wave: 1, points: 20 },
        { medal: "gold", wave: 9, points: 20 },
      ],
      rarities: [
        { rarity: "Uncommon", points: 15 },
        { rarity: "Rare", points: 15 },
      ],
    })
  })
})

const cost = (amount: number) => ({ type: "seasonalEventCurrencyX", amount })

describe("chestTotal", () => {
  it("sums what every chest costs and pays", () => {
    expect(
      chestTotal([
        { cost: cost(40), rewards: [{ type: "gold", min: 600, max: 660 }] },
        {
          cost: cost(45),
          rewards: [
            { type: "gold", min: 800, max: 880 },
            { type: "upgDmgC009", min: 1, max: 1 },
          ],
        },
      ])
    ).toEqual({
      cost: cost(85),
      rewards: [
        { type: "gold", min: 1400, max: 1540 },
        { type: "upgDmgC009", min: 1, max: 1 },
      ],
    })
  })

  it("is null without chests", () => {
    expect(chestTotal([])).toBeNull()
  })
})

describe("offerForPointSource", () => {
  const offers = [{ kind: "pass" }, { kind: "playmore" }]

  it("maps the premium missions to the pass and extra battles to the bundle", () => {
    expect(offerForPointSource(offers, "missions")).toBe(offers[0])
    expect(offerForPointSource(offers, "battles")).toBe(offers[1])
    expect(offerForPointSource([], "battles")).toBeUndefined()
  })
})
