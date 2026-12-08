import { describe, expect, it } from "vitest"

import {
  abilityBadgeIcon,
  allianceOrbIcon,
  forgeBadgeIcon,
  gameModeTokenIcon,
  goldIcon,
  guildXpIcon,
  mythicSalvageIcon,
  salvageIcon,
  energyIcon,
  onslaughtTokenIcon,
  mowComponentIcon,
  orbAllianceIcon,
  orbIcon,
  xpBookIcon,
  requisitionOrderIcon,
  resetStoneIcon,
} from "./resource"

describe("goal resource icons", () => {
  it("maps ids to shipped assets", () => {
    expect(
      abilityBadgeIcon("Epic", "Xenos").layers.map((layer) => layer.src)
    ).toEqual([
      "/game_catalog/datamines/atlases/ui_ability_badges_epic.webp",
      "/game_catalog/datamines/atlases/ui_ability_badges_xenos.webp",
    ])
    expect(forgeBadgeIcon("Mythic")).toBe(
      "/game_catalog/datamines/atlases/ui_forge_badges_mythic.webp"
    )
    expect(orbIcon("Rare")).toBe(
      "/game_catalog/datamines/atlases/ui_hero_ascension_orbs_rare.webp"
    )
    expect(xpBookIcon("Legendary")).toBe(
      "/game_catalog/datamines/atlases/ui_icon_consumable_xp_book_4.webp"
    )
    expect(requisitionOrderIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_summoning_token.webp"
    )
    expect(requisitionOrderIcon(true)).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_summoning_special.webp"
    )
    expect(resetStoneIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_unit_reset_token_medium.webp"
    )
    expect(goldIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_coin_small.webp"
    )
    expect(guildXpIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_score_guild_xp_medium.webp"
    )
    expect(salvageIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_salvage.webp"
    )
    expect(mythicSalvageIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_mythic_salvage.webp"
    )
    expect(mowComponentIcon("Imperial")).toBe(
      "/game_catalog/datamines/atlases/ui_machines_of_war_tokens_imperial.webp"
    )
    expect(orbAllianceIcon("Chaos")).toBe(
      "/game_catalog/datamines/atlases/ui_hero_ascension_orbs_chaos.webp"
    )
    expect(allianceOrbIcon("Mythic", "Imperial")).toEqual({
      layers: [
        {
          src: "/game_catalog/datamines/atlases/ui_hero_ascension_orbs_mythic.webp",
          left: 0,
          top: 0,
          width: 100,
          height: 100,
        },
        {
          src: "/game_catalog/datamines/atlases/ui_hero_ascension_orbs_imperial.webp",
          left: 21.4,
          top: 21.4,
          width: 57.2,
          height: 57.2,
        },
      ],
    })
    expect(energyIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_stamina_small.webp"
    )
    expect(onslaughtTokenIcon()).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_token_battle_waves.webp"
    )
  })
})

describe("abilityBadgeIcon", () => {
  it("places the alliance emblem inside the rarity frame's square box", () => {
    for (const rarity of [
      "Common",
      "Uncommon",
      "Rare",
      "Epic",
      "Legendary",
      "Mythic",
    ] as const) {
      const [frame, emblem] = abilityBadgeIcon(rarity, "Chaos").layers
      for (const layer of [frame!, emblem!]) {
        expect(layer.left + layer.width).toBeLessThanOrEqual(100)
        expect(layer.top + layer.height).toBeLessThanOrEqual(100)
      }
      expect(emblem!.left).toBeGreaterThan(frame!.left)
      expect(emblem!.top).toBeGreaterThan(frame!.top)
    }
  })
})

describe("gameModeTokenIcon", () => {
  it("maps each game mode to the game's battle-token sprite", () => {
    expect(gameModeTokenIcon("arena")).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_token_battle_pvp.webp"
    )
    expect(gameModeTokenIcon("bombTokens")).toBe(
      "/game_catalog/datamines/atlases/ui_icon_bomb.webp"
    )
    expect(gameModeTokenIcon("guildWar")).toBe(
      "/game_catalog/datamines/ui/ui_icon_resource_token_guildwars.webp"
    )
    expect(gameModeTokenIcon("tournamentArena")).toBe(
      "/game_catalog/datamines/atlases/ui_icon_resource_token_sync_pvp.webp"
    )
  })
})
