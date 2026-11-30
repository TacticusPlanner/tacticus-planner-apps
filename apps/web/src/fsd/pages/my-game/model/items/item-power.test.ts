import { describe, expect, it } from "vitest"
import { expectedChainedProcs, mostWeaponHits } from "@workspace/game-domain"

import { unitPowerContextFixture } from "@/test/fixtures/unit-power"

import { loadoutScorer } from "./item-power"

const context = unitPowerContextFixture()

const tigurius = {
  unitId: "ultraTigurius",
  rank: "Gold1",
  progressionIndex: "Epic:RedOneStar",
  appliedUpgradeSlots: [0, 1, 2],
  abilities: [{ level: 20 }, { level: 15 }],
  equippedItems: [],
} as const

const scorer = loadoutScorer(context, [tigurius])
const knife = { itemId: "I_Crit_C001", level: 3 }

describe("loadoutScorer", () => {
  it("gives the power with the loadout's items, ignoring what the roster wears", () => {
    expect(scorer.power("ultraTigurius", [])).toBe(16_672)
    expect(scorer.power("ultraTigurius", [undefined, knife])).toBe(16_809)
  })

  it("is null for a character the roster lacks or an item the catalog doesn't know", () => {
    expect(scorer.power("ultraCalgar", [])).toBeNull()
    expect(
      scorer.power("ultraTigurius", [{ itemId: "I_New", level: 1 }])
    ).toBeNull()
    expect(scorer.crits("newHero", [])).toBeNull()
    expect(
      scorer.crits("ultraTigurius", [{ itemId: "I_New", level: 1 }])
    ).toBeNull()
  })

  it("counts chained crits per attack with the most-hit weapon", () => {
    const character = context.characters.get("ultraTigurius")
    const chance =
      context.items.get("I_Crit_C001")?.levels[2]?.stats.critChance ?? 0
    expect(chance).toBeGreaterThan(0)
    const hits = character ? mostWeaponHits(character) : 0
    expect(scorer.crits("ultraTigurius", [])).toEqual({ hits, expected: 0 })
    expect(scorer.crits("ultraTigurius", [knife])).toEqual({
      hits,
      expected: expectedChainedProcs(chance, hits),
    })
  })
})
