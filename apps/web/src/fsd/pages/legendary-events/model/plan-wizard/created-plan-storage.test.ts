// @vitest-environment jsdom
import { describe, expect, it } from "vitest"

import { safeStorage, storageKeys } from "@/shared/lib"

import {
  clearCreatedPlan,
  readCreatedPlan,
  saveCreatedPlan,
} from "./created-plan-storage"
import { planInputs } from "./plan.fixtures"

const { roster } = planInputs()
const PLAN = {
  target: "fiveStars",
  horizon: 3,
  upgrades: [{ unitId: "ultraCalgar", rank: "Gold2", own: false }],
  removedTeams: ["alpha:a,b,c"],
} as const

describe("created plan", () => {
  it("is read back per event while the roster is the same, in any order", () => {
    saveCreatedPlan("uthar", roster, PLAN)
    saveCreatedPlan("bile", roster, { ...PLAN, horizon: 2 })
    expect(readCreatedPlan("uthar", roster.toReversed())).toEqual(PLAN)
    expect(readCreatedPlan("bile", roster)?.horizon).toBe(2)
    expect(readCreatedPlan("lysander", roster)).toBeNull()
  })

  it("is gone after Start over, for its event only", () => {
    saveCreatedPlan("uthar", roster, PLAN)
    saveCreatedPlan("bile", roster, PLAN)
    clearCreatedPlan("uthar")
    expect(readCreatedPlan("uthar", roster)).toBeNull()
    expect(readCreatedPlan("bile", roster)).toEqual(PLAN)
  })

  it("is ignored once a unit has moved on", () => {
    saveCreatedPlan("uthar", roster, PLAN)
    const [first, ...rest] = roster
    expect(
      readCreatedPlan("uthar", [{ ...first!, rank: "Gold2" }, ...rest])
    ).toBeNull()
  })

  it("ignores what it cannot read", () => {
    safeStorage.set(storageKeys.userLegendaryEventCreatedPlans, "{")
    expect(readCreatedPlan("uthar", roster)).toBeNull()
    saveCreatedPlan("uthar", roster, {
      ...PLAN,
      upgrades: [
        { unitId: "ultraCalgar", rank: "Rust" as "Gold2", own: false },
      ],
    })
    expect(readCreatedPlan("uthar", roster)).toBeNull()
  })
})
