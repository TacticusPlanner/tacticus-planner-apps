import { describe, expect, it } from "vitest"

import { DEFAULT_UNIT_TILE_VIEW } from "@/entities/legendary-event"
import { defaultGuildRaidTokensView } from "@/entities/planning-setting"
import type { PlanningSettings } from "@/entities/planning-setting"

import {
  relicAmong,
  unitTileViewOf,
  withUnitTileSetting,
} from "./unit-tile-preferences"

const settings = (
  legendaryEventTileHidden: PlanningSettings["legendaryEventTileHidden"],
  preferences: PlanningSettings["preferences"] = []
): PlanningSettings => ({
  dailyEnergy: 288,
  xpBookRarity: "Legendary",
  preferences,
  revision: 3,
  legendaryEventTileHidden,
  guildRaidTokens: defaultGuildRaidTokensView,
})

describe("unitTileViewOf", () => {
  it("shows every part when no tile part is hidden", () => {
    expect(unitTileViewOf(settings([], ["GuildRaidHideReadiness"]))).toEqual(
      DEFAULT_UNIT_TILE_VIEW
    )
  })

  it("shows every part for a cached read without tile parts", () => {
    expect(unitTileViewOf({})).toEqual(DEFAULT_UNIT_TILE_VIEW)
  })

  it("hides each listed part", () => {
    expect(unitTileViewOf(settings(["Name", "RankShading", "Relic"]))).toEqual({
      ...DEFAULT_UNIT_TILE_VIEW,
      name: false,
      rankShading: false,
      relic: false,
    })
  })

  it("reads both portrait and name hidden as the portrait shown", () => {
    const view = unitTileViewOf(settings(["Portrait", "Name"]))
    expect([view.portrait, view.name]).toEqual([true, false])
  })
})

describe("withUnitTileSetting", () => {
  it("hides or shows one part and keeps every other setting", () => {
    const hidden = withUnitTileSetting(
      settings([], ["LegendaryEventSkipDailyAds"]),
      "activeAbility",
      false
    )
    expect(hidden).toMatchObject({
      revision: 3,
      dailyEnergy: 288,
      preferences: ["LegendaryEventSkipDailyAds"],
    })
    expect(hidden.legendaryEventTileHidden).toEqual(["ActiveAbility"])
    expect(
      withUnitTileSetting(hidden, "activeAbility", true)
        .legendaryEventTileHidden
    ).toEqual([])
  })

  it("shows the portrait again when the name is hidden with it", () => {
    const next = withUnitTileSetting(settings(["Portrait"]), "name", false)
    expect(next.legendaryEventTileHidden).toEqual(["Name"])
  })
})

describe("relicAmong", () => {
  const catalog = new Map([
    ["ring", { id: "ring", isRelic: false, rarity: "Epic" as const }],
    ["relic", { id: "relic", isRelic: true, rarity: "Legendary" as const }],
  ])

  it("finds the relic among the equipped ids", () => {
    expect(relicAmong(catalog, ["ring", "relic"])).toEqual({
      id: "relic",
      rarity: "Legendary",
    })
  })

  it("finds none without an equipped relic or for unknown ids", () => {
    expect(relicAmong(catalog, ["ring", "unknown"])).toBeUndefined()
  })
})
