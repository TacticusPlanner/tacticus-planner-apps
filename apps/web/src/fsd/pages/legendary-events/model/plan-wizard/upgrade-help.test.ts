import { describe, expect, it } from "vitest"

import type { PlanInputs } from "./plan-inputs"
import type { DraftTeam } from "./plan-teams"
import { upgradeHelp } from "./upgrade-help"

const lane = (laneId: "alpha" | "beta", points: number[]) =>
  ({
    laneId,
    model: {
      objectives: points.map((value, index) => ({ index, points: value })),
    },
  }) as unknown as PlanInputs["lanes"][number]
const LANES = [lane("alpha", [50, 100]), lane("beta", [60, 30])]

const team = (
  laneId: "alpha" | "beta",
  objectiveIndexes: number[],
  depth: number,
  memberUnitIds = ["dante"]
): DraftTeam => ({
  key: `${laneId}:${objectiveIndexes.join()}`,
  laneId,
  storedId: null,
  name: "",
  memberUnitIds,
  reserveUnitId: null,
  objectiveIndexes,
  depthByRun: { 3: depth },
  edited: false,
})

const help = (before: DraftTeam[], after: DraftTeam[]) =>
  upgradeHelp({ lanes: LANES, before, after, unitId: "dante", run: 3 })

describe("upgradeHelp", () => {
  it("lists the objectives that reach further by lane, and the one that gains most", () => {
    expect(
      help(
        [team("alpha", [0, 1], 8), team("beta", [0], 11)],
        [team("alpha", [0, 1], 9), team("beta", [0, 1], 13)]
      )
    ).toEqual({
      lanes: [
        { laneId: "alpha", objectiveIndexes: [0, 1] },
        { laneId: "beta", objectiveIndexes: [0, 1] },
      ],
      // Beta 1 goes from nothing to 13 battles of 30 points, more than 2 battles of 60.
      most: { laneId: "beta", objectiveIndex: 1, fromBattle: 0, toBattle: 13 },
    })
  })

  it("counts an objective's deepest team, so a shallower one gaining is no help", () => {
    const deep = team("beta", [0], 12, ["calgar"])
    expect(
      help([deep, team("beta", [0, 1], 5)], [deep, team("beta", [0, 1], 7)])
    ).toEqual({
      lanes: [{ laneId: "beta", objectiveIndexes: [1] }],
      most: { laneId: "beta", objectiveIndex: 1, fromBattle: 5, toBattle: 7 },
    })
  })

  it("names what the unit's teams play when no objective reaches further", () => {
    const teams = [team("alpha", [1], 9, ["calgar"]), team("beta", [0], 9)]
    expect(help(teams, teams)).toEqual({
      lanes: [{ laneId: "beta", objectiveIndexes: [0] }],
      most: null,
    })
  })
})
