import { describe, expect, it } from "vitest"

import { groupEncounters, planCopy } from "./copy-modifiers"

const encounter = (
  set: number,
  encounterIndex: number,
  text: string | null,
  difficulty: "Legendary" | "Mythic" = "Legendary"
) => ({
  difficulty,
  set,
  encounterIndex,
  encounterType:
    encounterIndex === 0 ? ("Boss" as const) : ("SideBoss" as const),
  unitSetId: `u-${set}-${encounterIndex}`,
  text,
})

describe("planCopy", () => {
  it("copies the shared encounters' texts and counts the ones it replaces", () => {
    const plan = planCopy(
      [encounter(1, 0, "Old"), encounter(1, 1, null), encounter(1, 2, "Same")],
      [
        encounter(1, 0, "New"),
        encounter(1, 1, "Bleed"),
        encounter(1, 2, "Same"),
        encounter(4, 0, "Not in the shown season"),
      ]
    )

    expect(plan.changes).toEqual([
      { difficulty: "Legendary", set: 1, encounterIndex: 0, text: "New" },
      { difficulty: "Legendary", set: 1, encounterIndex: 1, text: "Bleed" },
    ])
    expect(plan.replaced).toBe(1)
  })

  it("never clears a field with an empty source text", () => {
    const plan = planCopy([encounter(1, 0, "Keep")], [encounter(1, 0, "  ")])

    expect(plan.changes).toEqual([])
  })
})

describe("groupEncounters", () => {
  it("puts the highest rarity first, then the sets in fight order", () => {
    const groups = groupEncounters([
      encounter(1, 0, null),
      encounter(0, 0, null),
      encounter(0, 1, null),
      encounter(0, 0, null, "Mythic"),
    ])

    expect(groups.map((group) => [group.key, group.encounters.length])).toEqual(
      [
        ["Mythic:0", 1],
        ["Legendary:0", 2],
        ["Legendary:1", 1],
      ]
    )
  })

  it("lists a set as left prime, boss, right prime", () => {
    const [group] = groupEncounters([
      encounter(0, 0, null),
      encounter(0, 1, null),
      encounter(0, 2, null),
    ])

    expect(group?.encounters.map((item) => item.encounterIndex)).toEqual([
      1, 0, 2,
    ])
  })
})
