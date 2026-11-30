import { describe, expect, it } from "vitest"

import { testItem } from "./items-fixtures"
import { defenceLean, defenceStatAt } from "./defence-lean"

const standing = (health: number, armour: number) => ({
  health: { below: health, above: 100 - health },
  armour: { below: armour, above: 100 - armour },
})

describe("defenceLean", () => {
  it("favours the stat in the bottom half that sits clearly below the other", () => {
    expect(defenceLean(standing(90, 10))).toEqual({
      stat: "armour",
      above: 90,
    })
    expect(defenceLean(standing(20, 31))).toEqual({
      stat: "health",
      above: 80,
    })
  })

  it("has no lean when both are high, both are close, or there is no standing", () => {
    expect(defenceLean(standing(95, 60))).toBeUndefined()
    expect(defenceLean(standing(20, 25))).toBeUndefined()
    expect(defenceLean(undefined)).toBeUndefined()
  })
})

describe("defenceStatAt", () => {
  it("reads the item's Armour or Health at a level, 0 when it has none", () => {
    const item = {
      ...testItem("defensive", { type: "I_Defensive" }),
      levels: [
        { stats: { armor: 10 } as Record<string, number> },
        { stats: { armor: 20, hp: 50 } },
      ],
    }
    expect(defenceStatAt(item, 2, "armour")).toBe(20)
    expect(defenceStatAt(item, 2, "health")).toBe(50)
    expect(defenceStatAt(item, 1, "health")).toBe(0)
  })
})
