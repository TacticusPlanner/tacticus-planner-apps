import { describe, expect, it } from "vitest"

import { DEFAULT_UNIT_TILE_VIEW } from "@/entities/legendary-event"
import type { PlanningSettings } from "@/entities/planning-setting"

import {
  relicAmong,
  unitTileViewOf,
  withUnitTileSetting,
} from "./unit-tile-preferences"

const settings = (
  preferences: PlanningSettings["preferences"]
): PlanningSettings => ({
  dailyEnergy: 288,
  xpBookRarity: "Legendary",
  preferences,
  revision: 3,
})

describe("unitTileViewOf", () => {
  it("shows every part when no tile preference is on", () => {
    expect(unitTileViewOf(settings(["GuildRaidHideReadiness"]))).toEqual(
      DEFAULT_UNIT_TILE_VIEW
    )
  })

  it("hides each part whose flag is on", () => {
    expect(
      unitTileViewOf(
        settings([
          "LegendaryEventTileHideName",
          "LegendaryEventTileHideRankShading",
          "LegendaryEventTileHideRelic",
        ])
      )
    ).toEqual({
      ...DEFAULT_UNIT_TILE_VIEW,
      name: false,
      rankShading: false,
      relic: false,
    })
  })

  it("reads both portrait and name hidden as the portrait shown", () => {
    const view = unitTileViewOf(
      settings(["LegendaryEventTileHidePortrait", "LegendaryEventTileHideName"])
    )
    expect([view.portrait, view.name]).toEqual([true, false])
  })
})

describe("withUnitTileSetting", () => {
  it("turns one part's flag on or off and keeps every other preference", () => {
    const hidden = withUnitTileSetting(
      settings(["LegendaryEventSkipDailyAds"]),
      "activeAbility",
      false
    )
    expect(hidden).toMatchObject({ revision: 3, dailyEnergy: 288 })
    expect(hidden.preferences).toEqual([
      "LegendaryEventSkipDailyAds",
      "LegendaryEventTileHideActiveAbility",
    ])
    expect(
      withUnitTileSetting(hidden, "activeAbility", true).preferences
    ).toEqual(["LegendaryEventSkipDailyAds"])
  })

  it("shows the portrait again when the name is hidden with it", () => {
    const next = withUnitTileSetting(
      settings(["LegendaryEventTileHidePortrait"]),
      "name",
      false
    )
    expect(next.preferences).toEqual(["LegendaryEventTileHideName"])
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
