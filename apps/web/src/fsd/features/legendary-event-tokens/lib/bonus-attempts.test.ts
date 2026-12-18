import { describe, expect, it } from "vitest"

import { bonusAttempts } from "./bonus-attempts"
import { tokensPastDepth } from "./token-plan"
import { fiveTeam, mark, meleeTeam, workedLanes } from "./token-plan.fixtures"

// The worked Uthar Alpha example: battles 1 and 2 won in sync, so battle 3 is open. With both
// teams' depths at 2, battle 3 is past what either reaches.
const shallowLanes = () =>
  workedLanes({
    teams: [
      { ...fiveTeam, depth: 2 },
      { ...meleeTeam, depth: 2 },
    ],
  })

describe("tokensPastDepth", () => {
  it("lists each team on an open battle it doesn't reach", () => {
    const tokens = tokensPastDepth(shallowLanes())
    expect(
      tokens.map((token) => [token.teamId, token.battleIndex, token.clearedIds])
    ).toEqual([
      ["five", 2, [0, 1]],
      ["melee", 2, [0, 1, 4]],
    ])
    // Melee adds its Melee objective on top of Five's cells.
    const [five, melee] = tokens
    expect(melee?.points ?? 0).toBeGreaterThan(five?.points ?? 0)
  })

  it("skips battles a team reaches, closed battles and teams without a depth", () => {
    expect(tokensPastDepth(workedLanes())).toEqual([])
    expect(
      tokensPastDepth(workedLanes({ teams: [{ ...fiveTeam, depth: null }] }))
    ).toEqual([])
  })

  it("never tries past a Stop here on the battle's defeat-all", () => {
    const lanes = workedLanes({
      teams: [{ ...fiveTeam, depth: 2 }],
      annotations: [mark(2, 0, "stopHere")],
    })
    expect(tokensPastDepth(lanes)).toEqual([])
  })

  it("flags a token whose cells are marked Maybe clear", () => {
    const lanes = workedLanes({
      teams: [{ ...fiveTeam, depth: 2 }],
      annotations: [mark(2, 1, "maybeClear")],
    })
    expect(tokensPastDepth(lanes)[0]?.maybe).toBe(true)
  })
})

describe("bonusAttempts", () => {
  it("keeps one attempt per battle, the best by points × chance", () => {
    const chances: Record<string, number> = { five: 0.9, melee: 0.1 }
    const attempts = bonusAttempts({
      lanes: shallowLanes(),
      chanceOf: (teamId) => chances[teamId] ?? null,
    })
    expect(attempts).toHaveLength(1)
    expect(attempts[0]).toMatchObject({
      teamId: "five",
      battleIndex: 2,
      chance: 0.9,
    })
  })

  it("prefers more points when the chances are close", () => {
    const attempts = bonusAttempts({
      lanes: shallowLanes(),
      chanceOf: () => 0.3,
    })
    expect(attempts[0]?.teamId).toBe("melee")
  })

  it("ranks attempts without a chance after those with one", () => {
    const attempts = bonusAttempts({
      lanes: shallowLanes(),
      chanceOf: (teamId) => (teamId === "five" ? 0.05 : null),
    })
    expect(attempts[0]).toMatchObject({ teamId: "five", chance: 0.05 })
  })

  it("skips a team on a battle it already missed and later ones", () => {
    const attempts = bonusAttempts({
      lanes: shallowLanes(),
      chanceOf: () => 0.3,
      missedFrom: (teamId) => (teamId === "melee" ? 2 : null),
    })
    expect(attempts.map((attempt) => attempt.teamId)).toEqual(["five"])
    expect(
      bonusAttempts({
        lanes: shallowLanes(),
        chanceOf: () => 0.3,
        missedFrom: () => 2,
      })
    ).toEqual([])
  })
})
