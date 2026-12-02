import { describe, expect, it } from "vitest"
import { expectedAttackDamage } from "@workspace/game-domain"
import type { PowerItem } from "@workspace/game-domain"

import { characterCombatStatsAt } from "@/shared/unit-power"
import { unitPowerContextFixture } from "@/test/fixtures/unit-power"

import { CRIT_SWAP_MIN_GAIN, estimateRaidDamage } from "./hero-raid-damage"
import type {
  DamageRosterCharacter,
  RaidDamageCatalog,
} from "./hero-raid-damage"

const base = unitPowerContextFixture()

// Mythic max crit items: a 20% knife and the fixture's 35% pistol, plus a crit booster.
const knife: PowerItem = {
  id: "I_Crit_M001",
  abilityId: "",
  levels: Array.from({ length: 10 }, () => ({
    stats: { critChance: 20, critDamage: 2727 },
  })),
}
const items = new Map(base.items)
items.set(knife.id, knife)
const power = { ...base, items }

const pistolId = "I_Crit_M006"
const relicId = "R_Crit_RelicBoltPistol"
const crit = (id: string, isRelic = false) => ({
  id,
  rarity: "Mythic",
  type: "I_Crit",
  isRelic,
  levels: power.items.get(id)?.levels ?? [],
})

const catalog: RaidDamageCatalog = {
  power,
  characters: new Map([
    [
      // Bellator: 6 Bolter hits.
      "ultraInceptorSgt",
      {
        meleeDamage: "Bolter",
        meleeHits: 6,
        rangedDamage: null,
        rangedHits: null,
        equipmentSlots: ["I_Crit", "I_Booster_Crit", "I_Defensive"],
        eligibleEquipment: [
          { equipmentIds: [knife.id, pistolId, relicId] },
          { equipmentIds: [] },
          { equipmentIds: [] },
        ],
      },
    ],
    [
      // Tigurius: 1 Physical melee hit and a 1-hit Psychic ranged attack.
      "ultraTigurius",
      {
        meleeDamage: "Physical",
        meleeHits: 1,
        rangedDamage: "Psychic",
        rangedHits: 1,
        equipmentSlots: ["I_Block", "I_Booster_Block", "I_Defensive"],
        eligibleEquipment: [],
      },
    ],
  ]),
  items: new Map([
    [knife.id, crit(knife.id)],
    [pistolId, crit(pistolId)],
    [relicId, crit(relicId, true)],
  ]),
  damageTypes: new Map([
    ["Bolter", { piercingRatio: 20, traits: [] }],
    ["Physical", { piercingRatio: 1, traits: [] }],
    ["Psychic", { piercingRatio: 100, traits: ["NoBlocking"] }],
  ]),
}

const character = (
  unitId: string,
  equippedItems: DamageRosterCharacter["equippedItems"] = []
): DamageRosterCharacter => ({
  unitId,
  rank: "Gold1",
  progressionIndex: "Epic:RedOneStar",
  appliedUpgradeSlots: [0, 1, 2],
  abilities: [{ level: 20 }, { level: 15 }],
  equippedItems,
})

const bellator = (critItem: string) =>
  character("ultraInceptorSgt", [
    { slotId: "Slot1", equipmentId: critItem, level: 10 },
    { slotId: "Slot2", equipmentId: "I_Booster_Crit_M003", level: 10 },
  ])

const bellatorDamage = () => {
  const stats = characterCombatStatsAt(
    "ultraInceptorSgt",
    {
      rank: "Gold1",
      progression: "Epic:RedOneStar",
      appliedUpgradeSlots: [0, 1, 2],
      activeAbilityLevel: 20,
      passiveAbilityLevel: 15,
    },
    power
  )
  if (!stats) throw new Error("No Bellator stats in the fixture")
  return stats.damage
}

const noDefence = { armour: 0, blockChance: 0, blockDamage: 0 }

describe("estimateRaidDamage", () => {
  it("ranks heroes by their best weapon's expected damage", () => {
    const rows = estimateRaidDamage(
      [character("ultraTigurius"), bellator(pistolId)],
      catalog,
      { armour: 2000, blockChance: 0, blockDamage: 0 }
    )
    expect(rows.map((row) => row.characterId)).toEqual(
      rows
        .toSorted((a, b) => b.expected - a.expected)
        .map((row) => row.characterId)
    )
    const tigurius = rows.find((row) => row.characterId === "ultraTigurius")
    // Psychic ignores armour, so it beats the 1% pierce Physical hit.
    expect(tigurius?.attack).toEqual({
      kind: "ranged",
      damageType: "Psychic",
      hits: 1,
    })
    expect(tigurius?.progression).toBe("Epic:RedOneStar")
  })

  it("reports what the target's blocks take, but never for Psychic hits", () => {
    const target = { armour: 0, blockChance: 15, blockDamage: 1530 }
    const [row] = estimateRaidDamage([bellator(pistolId)], catalog, target)
    expect(row?.blockLoss).toBeGreaterThan(0)
    const damage = bellatorDamage()
    const expected = expectedAttackDamage(
      {
        damage,
        critChance: 41,
        critDamage: 2082,
        hits: 6,
        pierceRatio: 0.2,
        blockable: true,
      },
      target
    )
    expect(row?.expected).toBeCloseTo(expected.expected, 6)
    expect(row?.blockLoss).toBeCloseTo(
      1 - expected.expected / expected.withoutBlock,
      9
    )

    const [psyker] = estimateRaidDamage(
      [character("ultraTigurius")],
      catalog,
      target
    )
    expect(psyker?.blockLoss).toBe(0)
  })

  it("flags hits at the armour breakpoint", () => {
    const damage = bellatorDamage()
    const near = estimateRaidDamage([bellator(pistolId)], catalog, {
      ...noDefence,
      armour: Math.round(damage * 0.8),
    })
    expect(near[0]?.armour).toBe("near")
    const below = estimateRaidDamage([bellator(pistolId)], catalog, {
      ...noDefence,
      armour: damage,
    })
    expect(below[0]?.armour).toBe("below")
  })

  it("suggests the knife for a many-hit hero just under a boss's armour breakpoint", () => {
    // Bellator (255 Damage here) only gets past 2,000 armour on a crit; the knife's bigger crit
    // lifts more of the hit over it than the pistol's more frequent ones.
    const target = { ...noDefence, armour: 2000 }
    const [row] = estimateRaidDamage([bellator(pistolId)], catalog, target)
    expect(row?.swap).toMatchObject({
      fromItemId: pistolId,
      toItemId: knife.id,
      level: 10,
    })
    expect(row?.swap?.gain).toBeGreaterThanOrEqual(CRIT_SWAP_MIN_GAIN)
  })

  it("suggests nothing when the worn item is already the better one, or is a relic", () => {
    const [unarmoured] = estimateRaidDamage(
      [bellator(pistolId)],
      catalog,
      noDefence
    )
    expect(unarmoured?.swap).toBeUndefined()

    const target = { ...noDefence, armour: 2000 }
    const [relic] = estimateRaidDamage([bellator(relicId)], catalog, target)
    expect(relic?.swap).toBeUndefined()
  })

  it("leaves out heroes the catalog doesn't know", () => {
    expect(
      estimateRaidDamage([character("newHero")], catalog, noDefence)
    ).toEqual([])
  })
})
