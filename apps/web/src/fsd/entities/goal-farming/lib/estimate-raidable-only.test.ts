import { describe, expect, it } from "vitest"
import {
  battleIdSchema,
  campaignIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"

import type { Battle, FarmLocation, GoalNeed } from "../model/estimate.domain"
import { estimatePlan, estimateTodaySchedule } from "./estimate-plan"

// Spec plan-raidable-only, worked example: Ancient Alloy drops at Saim-Hann Mirror Elite 7 and 38,
// each 10 energy, 6 attempts a day and 0.428 expected items per raid; node 38 is the manual one.
const alloy = upgradeIdSchema.parse("upgArmL204")
const node7 = battleIdSchema.parse("eliteMirror4-7")
const node38 = battleIdSchema.parse("eliteMirror4-38")

const location = (battleId: typeof node7): FarmLocation => ({
  battleId,
  guaranteed: false,
  effectiveRate: 0.428,
  numerator: null,
  denominator: null,
  isMythic: false,
})
const battle = (nodeNumber: number, manual?: boolean): Battle => ({
  campaignGroupId: campaignIdSchema.parse("eliteMirror4"),
  type: "Elite",
  challenge: false,
  nodeNumber,
  battleIndex: nodeNumber - 1,
  energyCost: 10,
  dailyAttempts: 6,
  ...(manual ? { manual } : {}),
})

const settingOff = new Map([
  [node38, battle(38, true)],
  [node7, battle(7)],
])
const settingOn = new Map([[node7, battle(7)]])

const params = (
  battlesById: ReadonlyMap<typeof node7, Battle>,
  goal: Partial<GoalNeed> = {}
) => ({
  goals: [
    { goalId: "g", priority: 1, needs: [{ id: alloy, count: 20 }], ...goal },
  ],
  upgradesById: new Map([
    [alloy, { id: alloy, farmLocations: [location(node38), location(node7)] }],
  ]),
  battlesById,
  dailyEnergy: 288,
  inventory: [],
  referenceDate: new Date("2026-01-01T00:00:00.000Z"),
})
const outcome = (...args: Parameters<typeof params>) =>
  estimatePlan(params(...args)).get("g")

describe("Raidable only (worked example)", () => {
  it("meets the need on day 4 with both nodes and on day 8 with the raidable one", () => {
    expect(outcome(settingOff)).toMatchObject({ days: 4 })
    expect(outcome(settingOn)).toMatchObject({ days: 8 })
  })

  it("uses the raidable node's attempts first on a tie while the setting is off", () => {
    const day = estimateTodaySchedule(
      params(settingOff, { needs: [{ id: alloy, count: 1 }] })
    )
    expect(day.entries.map((entry) => entry.battleId)).toEqual([node7])
  })

  it("farms only the raidable one of two pinned locations", () => {
    const day = estimateTodaySchedule(
      params(settingOn, { farmingLocationIds: [node7, node38] })
    )
    expect(day.entries.map((entry) => entry.battleId)).toEqual([node7])
  })

  it("blocks a goal that pins only the manual location", () => {
    expect(outcome(settingOn, { farmingLocationIds: [node38] })).toMatchObject({
      status: "Blocked",
      reason: "FarmingOverrideUnavailable",
    })
  })
})
