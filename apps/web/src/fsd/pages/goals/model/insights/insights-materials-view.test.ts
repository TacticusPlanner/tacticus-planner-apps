import { describe, expect, it } from "vitest"

import type { MaterialPlanEstimate } from "@/entities/goal-farming"
import type {
  PlanSpareUpgrade,
  PlanUpgradeMaterial,
} from "@/features/goal-planning"

import {
  insightsResourcePlan,
  upgradeRowsByRarity,
} from "./insights-materials-view"

const material = (
  id: string,
  rarity: string,
  required: number,
  missing: number,
  plan?: MaterialPlanEstimate
): PlanUpgradeMaterial =>
  ({
    id,
    label: id,
    rarity,
    required,
    missing,
    days: 0,
    energyToClear: 0,
    plan,
    goalIds: ["g1"],
  }) as PlanUpgradeMaterial
const plasmaPlan: MaterialPlanEstimate = {
  status: "Planned",
  firstDay: 3,
  lastDay: 12,
  doneDate: "2026-01-12",
  raids: 90,
  energy: 900,
}
const upgrades = [
  material("plasma", "Epic", 6, 6, plasmaPlan),
  material("purity", "Common", 40, 12, {
    status: "Blocked",
    reason: "NoFarmLocation",
  }),
  // Nothing missing: a stale plan entry is not shown.
  material("seal", "Common", 10, 0, plasmaPlan),
]
const spare = [
  { id: "auspex", label: "auspex", rarity: "Rare", spare: 7 },
] as PlanSpareUpgrade[]

describe("upgradeRowsByRarity", () => {
  it("Missing lists only what is still missing, with when the plan is done farming it", () => {
    expect(upgradeRowsByRarity("missing", upgrades, spare)).toEqual([
      {
        rarity: "Epic",
        rows: [
          {
            id: "plasma",
            label: "plasma",
            rarity: "Epic",
            count: 6,
            missing: undefined,
            plan: plasmaPlan,
            goalIds: ["g1"],
          },
        ],
      },
      {
        rarity: "Common",
        rows: [
          expect.objectContaining({
            id: "purity",
            count: 12,
            plan: { status: "Blocked", reason: "NoFarmLocation" },
          }),
        ],
      },
    ])
  })

  it("Required lists every needed upgrade, with how many are still missing", () => {
    const common = upgradeRowsByRarity("required", upgrades, spare).at(-1)
    expect(common?.rows).toEqual([
      expect.objectContaining({ id: "purity", count: 40, missing: 12 }),
      expect.objectContaining({
        id: "seal",
        count: 10,
        missing: 0,
        plan: undefined,
      }),
    ])
  })

  it("Spare lists the spare upgrades with no farming", () => {
    expect(upgradeRowsByRarity("spare", upgrades, spare)).toEqual([
      {
        rarity: "Rare",
        rows: [
          {
            id: "auspex",
            label: "auspex",
            rarity: "Rare",
            count: 7,
            goalIds: [],
          },
        ],
      },
    ])
  })
})

describe("insightsResourcePlan", () => {
  const upgrades = [
    material("plasma", "Rare", 10, 4, plasmaPlan),
    material("ceramite", "Common", 5, 5),
  ]

  it("is a farmed upgrade's plan, or null when the schedule never raids it", () => {
    expect(insightsResourcePlan("plasma", upgrades)).toBe(plasmaPlan)
    expect(insightsResourcePlan("ceramite", upgrades)).toBeNull()
  })

  it("is undefined for a resource that isn't a farmed upgrade", () => {
    expect(insightsResourcePlan("shard:unit-a", upgrades)).toBeUndefined()
  })
})
