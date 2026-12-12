import { describe, expect, it } from "vitest"
import { unitIdSchema } from "@workspace/game-domain"

import type { UpgradeUser } from "@/entities/rank-lookup"

import { usedByEntries } from "./used-by-entries"

const unit = unitIdSchema.parse
const names: Record<string, string> = { b: "Bravo", a: "Alpha", c: "Charlie" }
const name = (id: string) => names[id] ?? id
const compare = (x: string, y: string) => x.localeCompare(y)

const users: UpgradeUser[] = [
  {
    characterId: unit("b"),
    ranks: [
      {
        rank: "Stone1",
        slots: [
          { index: 0, amount: 1 },
          { index: 2, amount: 2 },
        ],
      },
      { rank: "Iron1", slots: [{ index: 4, amount: 1 }] },
    ],
  },
  {
    characterId: unit("c"),
    ranks: [{ rank: "Iron1", slots: [{ index: 0, amount: 3 }] }],
  },
  {
    characterId: unit("a"),
    ranks: [{ rank: "Stone1", slots: [{ index: 1, amount: 1 }] }],
  },
]

describe("usedByEntries", () => {
  it("lists every character, soonest rank first then by name, marking the owned ones", () => {
    const owned = new Map([
      ["a", { rank: "Gold1" as const, appliedUpgradeSlots: [] }],
    ])
    expect(usedByEntries(users, "all", owned, name, compare)).toEqual([
      {
        characterId: "a",
        name: "Alpha",
        owned: true,
        firstRank: "Stone1",
        lastRank: "Stone1",
        amount: 1,
      },
      {
        characterId: "b",
        name: "Bravo",
        owned: false,
        firstRank: "Stone1",
        lastRank: "Iron1",
        amount: 4,
      },
      {
        characterId: "c",
        name: "Charlie",
        owned: false,
        firstRank: "Iron1",
        lastRank: "Iron1",
        amount: 3,
      },
    ])
  })

  it("keeps only owned characters with what they still have ahead", () => {
    const owned = new Map([
      // Past every use.
      ["a", { rank: "Stone2" as const, appliedUpgradeSlots: [] }],
      // At Stone1 with slot 2 filled: 1 left there, 1 at Iron1.
      ["b", { rank: "Stone1" as const, appliedUpgradeSlots: [2] }],
    ])
    expect(usedByEntries(users, "needed", owned, name, compare)).toEqual([
      {
        characterId: "b",
        name: "Bravo",
        owned: true,
        firstRank: "Stone1",
        lastRank: "Iron1",
        amount: 2,
      },
    ])
  })

  it("lists nothing as still needed without a roster, and all without ownership", () => {
    expect(usedByEntries(users, "needed", null, name, compare)).toEqual([])
    expect(
      usedByEntries(users, "all", null, name, compare).map((e) => e.owned)
    ).toEqual([null, null, null])
  })
})
