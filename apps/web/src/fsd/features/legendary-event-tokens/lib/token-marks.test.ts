import { describe, expect, it } from "vitest"

import { gridStopTeam, tokenMarkIds, tokenMarkOutcome } from "./token-marks"

describe("tokenMarkIds", () => {
  it("marks every cleared cell Stop here", () => {
    expect(tokenMarkIds([0, 1, 4], "stopHere")).toEqual([0, 1, 4])
  })

  it("marks only the objective cells Maybe clear", () => {
    expect(tokenMarkIds([0, 1, 4], "maybeClear")).toEqual([1, 4])
  })

  it("marks defeat-all Maybe clear when the token clears no objective", () => {
    expect(tokenMarkIds([0], "maybeClear")).toEqual([0])
  })
})

describe("tokenMarkOutcome", () => {
  const teams = [
    { id: "melee", laneId: "alpha", objectiveIndexes: [0, 2] },
    { id: "ranged", laneId: "alpha", objectiveIndexes: [1] },
    { id: "psykers", laneId: "beta", objectiveIndexes: [0] },
  ]
  const depths: Record<string, number | null> = {
    melee: 8,
    ranged: 9,
    psykers: 12,
  }
  const outcome = (
    status: "maybeClear" | "stopHere",
    teamId: string,
    battleIndex: number,
    clearedIds: number[] = [0, 1],
    depthOf = (id: string) => depths[id] ?? null
  ) =>
    tokenMarkOutcome({
      status,
      teamId,
      laneId: "alpha",
      battleIndex,
      clearedIds,
      teams,
      depthOf,
    })

  it("Maybe clear only marks the cells and never changes the team's depth (LE audit 4, R4)", () => {
    expect(outcome("maybeClear", "melee", 13)).toEqual({
      depth: null,
      dropObjectives: [],
      markCells: true,
    })
  })

  it("Stop here ends the team before the battle and leaves the cells to a team that reaches it", () => {
    // Melee fell short on battle 6; Ranged reaches battle 9.
    expect(outcome("stopHere", "melee", 5)).toEqual({
      depth: 5,
      dropObjectives: [],
      markCells: false,
    })
  })

  it("Stop here marks the cells too when no other team of the lane reaches the battle", () => {
    // Battle 10: Ranged stops at 9 and Psykers are in another lane.
    expect(outcome("stopHere", "melee", 9)).toMatchObject({
      depth: 9,
      markCells: true,
    })
    expect(outcome("stopHere", "melee", 5, [0], () => null)).toMatchObject({
      depth: 5,
      markCells: true,
    })
  })

  it("Stop here on battle 1 drops the objectives the token was for (LE audit 4, R5)", () => {
    // Melee covers objective index 0 (cell 1); nobody else in Alpha covers it.
    expect(outcome("stopHere", "melee", 0, [0, 1])).toEqual({
      depth: null,
      dropObjectives: [0],
      markCells: true,
    })
    // Ranged covers index 1 (cell 2) and Melee reaches battle 1, but doesn't cover it either.
    expect(outcome("stopHere", "ranged", 0, [2])).toEqual({
      depth: null,
      dropObjectives: [1],
      markCells: true,
    })
  })

  it("Stop here on battle 1 leaves the cells to another team covering the objective", () => {
    const covering = [
      ...teams,
      { id: "backup", laneId: "alpha", objectiveIndexes: [0] },
    ]
    expect(
      tokenMarkOutcome({
        status: "stopHere",
        teamId: "melee",
        laneId: "alpha",
        battleIndex: 0,
        clearedIds: [1],
        teams: covering,
        depthOf: () => 5,
      })
    ).toEqual({ depth: null, dropObjectives: [0], markCells: false })
  })

  it("Stop here on a defeat-all-only battle 1 token marks it", () => {
    expect(outcome("stopHere", "melee", 0, [0])).toEqual({
      depth: null,
      dropObjectives: [],
      markCells: true,
    })
  })
})

describe("gridStopTeam", () => {
  const teams = [
    { id: "melee", laneId: "beta", objectiveIndexes: [0, 2] },
    { id: "psykers", laneId: "beta", objectiveIndexes: [1] },
    { id: "ranged", laneId: "beta", objectiveIndexes: [3] },
    { id: "gamma", laneId: "gamma", objectiveIndexes: [1] },
  ]
  const depths: Record<string, number> = {
    melee: 9,
    psykers: 12,
    ranged: 12,
    gamma: 14,
  }
  // Battle 11 won in sync, none of its objectives cleared.
  const won = [true, false, false, false, false, false]
  const pick = (
    tokens: { laneId: string; battleIndex: number; teamId: string }[],
    battleIndex = 10,
    cleared = won
  ) =>
    gridStopTeam({
      laneId: "beta",
      battleIndex,
      cleared,
      tokens,
      teams,
      depthOf: (id) => depths[id] ?? null,
    })

  it("picks the team the plan plays first on the battle", () => {
    expect(
      pick([
        { laneId: "beta", battleIndex: 9, teamId: "ranged" },
        { laneId: "beta", battleIndex: 10, teamId: "psykers" },
        { laneId: "beta", battleIndex: 10, teamId: "ranged" },
      ])
    ).toBe("psykers")
  })

  it("else the furthest-reaching team with something left there, the earlier on a tie", () => {
    expect(pick([])).toBe("psykers")
    // Psykers' objective is already cleared on battle 11: Ranged is next.
    expect(pick([], 10, [true, false, true, false, false, false])).toBe(
      "ranged"
    )
  })

  it("is null on battle 1 or when no team of the lane reaches the battle", () => {
    expect(pick([], 0)).toBeNull()
    expect(pick([], 12)).toBeNull()
  })
})
