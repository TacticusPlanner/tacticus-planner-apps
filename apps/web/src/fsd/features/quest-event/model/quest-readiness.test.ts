import { describe, expect, it } from "vitest"
import type { Rarity } from "@workspace/game-domain"

import type { QuestBattle } from "./quest-battles"
import type { QuestBattleEstimate } from "./quest-estimates"
import { questReadiness } from "./quest-readiness"

const scoring = {
  pointsPerStar: 100,
  maxPointsForLightningVictory: 200,
} as never

const battle = (number: number, tier: Rarity) =>
  ({ number, tier, objectives: [{ score: 50 }] }) as unknown as QuestBattle

const estimate = (clears: boolean, marginal = false): QuestBattleEstimate => ({
  kind: "ready",
  required: 100,
  first: {
    power: clears ? 110 : 50,
    clears,
    margin: clears ? 0.1 : -0.5,
    marginal,
    points: 550,
    objectives: [true],
    minPoints: 300,
    sureObjectives: [true],
  },
  second: null,
  shortfall: null,
  capGains: [],
})

const battles = [
  battle(1, "Common"),
  battle(2, "Common"),
  battle(16, "Mythic"),
  battle(17, "Mythic"),
]

describe("questReadiness", () => {
  it("counts the battles the roster clears per tier and projects the points from the estimates alone", () => {
    const readiness = questReadiness(
      battles,
      new Map<number, QuestBattleEstimate>([
        [1, estimate(true)],
        [2, estimate(true, true)],
        [16, estimate(false)],
        [17, { kind: "unknown" }],
      ]),
      [
        { number: 1, points: 500 },
        { number: 2, points: 2000 },
      ],
      scoring
    )

    expect(readiness).toMatchObject({
      cleared: 2,
      close: 1,
      unknown: 1,
      total: 4,
      tiers: [
        { tier: "Common", cleared: 2, count: 2 },
        { tier: "Mythic", cleared: 0, count: 2 },
      ],
    })
    expect(readiness?.projection.score.total).toBe(1100)
    expect(readiness?.projection.score.cratesOpened).toBe(1)
    expect(readiness?.projection.battleMedals).toEqual([3, 3, 0, 0])
    // At least: 3 medals and only the objectives the team surely meets, no Lightning Victory.
    expect(readiness?.least.score.total).toBe(700)
    expect(readiness?.least.score.cratesOpened).toBe(1)
  })

  it("is null when no battle has an estimate", () => {
    expect(
      questReadiness(
        battles,
        new Map<number, QuestBattleEstimate>([[1, { kind: "unknown" }]]),
        [],
        scoring
      )
    ).toBeNull()
  })
})
