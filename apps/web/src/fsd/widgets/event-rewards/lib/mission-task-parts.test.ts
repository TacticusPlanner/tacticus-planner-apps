import { describe, expect, it } from "vitest"

import { missionTaskParts } from "./mission-task-parts"

describe("missionTaskParts", () => {
  it("stresses the target and a filled parameter, with the alliance icon", () => {
    const parts = missionTaskParts(
      "Defeat {[TARGET_AMOUNT]} enemies with {[FACTION_TRAIT]} units",
      { TARGET_AMOUNT: "50", FACTION_TRAIT: "Imperial" },
      { factionTrait: "Imperial" },
      50
    )
    expect(parts).toEqual([
      { kind: "text", text: "Defeat " },
      { kind: "strong", text: "50", iconUrl: undefined },
      { kind: "text", text: " enemies with " },
      {
        kind: "strong",
        text: "Imperial",
        iconUrl: expect.stringContaining("ui_ability_badges_imperial"),
      },
      { kind: "text", text: " units" },
    ])
  })

  it("picks the plural form and shows the game mode's token", () => {
    const parts = missionTaskParts(
      "[i2p_Plural]Play {[TARGET_AMOUNT]} {[GAME_MODE]} battles[i2p_One]Play {[TARGET_AMOUNT]} {[GAME_MODE]} battle",
      { TARGET_AMOUNT: "1", GAME_MODE: "Survival" },
      { gameMode: "Survival" },
      1
    )
    expect(parts.map((part) => part.text).join("")).toBe(
      "Play 1 Survival battle"
    )
    expect(parts[3]).toEqual({
      kind: "strong",
      text: "Survival",
      iconUrl: expect.stringContaining("token_battle_standard"),
    })
  })

  it("stresses a styled keyword with its icon and fills a target inside it", () => {
    const parts = missionTaskParts(
      'Restore <style="Stat_Health">{[TARGET_AMOUNT]} Health</style> in battle',
      { TARGET_AMOUNT: "2,000" },
      {},
      2000
    )
    expect(parts).toEqual([
      { kind: "text", text: "Restore " },
      {
        kind: "strong",
        text: "2,000 Health",
        iconUrl: expect.stringContaining(".webp"),
      },
      { kind: "text", text: " in battle" },
    ])
  })

  it("keeps a placeholder without a value as written", () => {
    expect(missionTaskParts("Win in {[MODE]}", {}, {}, 2)).toEqual([
      { kind: "text", text: "Win in {[MODE]}" },
    ])
  })
})
