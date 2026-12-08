import { describe, expect, it } from "vitest"

import {
  groupTokenBattleRuns,
  hasFoldedBattleRuns,
  hasMultiRowGroups,
  teamNameShowsLane,
  tokenGroupSummary,
} from "./token-battle-runs"
import type { PlannedToken } from "./token-plan"

function token(
  battleIndex: number,
  overrides: Partial<PlannedToken> = {}
): PlannedToken {
  return {
    laneId: "alpha",
    battleIndex,
    teamId: "melee",
    teamName: "Melee",
    clearedIds: [0, 1],
    points: 100,
    runningPoints: 0,
    maybe: false,
    playableNow: true,
    ...overrides,
  }
}

describe("groupTokenBattleRuns", () => {
  it("folds consecutive battles clearing the same cells into one run", () => {
    const runs = groupTokenBattleRuns([token(0), token(1), token(2)], 4)
    expect(runs).toHaveLength(1)
    expect(runs[0]?.start).toBe(4)
    expect(runs[0]?.tokens.map((entry) => entry.battleIndex)).toEqual([0, 1, 2])
  })

  it("starts a new run on other cells, a skipped battle or another lane", () => {
    const runs = groupTokenBattleRuns(
      [
        token(0),
        token(1, { clearedIds: [0] }),
        token(3, { clearedIds: [0] }),
        token(4, { clearedIds: [0], laneId: "beta" }),
      ],
      0
    )
    expect(runs.map((run) => [run.start, run.tokens.length])).toEqual([
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ])
  })

  it("keeps a replayed battle apart", () => {
    const runs = groupTokenBattleRuns([token(2), token(2)], 0)
    expect(runs).toHaveLength(2)
  })
})

describe("hasFoldedBattleRuns", () => {
  it("is true when a slice holds several battles of one run", () => {
    expect(
      hasFoldedBattleRuns([token(0), token(1)], [{ start: 0, count: 2 }])
    ).toBe(true)
  })

  it("is false when every row is a single battle", () => {
    const tokens = [token(0), token(2), token(3, { teamId: "ranged" })]
    expect(hasFoldedBattleRuns(tokens, [{ start: 0, count: 3 }])).toBe(false)
  })

  it("does not fold across slice boundaries", () => {
    const tokens = [token(0), token(1)]
    expect(
      hasFoldedBattleRuns(tokens, [
        { start: 0, count: 1 },
        { start: 1, count: 1 },
      ])
    ).toBe(false)
  })
})

describe("team group summaries (LE audit 4, W5)", () => {
  it("sums a group's tokens, points and battle span", () => {
    expect(
      tokenGroupSummary([
        token(2, { points: 50, runningPoints: 50 }),
        token(3, { points: 70, runningPoints: 120, clearedIds: [0] }),
        token(0, { points: 30, runningPoints: 150 }),
      ])
    ).toEqual({
      count: 3,
      firstBattle: 1,
      lastBattle: 4,
      points: 150,
      running: 150,
    })
    expect(tokenGroupSummary([])).toBeNull()
  })

  it("finds groups playing more than one row", () => {
    const folded = [token(0), token(1)]
    expect(hasMultiRowGroups(folded, [{ start: 0, count: 2 }])).toBe(false)
    const split = [token(0), token(1, { clearedIds: [0] })]
    expect(hasMultiRowGroups(split, [{ start: 0, count: 2 }])).toBe(true)
  })

  it("knows when a team's name already says its lane", () => {
    expect(teamNameShowsLane("Alpha · Flying", "Alpha")).toBe(true)
    expect(teamNameShowsLane("my melee", "Alpha")).toBe(false)
  })
})
