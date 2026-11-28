import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "@/shared/lib"

import { fillBuffDescription } from "./buff-description"

const seasonA = required(guildWarFixture[0], "season A")
const wording = {
  perLevel: (step: string) => `(${step} per level)`,
  atLevel2: (value: string) => `(${value} at level 2)`,
}

describe("fillBuffDescription", () => {
  it("fills a value the game keeps the same at every level", () => {
    expect(
      fillBuffDescription(
        "{[extraArmorPct]}% Armour and {[extraDmgPct]}% Damage.",
        seasonA,
        "EnvFortified_Local",
        undefined,
        wording
      )
    ).toBe("10% Armour and 10% Damage.")
  })

  it("shows a value that grows by level at level 1, with its step", () => {
    expect(
      fillBuffDescription(
        "{[extraArmorPct]}% increased Armour.",
        seasonA,
        "EnvArmourSupplies_Regional",
        "Legendary",
        wording
      )
    ).toBe("10% (+5% per level) increased Armour.")
  })

  it("gives the level 2 value instead of a step when the levels grow unevenly", () => {
    const uneven = {
      ...seasonA,
      buffs: seasonA.buffs.map((buff) =>
        buff.id === "EnvArmourSupplies_Regional"
          ? {
              ...buff,
              abilities: buff.abilities.map((ability) => ({
                ...ability,
                variables: {
                  ...ability.variables,
                  extraArmorPct: [10, 15, 25],
                },
              })),
            }
          : buff
      ),
    }
    expect(
      fillBuffDescription(
        "{[extraArmorPct]}% increased Armour.",
        uneven,
        "EnvArmourSupplies_Regional",
        "Legendary",
        wording
      )
    ).toBe("10% (15% at level 2) increased Armour.")
  })

  it("takes the ability of the defenders' rarity when the game keys them by rarity", () => {
    expect(
      fillBuffDescription(
        "Level {[summonAbilityLevel]}",
        seasonA,
        "EnvGarrison_Global",
        "Uncommon",
        wording
      )
    ).toBe("Level 9")
    expect(
      fillBuffDescription(
        "Level {[summonAbilityLevel]}",
        seasonA,
        "EnvGarrison_Global",
        "Common",
        wording
      )
    ).toBe("Level 4")
  })

  it("marks a slot with no value and has nothing without a description", () => {
    expect(
      fillBuffDescription(
        "{[unknown]}%",
        seasonA,
        "EnvFortified_Local",
        undefined,
        wording
      )
    ).toBe("?%")
    expect(
      fillBuffDescription("", seasonA, "EnvFortified_Local", undefined, wording)
    ).toBeUndefined()
  })
})
