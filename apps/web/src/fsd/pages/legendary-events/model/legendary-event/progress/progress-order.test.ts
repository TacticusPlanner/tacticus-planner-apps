import { describe, expect, it } from "vitest"

import { splitLeadingCleared } from "./progress-order"

const battles = (complete: boolean[]) =>
  complete.map((value, index) => ({ index, complete: value }))

describe("splitLeadingCleared", () => {
  it("folds the cleared battles from battle 1 and keeps the rest in battle order", () => {
    const { leading, rest } = splitLeadingCleared(
      battles([true, true, false, true, false])
    )
    expect(leading.map((battle) => battle.index)).toStrictEqual([0, 1])
    // A later cleared battle stays in place, so the lane reads 1 → last.
    expect(rest.map((battle) => battle.index)).toStrictEqual([2, 3, 4])
  })

  it("folds nothing when battle 1 is open, and everything when all are cleared", () => {
    expect(splitLeadingCleared(battles([false, true])).leading).toHaveLength(0)
    expect(splitLeadingCleared(battles([true, true])).rest).toHaveLength(0)
  })
})
