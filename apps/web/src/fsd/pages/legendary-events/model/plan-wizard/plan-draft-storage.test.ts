// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import {
  clearPlanDraft,
  readPlanDraft,
  savePlanDraft,
} from "./plan-draft-storage"
import { NO_TEAM_ADJUSTMENTS } from "./plan-evaluator"
import type { DraftTeam } from "./plan-teams"

afterEach(() => clearPlanDraft())

const TEAM: DraftTeam = {
  key: "added:2",
  laneId: "alpha",
  storedId: null,
  name: "Mine",
  memberUnitIds: ["a", "b", "c"],
  reserveUnitId: null,
  objectiveIndexes: [0],
  depthByRun: {},
  edited: false,
}

describe("plan draft storage", () => {
  const draft = {
    dirty: true,
    target: "fiveStars" as const,
    horizon: 2 as const,
    ticks: ["snotflogga:D3"],
    seen: new Set(["snotflogga:D3", "ragnar:G1"]),
    economy: { runs: [], showPaidOptions: false },
    planAnyway: true,
    adjustments: {
      replace: true,
      removed: new Set(["alpha:x,y,z"]),
      edited: new Map([["stored", { ...TEAM, key: "stored" }]]),
      added: [TEAM],
    },
    removedTeams: new Map([["alpha:x,y,z", { team: TEAM, name: "Melee" }]]),
    skippedSwaps: new Set(["stored"]),
  }

  it("keeps the whole draft, team edits included, across a reload", () => {
    savePlanDraft("astarLysander", draft)
    expect(readPlanDraft("astarLysander")).toEqual({
      ...draft,
      eventId: "astarLysander",
      step: "target",
      visited: 0,
    })
  })

  it("saves the step without touching the draft", () => {
    savePlanDraft("astarLysander", draft)
    savePlanDraft("astarLysander", { step: "teams", visited: 3 })
    expect(readPlanDraft("astarLysander")).toMatchObject({
      target: "fiveStars",
      step: "teams",
      visited: 3,
    })
  })

  it("reads a draft without team edits with the shared default", () => {
    savePlanDraft("astarLysander", {
      target: "fiveStars",
      adjustments: NO_TEAM_ADJUSTMENTS,
    })
    expect(readPlanDraft("astarLysander")?.adjustments).toBe(
      NO_TEAM_ADJUSTMENTS
    )
  })

  it("starts over for another event", () => {
    savePlanDraft("astarLysander", draft)
    savePlanDraft("votanUthar", { step: "upgrades" })
    expect(readPlanDraft("votanUthar")).toMatchObject({
      dirty: false,
      target: null,
      ticks: null,
      step: "upgrades",
      visited: 1,
    })
    expect(readPlanDraft("astarLysander")).toBeNull()
  })

  it("reads nothing for a cleared draft or bad JSON", () => {
    savePlanDraft("astarLysander", draft)
    clearPlanDraft()
    expect(readPlanDraft("astarLysander")).toBeNull()
    sessionStorage.setItem("tp.legendaryEvents.planWizardDraft", "{")
    expect(readPlanDraft("astarLysander")).toBeNull()
    sessionStorage.setItem(
      "tp.legendaryEvents.planWizardDraft",
      JSON.stringify({ eventId: "astarLysander", removedTeams: [1] })
    )
    expect(readPlanDraft("astarLysander")).toBeNull()
  })
})
