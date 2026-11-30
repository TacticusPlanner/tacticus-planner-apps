import { describe, expect, it } from "vitest"

import {
  RELIC_GROUP,
  compareItemRarityGroups,
  itemRarityGroup,
  rarityGroupIconRarity,
} from "./item-rarity-group"

describe("item rarity groups", () => {
  it("puts relics in their own group, whatever their rarity", () => {
    expect(itemRarityGroup({ rarity: "Mythic", isRelic: true })).toBe(
      RELIC_GROUP
    )
    expect(itemRarityGroup({ rarity: "Legendary", isRelic: true })).toBe(
      RELIC_GROUP
    )
    expect(itemRarityGroup({ rarity: "Epic", isRelic: false })).toBe("Epic")
  })

  it("orders relics above Mythic, then the highest rarity first", () => {
    expect(
      ["Rare", "Mythic", RELIC_GROUP, "Legendary"].toSorted(
        compareItemRarityGroups
      )
    ).toEqual([RELIC_GROUP, "Mythic", "Legendary", "Rare"])
  })

  it("heads the relic group with the Mythic icon", () => {
    expect(rarityGroupIconRarity(RELIC_GROUP)).toBe("Mythic")
    expect(rarityGroupIconRarity("Epic")).toBe("Epic")
  })
})
