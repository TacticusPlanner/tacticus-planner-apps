// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"

import {
  rememberMarkDepth,
  stoppedTeamBattles,
  takeMarkDepth,
} from "./token-action-memory"

const EVENT = "astarLysander"
const battle11 = { run: 2, laneId: "beta", battleIndex: 10 }

describe("token action memory", () => {
  beforeEach(() => localStorage.clear())

  it("Clear marks takes back only a Stop here that marked the battle (apps#1102)", () => {
    rememberMarkDepth(EVENT, {
      ...battle11,
      teamId: "psykers",
      depth: 10,
      previous: null,
      cellsMarked: false,
    })

    expect(takeMarkDepth(EVENT, battle11, { markedOnly: true })).toBeUndefined()
    // Undo still finds it.
    expect(takeMarkDepth(EVENT, battle11)).toMatchObject({ teamId: "psykers" })
    expect(takeMarkDepth(EVENT, battle11)).toBeUndefined()
  })

  it("lists a team stopped this run while its depth is still the one Stop here set", () => {
    rememberMarkDepth(EVENT, {
      ...battle11,
      teamId: "psykers",
      depth: 10,
      previous: null,
    })
    rememberMarkDepth(EVENT, {
      run: 2,
      laneId: "alpha",
      battleIndex: 5,
      teamId: "melee",
      depth: 5,
      previous: 8,
      cellsMarked: false,
    })
    rememberMarkDepth(EVENT, {
      ...battle11,
      run: 1,
      teamId: "ranged",
      depth: 10,
      previous: null,
    })
    const depths: Record<string, number> = { psykers: 10, melee: 7, ranged: 10 }

    // Melee's depth was changed by hand since; Ranged was stopped in another run.
    expect(
      stoppedTeamBattles(EVENT, 2, (teamId) => depths[teamId] ?? null)
    ).toEqual(new Map([["psykers", 10]]))
  })
})
