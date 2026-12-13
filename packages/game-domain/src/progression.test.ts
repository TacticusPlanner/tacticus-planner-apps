import { describe, expect, it } from "vitest"

import {
  abilityCapForProgression,
  abilityCapForUnit,
  isPredictedAbilityLevel,
  maxAbilityLevelFor,
  maxReleasedRankForProgression,
  levelCapByRarity,
  levelCapForProgression,
  maxAbilityLevel,
  maxCharacterLevel,
  maxRankForProgression,
  minProgressionForAbilityLevel,
  minProgressionForRank,
  progressionOrder,
  progressionRarity,
  startingProgression,
  statAtRank,
} from "./progression"

describe("statAtRank", () => {
  it("returns the base stat at Stone1 with no progression", () => {
    expect(statAtRank(100, "Stone1", "Common:None")).toBe(100)
  })

  it("applies the +10%-per-step progression multiplier", () => {
    expect(statAtRank(100, "Stone1", "Common:OneStar")).toBe(110)
    expect(statAtRank(100, "Stone1", "Mythic:MythicWings")).toBe(240)
  })

  it("compounds rank growth and slows after Diamond3", () => {
    expect(statAtRank(100, "Stone2", "Common:None")).toBe(125)
    const diamond3 = statAtRank(100_000, "Diamond3", "Common:None")
    const adamantine1 = statAtRank(100_000, "Adamantine1", "Common:None")
    expect(adamantine1 / diamond3).toBeCloseTo(1.1091, 2)
  })

  it("adds applied-upgrade bonuses using the previous rank", () => {
    expect(statAtRank(100, "Stone2", "Common:None", 1)).toBe(225)
    expect(() => statAtRank(100, "Stone1", "Common:None", 1)).not.toThrow()
  })
})

describe("progression rank limits", () => {
  it("distinguishes repeated star counts at rarity boundaries", () => {
    expect(maxRankForProgression("Common:TwoStars")).toBe("Iron1")
    expect(maxRankForProgression("Uncommon:TwoStars")).toBe("Bronze1")
    expect(maxRankForProgression("Epic:RedThreeStars")).toBe("Gold1")
    expect(maxRankForProgression("Legendary:RedThreeStars")).toBe("Diamond3")
  })

  it("caps max progression at Adamantine3", () => {
    expect(maxRankForProgression("Mythic:MythicWings")).toBe("Adamantine3")
  })

  it("caps a real roster at the highest released rank", () => {
    expect(maxReleasedRankForProgression("Mythic:MythicWings")).toBe(
      "Adamantine2"
    )
    expect(maxReleasedRankForProgression("Epic:RedThreeStars")).toBe(
      maxRankForProgression("Epic:RedThreeStars")
    )
  })

  it("finds the earliest progression for each rank cap", () => {
    for (const rank of [
      "Iron1",
      "Bronze1",
      "Silver1",
      "Gold1",
      "Diamond3",
      "Adamantine3",
    ] as const) {
      const progression = minProgressionForRank(rank)
      expect(maxRankForProgression(progression)).toBe(rank)
    }
    expect(minProgressionForRank("Stone1")).toBe("Common:None")
  })
})

describe("ability level limits", () => {
  it("exposes the Mythic-tier cap as the maximum ability level", () => {
    expect(maxAbilityLevel).toBe(60)
  })

  it("returns the rarity ability cap for a progression", () => {
    expect(abilityCapForProgression("Common:None")).toBe(8)
    expect(abilityCapForProgression("Uncommon:TwoStars")).toBe(17)
    expect(abilityCapForProgression("Epic:RedOneStar")).toBe(35)
    expect(abilityCapForProgression("Mythic:MythicWings")).toBe(60)
  })

  it("finds the lowest progression whose ability cap covers a level", () => {
    expect(minProgressionForAbilityLevel(8)).toBe("Common:None")
    expect(minProgressionForAbilityLevel(17)).toBe("Uncommon:TwoStars")
    expect(minProgressionForAbilityLevel(18)).toBe("Rare:FourStars")
    expect(minProgressionForAbilityLevel(35)).toBe("Epic:RedOneStar")
    expect(minProgressionForAbilityLevel(42)).toBe("Legendary:RedThreeStars")
    expect(minProgressionForAbilityLevel(60)).toBe("Mythic:OneBlueStar")
  })

  it("lets a Mythic Machine of War plan the predicted levels 61-65", () => {
    expect(maxAbilityLevelFor("Character")).toBe(60)
    expect(maxAbilityLevelFor("Mow")).toBe(65)
    expect(abilityCapForUnit("Mow", "Mythic:OneBlueStar")).toBe(65)
    expect(abilityCapForUnit("Mow", "Legendary:OneBlueStar")).toBe(50)
    expect(abilityCapForUnit("Character", "Mythic:MythicWings")).toBe(60)
  })

  it("marks only MoW levels above 60 as predicted", () => {
    expect(isPredictedAbilityLevel("Mow", 60)).toBe(false)
    expect(isPredictedAbilityLevel("Mow", 61)).toBe(true)
    expect(isPredictedAbilityLevel("Character", 61)).toBe(false)
  })

  it("clamps a level above the Mythic cap to the last progression", () => {
    expect(minProgressionForAbilityLevel(99)).toBe("Mythic:MythicWings")
  })
})

describe("character level limits", () => {
  it("exposes a level cap per rarity tier", () => {
    expect(levelCapByRarity).toEqual({
      Common: 8,
      Uncommon: 17,
      Rare: 26,
      Epic: 35,
      Legendary: 50,
      Mythic: 60,
    })
  })

  it("exposes the Mythic-tier cap as the maximum character level", () => {
    expect(maxCharacterLevel).toBe(60)
  })

  it("returns the rarity level cap for a progression step", () => {
    expect(levelCapForProgression("Common:None")).toBe(8)
    expect(levelCapForProgression("Uncommon:TwoStars")).toBe(17)
    expect(levelCapForProgression("Rare:FourStars")).toBe(26)
    expect(levelCapForProgression("Epic:RedOneStar")).toBe(35)
    expect(levelCapForProgression("Legendary:RedThreeStars")).toBe(50)
    expect(levelCapForProgression("Mythic:MythicWings")).toBe(60)
  })
})

describe("progression values", () => {
  it("extracts rarity and preserves the complete ascension path", () => {
    expect(progressionRarity("Legendary:RedThreeStars")).toBe("Legendary")
    expect(progressionOrder).toHaveLength(20)
    expect(progressionOrder[0]).toBe("Common:None")
    expect(progressionOrder.at(-1)).toBe("Mythic:MythicWings")
  })
})

describe("startingProgression", () => {
  it("starts each rarity at its first step on the ladder", () => {
    expect(startingProgression("Common")).toBe("Common:None")
    expect(startingProgression("Uncommon")).toBe("Uncommon:TwoStars")
    expect(startingProgression("Rare")).toBe("Rare:FourStars")
    expect(startingProgression("Epic")).toBe("Epic:RedOneStar")
    expect(startingProgression("Legendary")).toBe("Legendary:RedThreeStars")
    expect(startingProgression("Mythic")).toBe("Mythic:OneBlueStar")
  })
})
