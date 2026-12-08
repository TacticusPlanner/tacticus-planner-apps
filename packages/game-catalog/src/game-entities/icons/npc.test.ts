import { describe, expect, it } from "vitest"

import { npcPortrait } from "./npc"

describe("npcPortrait", () => {
  it("resolves a mapped variation id to its game portrait sprite", () => {
    expect(npcPortrait("necroBossWarden")).toBe(
      "/game_catalog/datamines/atlases/ui_image_portrait_necro_warden_01.webp"
    )
  })

  it("maps every variation of a unit to the same portrait", () => {
    expect(npcPortrait("necroBossWardenLHE")).toBe(
      npcPortrait("necroNpcWarden")
    )
  })

  it("gives a plain board object the art of its loot-carrying twin", () => {
    expect(npcPortrait("Debris_Crate_Imp")).toBe(
      npcPortrait("LootObj_Crate_Imp")
    )
    expect(npcPortrait("Debris_OilDrum")).toBe(npcPortrait("LootObj_OilDrum"))
    expect(npcPortrait("Debris_ExplOilDrum")).toBe(
      npcPortrait("LootObj_ExplOilDrum")
    )
  })

  it("returns undefined for an unknown id", () => {
    expect(npcPortrait("notAnNpc")).toBeUndefined()
  })
})
