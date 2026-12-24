import { describe, expect, it, vi } from "vitest"

import { utharEvent } from "@/test/fixtures/legendary-events"

import {
  createStarterTeams,
  lanesWithoutStarter,
  starterTeamDraft,
  starterTeams,
} from "./starter-teams"

const suggestion = (depth: number, gainPoints: number) => ({
  objectiveIndexes: [0],
  memberUnitIds: ["a", "b", "c"],
  reserveUnitId: "d",
  coveredObjectiveIndexes: [3, 0],
  depth,
  gainPoints,
  tokensSaved: 0,
})
const ready = (...suggestions: ReturnType<typeof suggestion>[]) => ({
  kind: "ready" as const,
  suggestions,
})

describe("starter teams", () => {
  it("takes each lane's first proposal that earns points", () => {
    const teams = starterTeams({
      alpha: ready(suggestion(9, 900), suggestion(8, 800)),
      beta: ready(suggestion(4, 0), suggestion(3, 300)),
      gamma: ready(suggestion(0, 0)),
    })
    expect(
      teams.map(({ laneId, suggestion: { depth } }) => [laneId, depth])
    ).toEqual([
      ["alpha", 9],
      ["beta", 3],
    ])
    expect(lanesWithoutStarter(teams)).toEqual(["gamma"])
  })

  it("offers nothing without estimates", () => {
    const needs = { kind: "needsEstimates" as const }
    expect(starterTeams({ alpha: needs, beta: needs, gamma: needs })).toEqual(
      []
    )
  })

  it("drafts a team named by its objectives, following the clear estimate", () => {
    const team = { laneId: "alpha" as const, suggestion: suggestion(9, 900) }
    expect(
      starterTeamDraft(team, utharEvent.alpha, ({ name }) => name, "Team 1")
    ).toEqual({
      name: `Alpha · ${[0, 3]
        .map(
          (index) =>
            utharEvent.alpha.unitsRestrictions.find(
              (objective) => objective.index === index
            )?.name
        )
        .join(" · ")}`,
      memberUnitIds: ["a", "b", "c"],
      reserveUnitId: "d",
      objectiveIndexes: [3, 0],
      expectedBattleClears: null,
    })
  })

  it("creates every team as a first suggestion and says which lanes failed", async () => {
    const teams = starterTeams({
      alpha: ready(suggestion(9, 900)),
      beta: ready(suggestion(5, 500)),
      gamma: ready(),
    })
    const createTeam = vi
      .fn()
      .mockResolvedValueOnce("saved")
      .mockResolvedValueOnce("error")
    const outcome = await createStarterTeams(teams, createTeam, (team) =>
      starterTeamDraft(team, utharEvent[team.laneId], () => "x", "Team 1")
    )
    expect(outcome).toEqual({ saved: 1, failed: ["beta"] })
    expect(createTeam).toHaveBeenCalledTimes(2)
    expect(createTeam).toHaveBeenNthCalledWith(
      1,
      "alpha",
      expect.objectContaining({ memberUnitIds: ["a", "b", "c"] }),
      { estimate: 9, fromEstimate: true },
      { source: "suggestion", suggestionRank: 1 }
    )
  })
})
