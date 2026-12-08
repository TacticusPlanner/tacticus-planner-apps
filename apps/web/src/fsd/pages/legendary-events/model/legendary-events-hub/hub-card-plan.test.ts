import { describe, expect, it } from "vitest"

import {
  hubCardPlan,
  hubCardTeamCount,
} from "./legendary-events-hub.view-model"

describe("hubCardPlan", () => {
  it("names the first linked project and the team count once planned", () => {
    expect(
      hubCardPlan({ teams: 11, projects: ["Lysander"], prompt: true })
    ).toEqual({ kind: "planned", project: "Lysander", teams: 11 })
    expect(hubCardPlan({ teams: 3, projects: [], prompt: false })).toEqual({
      kind: "planned",
      project: null,
      teams: 3,
    })
  })

  it("invites a plan only on the next event to plan", () => {
    expect(hubCardPlan({ teams: 0, projects: [], prompt: true })).toEqual({
      kind: "prompt",
    })
    expect(hubCardPlan({ teams: 0, projects: [], prompt: false })).toEqual({
      kind: "none",
    })
  })

  it("says nothing while the plan or the projects are unknown", () => {
    expect(
      hubCardPlan({ teams: undefined, projects: [], prompt: true })
    ).toEqual({ kind: "none" })
    expect(
      hubCardPlan({ teams: 2, projects: undefined, prompt: true })
    ).toEqual({ kind: "none" })
  })
})

describe("hubCardTeamCount", () => {
  const plans = [
    { eventId: "astarLysander", teams: [1, 2, 3] },
    { eventId: "tauFarsight", teams: [] },
  ]

  it("counts the event's stored plan's teams, 0 without a plan", () => {
    expect(hubCardTeamCount(plans, "astarLysander")).toBe(3)
    expect(hubCardTeamCount(plans, "tauFarsight")).toBe(0)
    expect(hubCardTeamCount(plans, "votanUthar")).toBe(0)
  })

  it("is unknown while the plans are", () => {
    expect(hubCardTeamCount(undefined, "astarLysander")).toBeUndefined()
  })
})
