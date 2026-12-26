import { describe, expect, it } from "vitest"

import { attackChains, attackKills } from "./attack-chains"
import type { GuildWarAttack } from "./types"

const attack = (
  id: string,
  previousAttackId: string | null = null,
  killed = 0
): GuildWarAttack => ({
  id,
  revision: 1,
  attackedAt: "2026-11-28T10:00:00Z",
  zoneId: "Armoury",
  slot: 2,
  rarityCap: "Epic",
  characters: [],
  mow: null,
  result: previousAttackId ? "won" : "lost",
  lostUnitIds: [],
  notes: null,
  source: null,
  enemy: {
    characters: Array.from({ length: killed }, (_, index) => ({
      unitId: `enemy-${index}`,
      rarity: null,
      rank: null,
      state: "killed" as const,
      healthLeft: null,
      healthMax: null,
    })),
    mow: null,
    buffIds: [],
    buffs: [],
    boardId: null,
  },
  previousAttackId,
  row: null,
  column: null,
})

describe("attackChains", () => {
  it("groups attacks on the same defenders, oldest first, newest group first", () => {
    const attacks = [
      attack("a"),
      attack("b"),
      attack("c", "a"),
      attack("d", "c"),
    ]
    expect(
      attackChains(attacks).map((chain) => chain.map((entry) => entry.id))
    ).toEqual([["a", "c", "d"], ["b"]])
  })

  it("starts a group at an attack whose earlier attack is gone", () => {
    expect(
      attackChains([attack("c", "gone")]).map((chain) => chain.length)
    ).toEqual([1])
  })
})

describe("attackKills", () => {
  it("counts the enemies the attack killed itself", () => {
    expect(attackKills(attack("a", null, 2))).toBe(2)
  })
})
