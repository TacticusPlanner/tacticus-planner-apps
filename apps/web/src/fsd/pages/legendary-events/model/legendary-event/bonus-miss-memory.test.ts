// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"

import {
  bonusMissBattles,
  forgetBonusMiss,
  rememberBonusMiss,
} from "./bonus-miss-memory"

const EVENT = "astarLysander"

describe("bonus miss memory", () => {
  beforeEach(() => localStorage.clear())

  it("keeps each team's earliest missed battle in the run", () => {
    rememberBonusMiss(EVENT, {
      run: 2,
      laneId: "beta",
      battleIndex: 14,
      teamId: "psykers",
    })
    rememberBonusMiss(EVENT, {
      run: 2,
      laneId: "beta",
      battleIndex: 12,
      teamId: "psykers",
    })
    rememberBonusMiss(EVENT, {
      run: 1,
      laneId: "gamma",
      battleIndex: 3,
      teamId: "mech",
    })

    expect(bonusMissBattles(EVENT, 2)).toEqual(new Map([["psykers", 12]]))
    expect(bonusMissBattles(EVENT, 1)).toEqual(new Map([["mech", 3]]))
    expect(bonusMissBattles("other", 2)).toEqual(new Map())
  })

  it("forgets a miss on Undo", () => {
    const miss = { run: 2, laneId: "beta", battleIndex: 14, teamId: "psykers" }
    rememberBonusMiss(EVENT, miss)
    forgetBonusMiss(EVENT, miss)

    expect(bonusMissBattles(EVENT, 2)).toEqual(new Map())
    expect(localStorage.length).toBe(0)
  })
})
