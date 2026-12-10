import { describe, expect, it } from "vitest"

import {
  battleWhatIfToggles,
  marksCounts,
  nextBattleMark,
  nextMark,
} from "./progress-sheet"

describe("progress sheet taps (feedback Dec 10)", () => {
  it("cycles a mark: none, Maybe clear, Stop here, none", () => {
    expect(nextMark(null)).toBe("maybeClear")
    expect(nextMark("maybeClear")).toBe("stopHere")
    expect(nextMark("stopHere")).toBeNull()
  })

  it("moves a battle on from its first open cell's mark", () => {
    const battle = { cleared: [true, false, true, false, false, false] }
    expect(nextBattleMark(battle, () => null)).toBe("maybeClear")
    expect(
      nextBattleMark(battle, (objectiveId) =>
        objectiveId === 1 ? "maybeClear" : null
      )
    ).toBe("stopHere")
  })

  it("ticks a battle's open cells, defeat-all first", () => {
    const battle = { cleared: [false, true, false, false, true, true] }
    expect(battleWhatIfToggles(battle, () => false)).toEqual([0, 2, 3])
    expect(
      battleWhatIfToggles(battle, (objectiveId) => objectiveId === 2)
    ).toEqual([0, 3])
  })

  it("clears a fully ticked battle through defeat-all, else cell by cell", () => {
    expect(
      battleWhatIfToggles({ cleared: [false, false, true] }, () => true)
    ).toEqual([0])
    // Won in sync: defeat-all is not open.
    expect(
      battleWhatIfToggles({ cleared: [true, false, false] }, () => true)
    ).toEqual([1, 2])
  })

  it("counts Maybe clear cells and battles with a Stop here", () => {
    const battles = [
      { index: 0, cleared: [true, false, false] },
      { index: 1, cleared: [false, false, false] },
      { index: 2, cleared: [false, false, false] },
    ]
    const marks: Record<string, "maybeClear" | "stopHere"> = {
      "0:1": "maybeClear",
      "0:2": "maybeClear",
      "1:0": "stopHere",
      "1:1": "stopHere",
      "2:2": "stopHere",
    }
    expect(
      marksCounts(
        battles,
        (battle, objective) => marks[`${battle}:${objective}`] ?? null
      )
    ).toEqual({ maybe: 2, stoppedBattles: 2 })
  })
})
