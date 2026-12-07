import { describe, expect, it } from "vitest"

import { goalTypeGroupKey, typeGroupHasMows } from "./goal-type-group"

describe("goalTypeGroupKey", () => {
  it("puts a Machine of War's Ability goal under Rank", () => {
    expect(goalTypeGroupKey({ goalType: "Ability", entityType: "Mow" })).toBe(
      "Rank"
    )
  })

  it("keeps a character's Ability goal under Ability", () => {
    expect(
      goalTypeGroupKey({ goalType: "Ability", entityType: "Character" })
    ).toBe("Ability")
  })

  it("keeps a Machine of War's other goals under their own type", () => {
    expect(goalTypeGroupKey({ goalType: "Ascension", entityType: "Mow" })).toBe(
      "Ascension"
    )
    expect(goalTypeGroupKey({ goalType: "Upgrade", entityType: "Mow" })).toBe(
      "Upgrade"
    )
  })
})

describe("typeGroupHasMows", () => {
  const characterRank = { goalType: "Rank", entityType: "Character" } as const
  const mowAbility = { goalType: "Ability", entityType: "Mow" } as const

  it("is true for a Rank section holding a Machine of War goal", () => {
    expect(typeGroupHasMows("Rank", [characterRank, mowAbility])).toBe(true)
  })

  it("is false for a Rank section of character goals only", () => {
    expect(typeGroupHasMows("Rank", [characterRank])).toBe(false)
  })

  it("is false for any other section, even with a Machine of War goal", () => {
    expect(
      typeGroupHasMows("Ascension", [
        { goalType: "Ascension", entityType: "Mow" },
      ])
    ).toBe(false)
  })
})
