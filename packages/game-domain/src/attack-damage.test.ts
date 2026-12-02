import { describe, expect, it } from "vitest"

import {
  armourMargin,
  expectedAttackDamage,
  type AttackProfile,
  type DefenceProfile,
} from "./attack-damage"

const noDefence: DefenceProfile = { armour: 0, blockChance: 0, blockDamage: 0 }

const attack = (overrides: Partial<AttackProfile>): AttackProfile => ({
  damage: 1000,
  critChance: 0,
  critDamage: 0,
  hits: 1,
  pierceRatio: 0.2,
  blockable: true,
  ...overrides,
})

/** Midpoint-rule reference (what the research scripts used), for comparing the exact integral. */
function numericHit(
  damage: number,
  pierce: number,
  armour: number,
  block = 0,
  steps = 20_000
): number {
  let total = 0
  for (let index = 0; index < steps; index += 1) {
    const x = damage * (0.8 + (0.4 * (index + 0.5)) / steps)
    total += Math.max(Math.max(x - armour, pierce * x) - block, 0)
  }
  return total / steps
}

describe("expectedAttackDamage", () => {
  it("is Damage × hits with no armour, crit or block", () => {
    const result = expectedAttackDamage(attack({ hits: 3 }), noDefence)
    expect(result.expected).toBeCloseTo(3000, 6)
    expect(result.withoutBlock).toBeCloseTo(3000, 6)
    expect(result.armour).toBe("clear")
  })

  it("takes armour off each hit above the breakpoint", () => {
    // Breakpoint 500 / 0.8 = 625: every roll (800–1200) is above it.
    const result = expectedAttackDamage(attack({}), {
      ...noDefence,
      armour: 500,
    })
    expect(result.expected).toBeCloseTo(500, 6)
  })

  it("leaves only the pierce share below the breakpoint", () => {
    const result = expectedAttackDamage(attack({}), {
      ...noDefence,
      armour: 5000,
    })
    expect(result.expected).toBeCloseTo(200, 6)
    expect(result.armour).toBe("below")
  })

  it("integrates exactly across the breakpoint", () => {
    const result = expectedAttackDamage(attack({ pierceRatio: 0.4 }), {
      ...noDefence,
      armour: 600,
    })
    // Breakpoint 1000 sits mid-roll.
    expect(result.armour).toBe("near")
    expect(result.expected).toBeCloseTo(numericHit(1000, 0.4, 600), 3)
  })

  it("chains crits: hit k crits with chance c^k", () => {
    const result = expectedAttackDamage(
      attack({ hits: 6, critChance: 50, critDamage: 1000, pierceRatio: 1 }),
      noDefence
    )
    const crits = 0.5 + 0.25 + 0.125 + 0.0625 + 0.031_25 + 0.015_625
    expect(result.expectedCrits).toBeCloseTo(crits, 9)
    expect(result.expected).toBeCloseTo(6000 + crits * 1000, 6)
  })

  it("adds crit damage before armour (a crit can lift a hit over the breakpoint)", () => {
    const target = { ...noDefence, armour: 2000 }
    const result = expectedAttackDamage(
      attack({ critChance: 100, critDamage: 2000 }),
      target
    )
    expect(result.expected).toBeCloseTo(numericHit(3000, 0.2, 2000), 3)
  })

  it("lets a knife beat a pistol near the armour breakpoint (Bellator vs 2,842 armour)", () => {
    const bellator = { damage: 1334, hits: 6, pierceRatio: 0.2 }
    const versus = (armour: number) => {
      const target = { ...noDefence, armour }
      const knife = expectedAttackDamage(
        attack({ ...bellator, critChance: 26, critDamage: 3248 }),
        target
      )
      const pistol = expectedAttackDamage(
        attack({ ...bellator, critChance: 41, critDamage: 2082 }),
        target
      )
      return knife.expected / pistol.expected - 1
    }
    expect(versus(2842)).toBeCloseTo(0.087, 3)
    // Without armour the pistol's extra chained crits win.
    expect(versus(0)).toBeCloseTo(-0.032, 3)
  })

  it("takes block damage off last, floored at 0, on chained blocks", () => {
    const target = { armour: 0, blockChance: 100, blockDamage: 900 }
    const result = expectedAttackDamage(
      attack({ hits: 2, pierceRatio: 1 }),
      target
    )
    // Every hit is blocked; a 800–1200 hit keeps max(x − 900, 0).
    const kept = numericHit(1000, 1, 0, 900)
    expect(result.expectedBlocks).toBeCloseTo(2, 9)
    expect(result.expected).toBeCloseTo(2 * kept, 3)
    expect(result.withoutBlock).toBeCloseTo(2000, 6)
  })

  it("blocks fewer of a many-hit attack's hits in proportion, since blocks chain", () => {
    const target = { armour: 0, blockChance: 15, blockDamage: 1530 }
    const oneBig = expectedAttackDamage(
      attack({ damage: 6000, pierceRatio: 1 }),
      target
    )
    const sixSmall = expectedAttackDamage(
      attack({ damage: 1000, hits: 6, pierceRatio: 1 }),
      target
    )
    const loss = (r: typeof oneBig) => 1 - r.expected / r.withoutBlock
    expect(loss(oneBig)).toBeCloseTo((0.15 * 1530) / 6000, 3)
    // About 0.18 blocked hits per attack, each wiping a whole small hit.
    expect(loss(sixSmall)).toBeCloseTo(0.176_47 / 6, 3)
  })

  it("ignores block for damage the target cannot block", () => {
    const result = expectedAttackDamage(
      attack({ blockable: false, pierceRatio: 1 }),
      { armour: 0, blockChance: 50, blockDamage: 900 }
    )
    expect(result.expectedBlocks).toBe(0)
    expect(result.expected).toBeCloseTo(1000, 6)
  })

  it("combines crit and block chains on the same hit", () => {
    const target = { armour: 0, blockChance: 50, blockDamage: 500 }
    const result = expectedAttackDamage(
      attack({ critChance: 50, critDamage: 1000, pierceRatio: 1 }),
      target
    )
    // Four equally likely cases on one hit.
    const expected =
      (1000 +
        2000 +
        numericHit(1000, 1, 0, 500) +
        numericHit(2000, 1, 0, 500)) /
      4
    expect(result.expected).toBeCloseTo(expected, 3)
  })
})

describe("armourMargin", () => {
  it("places the ±20% roll against the breakpoint", () => {
    expect(armourMargin(1000, 0, 0.2)).toBe("clear")
    expect(armourMargin(1000, 600, 0.2)).toBe("clear") // breakpoint 750
    expect(armourMargin(1000, 700, 0.2)).toBe("near") // breakpoint 875
    expect(armourMargin(1000, 960, 0.2)).toBe("below") // breakpoint 1200
    expect(armourMargin(1000, 9999, 1)).toBe("clear")
  })
})
