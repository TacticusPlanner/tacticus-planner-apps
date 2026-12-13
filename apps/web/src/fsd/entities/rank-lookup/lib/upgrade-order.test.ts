import { describe, expect, it } from "vitest"

import {
  compareUpgradeOrder,
  isPlaceholderUpgrade,
  isUpgradeStat,
} from "./upgrade-order"

describe("upgrade order", () => {
  it("puts higher rarity, then Health, Damage, Armour, then basic first", () => {
    const upgrades = [
      { id: "a", rarity: "Common", stat: "Armour", crafted: false },
      { id: "b", rarity: "Rare", stat: "Armour", crafted: true },
      { id: "c", rarity: "Rare", stat: "Armour", crafted: false },
      { id: "d", rarity: "Rare", stat: "Health", crafted: true },
      { id: "e", rarity: "Rare", stat: "Other", crafted: false },
    ] as const
    expect(upgrades.toSorted(compareUpgradeOrder).map((u) => u.id)).toEqual([
      "d",
      "c",
      "b",
      "e",
      "a",
    ])
  })

  it("knows the stats and the placeholder materials", () => {
    expect(isUpgradeStat("Damage")).toBe(true)
    expect(isUpgradeStat("Speed")).toBe(false)
    expect(isPlaceholderUpgrade({ label: "Coming soon" })).toBe(true)
    expect(isPlaceholderUpgrade({ label: "Bolt" })).toBe(false)
  })
})
