import { describe, expect, it } from "vitest"
import {
  battleIdSchema,
  campaignIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"

import type { Battle, FarmLocation } from "../model/estimate.domain"
import { estimateGoal } from "./estimate"
import { estimatePlan, estimateTodaySchedule } from "./estimate-plan"

const upgrade = upgradeIdSchema.parse("upg1")
const elite = battleIdSchema.parse("E1")
const mirror = battleIdSchema.parse("M1")

const location = (
  battleId: typeof elite,
  extra: Partial<FarmLocation> = {}
): FarmLocation => ({
  battleId,
  guaranteed: true,
  effectiveRate: null,
  numerator: null,
  denominator: null,
  isMythic: false,
  ...extra,
})
const battle = (type: string, energyCost: number): Battle => ({
  campaignGroupId: campaignIdSchema.parse("CG1"),
  type,
  challenge: false,
  nodeNumber: 1,
  battleIndex: 0,
  energyCost,
  dailyAttempts: 6,
})
const battlesById = new Map([
  [elite, battle("Elite", 5)],
  [mirror, battle("Mirror", 10)],
])
const params = (farmLocations: FarmLocation[], pinned?: (typeof elite)[]) => ({
  goals: [
    {
      goalId: "g",
      priority: 1,
      needs: [{ id: upgrade, count: 1 }],
      farmingLocationIds: pinned,
    },
  ],
  upgradesById: new Map([[upgrade, { id: upgrade, farmLocations }]]),
  battlesById,
  dailyEnergy: 100,
  inventory: [],
  referenceDate: new Date("2026-01-01T00:00:00.000Z"),
})
const raided = (...args: Parameters<typeof params>) =>
  estimateTodaySchedule(params(...args)).entries.map((entry) => entry.battleId)

describe("locations the planning settings rule out", () => {
  it("farms the cheapest location that is still allowed", () => {
    expect(raided([location(elite), location(mirror)])).toEqual([elite])
    expect(
      raided([location(elite, { excluded: true }), location(mirror)])
    ).toEqual([mirror])
  })

  it("still farms a ruled out location the goal pins", () => {
    expect(
      raided([location(elite, { excluded: true }), location(mirror)], [elite])
    ).toEqual([elite])
  })

  it("blocks a goal whose every location is ruled out, naming the settings", () => {
    expect(
      estimatePlan(params([location(elite, { excluded: true })])).get("g")
    ).toMatchObject({ status: "Blocked", reason: "LocationRules" })
  })
})

describe("Fewer raids for one goal", () => {
  it("farms only the costliest per battle of the tied locations", () => {
    const tied = new Map([
      [elite, battle("Elite", 5)],
      [mirror, battle("Mirror", 10)],
    ])
    const estimate = (fewerRaids: boolean) =>
      estimateGoal({
        needs: [{ id: upgrade, count: 18 }],
        upgradesById: new Map([
          [
            upgrade,
            {
              id: upgrade,
              farmLocations: [
                location(elite, { guaranteed: false, effectiveRate: 0.5 }),
                location(mirror),
              ],
            },
          ],
        ]),
        battlesById: tied,
        dailyEnergy: 1000,
        fewerRaids,
      })

    // Both cost 10 energy per item: 9 a day together, 6 a day from the costlier one alone.
    expect(estimate(false)).toMatchObject({ days: 2 })
    expect(estimate(true)).toMatchObject({ days: 3 })
  })
})
