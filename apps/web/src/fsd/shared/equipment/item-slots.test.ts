import { describe, expect, it } from "vitest"

import { ITEM_SLOT_TYPES, itemSlotRank } from "./item-slots"

describe("itemSlotRank", () => {
  it("lists the slot types in the game's order", () => {
    expect(
      ITEM_SLOT_TYPES.toSorted((a, b) => itemSlotRank(a) - itemSlotRank(b))
    ).toEqual([
      "I_Crit",
      "I_Block",
      "I_Defensive",
      "I_Booster_Crit",
      "I_Booster_Block",
    ])
  })

  it("puts an unknown type last", () => {
    expect(itemSlotRank("I_New")).toBeGreaterThan(
      itemSlotRank("I_Booster_Block")
    )
  })
})
