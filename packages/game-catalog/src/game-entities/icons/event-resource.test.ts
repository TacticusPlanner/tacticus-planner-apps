import { describe, expect, it } from "vitest"

import {
  chestIcon,
  heroReleaseChestIcon,
  battleDifficultyIcon,
  heroReleaseCurrencyIcon,
  heroReleaseEventResourceIcon,
  legendaryEventCurrencyIcon,
  legendaryEventResourceIcon,
  guildRaidChestTier,
} from "./event-resource"

const base = "/game_catalog/datamines"

describe("legendaryEventResourceIcon", () => {
  it("uses the game's event glyphs", () => {
    expect(legendaryEventResourceIcon("points")).toBe(
      `${base}/fonts/lhe_points.webp`
    )
    expect(legendaryEventResourceIcon("tokens")).toBe(
      `${base}/fonts/lhe_tokens.webp`
    )
  })

  it("uses the game's Legendary Event shards resource icon", () => {
    expect(legendaryEventResourceIcon("shards")).toBe(
      `${base}/atlases/ui_icon_resource_le_shards.webp`
    )
  })
})

describe("legendaryEventCurrencyIcon", () => {
  it("uses the featured faction's event currency", () => {
    expect(legendaryEventCurrencyIcon("Tau")).toBe(
      `${base}/fonts/Hre_Currency_Tau.webp`
    )
  })

  it("uses the Oath seal for the Adeptus Astartes, not the requisition scroll", () => {
    expect(legendaryEventCurrencyIcon("AdeptusAstartes")).toBe(
      `${base}/liveevents/ui_icon_resource_event_currency_may_2026.webp`
    )
  })

  it("has no icon for a faction the datamine has none for", () => {
    expect(legendaryEventCurrencyIcon("Custodes")).toBeUndefined()
    expect(legendaryEventCurrencyIcon(undefined)).toBeUndefined()
  })
})

describe("heroReleaseEventResourceIcon", () => {
  it("uses the game's event glyphs", () => {
    expect(heroReleaseEventResourceIcon("points")).toBe(
      `${base}/fonts/hre_points.webp`
    )
    expect(heroReleaseEventResourceIcon("shards")).toBe(
      `${base}/fonts/hre_shards.webp`
    )
  })
})

describe("battleDifficultyIcon", () => {
  it("uses the game's skull glyph", () => {
    expect(battleDifficultyIcon()).toBe(`${base}/fonts/difficulty.webp`)
  })
})

describe("heroReleaseCurrencyIcon", () => {
  it("picks the featured faction's currency", () => {
    expect(heroReleaseCurrencyIcon("Orks")).toBe(
      `${base}/fonts/Hre_Currency_Orks.webp`
    )
    expect(heroReleaseCurrencyIcon("EmperorsChildren")).toBe(
      `${base}/fonts/Hre_Currency_EmpChi.webp`
    )
  })

  it("uses the Oath seal for the Adeptus Astartes", () => {
    expect(heroReleaseCurrencyIcon("AdeptusAstartes")).toBe(
      `${base}/liveevents/ui_icon_resource_event_currency_may_2026.webp`
    )
  })

  it("is undefined for a faction without a glyph", () => {
    expect(heroReleaseCurrencyIcon("Custodes")).toBeUndefined()
  })
})

describe("heroReleaseChestIcon", () => {
  it("picks the featured faction's chest", () => {
    expect(heroReleaseChestIcon("TheLostAndTheDamned")).toBe(
      `${base}/chests/ui_icon_chest_hre_losta.webp`
    )
  })

  it("falls back to the generic event chest", () => {
    expect(heroReleaseChestIcon("Objects")).toBe(
      `${base}/chests/ui_icon_chest_hre_mythic.webp`
    )
    expect(heroReleaseChestIcon(undefined)).toBe(
      `${base}/chests/ui_icon_chest_hre_mythic.webp`
    )
  })
})

describe("chestIcon", () => {
  it("is the tier's chest", () => {
    expect(chestIcon("diamond")).toBe(
      `${base}/chests/ui_icon_chest_diamond.webp`
    )
  })
})

describe("guildRaidChestTier", () => {
  it("maps a boss rarity to its chest tier", () => {
    expect(guildRaidChestTier("chest_guildboss_defeated_2_legendary")).toBe(
      "diamond"
    )
    expect(guildRaidChestTier("chest_guildboss_defeated_common")).toBe("wood")
    expect(guildRaidChestTier("chest-0")).toBeUndefined()
  })
})
