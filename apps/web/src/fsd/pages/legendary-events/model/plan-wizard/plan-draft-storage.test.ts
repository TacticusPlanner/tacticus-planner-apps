// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import {
  clearPlanDraft,
  dropWrittenTeams,
  readPlanDraft,
  savePlanDraft,
} from "./plan-draft-storage"
import { NO_TEAM_ADJUSTMENTS } from "./plan-evaluator"
import type { DraftTeam } from "./plan-teams"

afterEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

const KEY = "tp.user.legendaryEvents.planWizardDrafts"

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
    ownUpgrades: [{ unitId: "bloodDante", rank: "Diamond1" as const }],
    skippedUnits: ["astarLysander"],
    leftCreated: true,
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

  it("keeps one draft per event: opening another event's wizard drops nothing", () => {
    savePlanDraft("astarLysander", draft)
    savePlanDraft("votanUthar", { step: "upgrades" })
    expect(readPlanDraft("votanUthar")).toMatchObject({
      dirty: false,
      target: null,
      ticks: null,
      step: "upgrades",
      visited: 1,
    })
    expect(readPlanDraft("astarLysander")).toMatchObject(draft)
    clearPlanDraft("votanUthar")
    expect(readPlanDraft("votanUthar")).toBeNull()
    expect(readPlanDraft("astarLysander")).toMatchObject(draft)
  })

  it("ignores a draft made with another account", () => {
    localStorage.setItem("tp.user.owner", "account-a")
    savePlanDraft("astarLysander", draft)
    localStorage.setItem("tp.user.owner", "account-b")
    expect(readPlanDraft("astarLysander")).toBeNull()
    savePlanDraft("astarLysander", { step: "target" })
    expect(readPlanDraft("astarLysander")?.dirty).toBe(false)
  })

  it("drops the team changes Create saved, keeping what the user took out of the suggestions", () => {
    savePlanDraft("astarLysander", {
      ...draft,
      adjustments: {
        ...draft.adjustments,
        removed: new Set(["alpha:x,y,z", "stored-2"]),
      },
      removedTeams: new Map([
        ...draft.removedTeams,
        ["stored-2", { team: { ...TEAM, storedId: "stored-2" }, name: "Old" }],
      ]),
    })
    dropWrittenTeams("astarLysander")
    const kept = readPlanDraft("astarLysander")!
    expect(kept.adjustments).toMatchObject({ replace: false, added: [] })
    expect(kept.adjustments.edited.size).toBe(0)
    expect(kept.adjustments.removed.has("alpha:x,y,z")).toBe(true)
    expect([...kept.removedTeams.keys()]).toEqual(["alpha:x,y,z"])
    expect(kept.ticks).toEqual(draft.ticks)
  })

  it("reads nothing for a cleared draft or bad JSON", () => {
    savePlanDraft("astarLysander", draft)
    clearPlanDraft("astarLysander")
    expect(readPlanDraft("astarLysander")).toBeNull()
    sessionStorage.setItem(KEY, "{")
    expect(readPlanDraft("astarLysander")).toBeNull()
    sessionStorage.setItem(
      KEY,
      JSON.stringify({
        owner: null,
        events: { astarLysander: { removedTeams: [1] } },
      })
    )
    expect(readPlanDraft("astarLysander")).toBeNull()
  })
})
