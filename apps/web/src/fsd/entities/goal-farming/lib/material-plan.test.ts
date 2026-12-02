import { describe, expect, it } from "vitest"
import {
  battleIdSchema,
  campaignIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"

import type {
  Battle,
  EstimateOutcome,
  EstimateResourceId,
  EstimateUpgrade,
  RaidBreakdownEntry,
  RaidDaySchedule,
} from "../model/estimate.domain"
import { estimatePlanSchedule } from "./estimate-plan"
import { materialPlanEstimates } from "./material-plan"

const upgradeId = upgradeIdSchema.parse
const battleId = battleIdSchema.parse
const referenceDate = new Date("2026-01-01T00:00:00.000Z")

const battle = (id: string): [ReturnType<typeof battleId>, Battle] => [
  battleId(id),
  {
    campaignGroupId: campaignIdSchema.parse("CG1"),
    type: "Normal",
    challenge: false,
    nodeNumber: 1,
    battleIndex: 0,
    energyCost: 10,
    dailyAttempts: 999,
  },
]

const upgrade = (
  id: string,
  node: string
): [EstimateResourceId, EstimateUpgrade] => [
  upgradeId(id),
  {
    id: upgradeId(id),
    farmLocations: [
      {
        battleId: battleId(node),
        guaranteed: true,
        effectiveRate: null,
        numerator: null,
        denominator: null,
        isMythic: false,
      },
    ],
  },
]

const entry = (
  goalId: string,
  resourceId: string,
  raids: number,
  itemsFarmed = raids
): RaidBreakdownEntry => ({
  goalId,
  resourceId: resourceId as EstimateResourceId,
  battleId: battleId("N1"),
  raidsPerformed: raids,
  itemsFarmed,
  energySpent: raids * 10,
  dailyAttempts: 999,
  remainingBefore: itemsFarmed,
})

const day = (n: number, entries: RaidBreakdownEntry[]): RaidDaySchedule => ({
  day: n,
  entries,
  shopEntries: [],
  onslaughtEntries: [],
  attemptsUsedByBattle: new Map(),
  energyTotal: 0,
  raidsTotal: 0,
})

const id = (value: string) => value as EstimateResourceId

describe("materialPlanEstimates", () => {
  it("dates a material behind a higher-priority goal by when the schedule reaches it", () => {
    // The higher-priority goal takes all 100 daily energy for 10 days. On its own the second goal's
    // 10 Ceramite cost 100 energy: one day of raids (V2's standalone days). In the plan they wait.
    const schedule = estimatePlanSchedule({
      goals: [
        {
          goalId: "first",
          priority: 1,
          needs: [{ id: upgradeId("upgPurity"), count: 100 }],
        },
        {
          goalId: "second",
          priority: 2,
          needs: [{ id: upgradeId("upgCeramite"), count: 10 }],
        },
      ],
      upgradesById: new Map([
        upgrade("upgPurity", "N1"),
        upgrade("upgCeramite", "N2"),
      ]),
      battlesById: new Map([battle("N1"), battle("N2")]),
      dailyEnergy: 100,
      inventory: [],
      referenceDate,
    })

    const estimates = materialPlanEstimates({
      days: schedule.days,
      outcomes: schedule.outcomes,
      referenceDate,
    })

    expect(estimates.get(id("upgCeramite"))).toEqual({
      status: "Planned",
      firstDay: 11,
      lastDay: 11,
      doneDate: "2026-01-11",
      raids: 10,
      energy: 100,
    })
    expect(estimates.get(id("upgPurity"))).toMatchObject({
      status: "Planned",
      firstDay: 1,
      lastDay: 10,
      doneDate: "2026-01-10",
      raids: 100,
      energy: 1000,
    })
  })

  it("sums raids and energy across goals and days, skipping raids that farm none of it", () => {
    const estimates = materialPlanEstimates({
      days: [
        day(1, [entry("a", "upgX", 3), entry("b", "upgX", 2)]),
        day(2, [entry("a", "upgY", 4)]),
        day(3, [entry("b", "upgX", 1), entry("a", "upgY", 5, 0)]),
      ],
      outcomes: new Map(),
      referenceDate,
    })

    expect(estimates.get(id("upgX"))).toMatchObject({
      firstDay: 1,
      lastDay: 3,
      raids: 6,
      energy: 60,
    })
    expect(estimates.get(id("upgY"))).toMatchObject({
      firstDay: 2,
      lastDay: 2,
      raids: 4,
    })
  })

  it("has no entry for a material the plan never raids", () => {
    const estimates = materialPlanEstimates({
      days: [day(1, [entry("a", "upgX", 3)])],
      outcomes: new Map(),
      referenceDate,
    })

    expect(estimates.has(id("upgZ"))).toBe(false)
  })

  it("reads a material a goal is blocked on as blocked, even when another goal raids it", () => {
    const outcomes = new Map<string, EstimateOutcome>([
      [
        "a",
        {
          status: "Blocked",
          reason: "FarmingOverrideUnavailable",
          resourceIds: [id("upgX")],
          blockers: [
            {
              resourceId: id("upgX"),
              reason: "FarmingOverrideUnavailable",
              remaining: 4,
            },
          ],
        },
      ],
      [
        "c",
        {
          status: "Blocked",
          reason: "NoFarmLocation",
          resourceIds: [id("upgZ")],
          blockers: [
            { resourceId: id("upgZ"), reason: "NoFarmLocation", remaining: 2 },
          ],
        },
      ],
    ])

    const estimates = materialPlanEstimates({
      days: [day(1, [entry("b", "upgX", 3)])],
      outcomes,
      referenceDate,
    })

    expect(estimates.get(id("upgX"))).toEqual({
      status: "Blocked",
      reason: "FarmingOverrideUnavailable",
    })
    expect(estimates.get(id("upgZ"))).toEqual({
      status: "Blocked",
      reason: "NoFarmLocation",
    })
  })

  it("blocks every material a goal blocked as a whole raids", () => {
    const estimates = materialPlanEstimates({
      days: [day(1, [entry("a", "upgX", 3), entry("b", "upgY", 1)])],
      outcomes: new Map<string, EstimateOutcome>([
        [
          "a",
          { status: "Blocked", reason: "SimulationLimit", resourceIds: [] },
        ],
      ]),
      referenceDate,
    })

    expect(estimates.get(id("upgX"))).toEqual({
      status: "Blocked",
      reason: "SimulationLimit",
    })
    expect(estimates.get(id("upgY"))?.status).toBe("Planned")
  })

  it("counts only the goals in scope", () => {
    const estimates = materialPlanEstimates({
      days: [
        day(1, [entry("other", "upgX", 5)]),
        day(2, [entry("project", "upgX", 2), entry("other", "upgY", 1)]),
        day(4, [entry("other", "upgX", 3)]),
      ],
      outcomes: new Map<string, EstimateOutcome>([
        [
          "other",
          {
            status: "Blocked",
            reason: "NoFarmLocation",
            resourceIds: [id("upgW")],
            blockers: [
              {
                resourceId: id("upgW"),
                reason: "NoFarmLocation",
                remaining: 1,
              },
            ],
          },
        ],
      ]),
      referenceDate,
      inScope: (goalId) => goalId === "project",
    })

    expect(estimates.get(id("upgX"))).toEqual({
      status: "Planned",
      firstDay: 2,
      lastDay: 2,
      doneDate: "2026-01-02",
      raids: 2,
      energy: 20,
    })
    expect(estimates.has(id("upgY"))).toBe(false)
    expect(estimates.has(id("upgW"))).toBe(false)
  })
})
