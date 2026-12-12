import { describe, expect, it } from "vitest"
import { unitIdSchema, upgradeIdSchema } from "@workspace/game-domain"

import {
  rankUseAmount,
  remainingUpgradeUse,
  upgradeUsers,
} from "./upgrade-users"
import type { Character, Upgrade } from "./rank-lookup.domain"

const upgradeId = upgradeIdSchema.parse
const ids = (values: string[]) => values.map((value) => upgradeId(value))

const base = (id: string): Upgrade => ({
  id: upgradeId(id),
  label: id,
  rarity: "Common",
  stat: "Health",
  crafted: false,
  recipe: [],
})
const crafted = (id: string, recipe: [string, number][]): Upgrade => ({
  ...base(id),
  crafted: true,
  recipe: recipe.map(([material, count]) => ({
    material: upgradeId(material),
    count,
  })),
})

// plate is base; vest = 2 plate + cloth; armour = 3 vest + plate.
const upgradesById = new Map(
  [
    base("plate"),
    base("cloth"),
    base("other"),
    crafted("vest", [
      ["plate", 2],
      ["cloth", 1],
    ]),
    crafted("armour", [
      ["vest", 3],
      ["plate", 1],
    ]),
  ].map((upgrade) => [upgrade.id, upgrade])
)

const cyrus: Character = {
  id: unitIdSchema.parse("astarCyrus"),
  name: "Cyrus",
  rankUpUpgrades: [
    // Listed out of order on purpose: users come back lowest rank first.
    {
      rank: "Iron1",
      upgradeIds: ids(["armour", "other", "other", "other", "other", "other"]),
    },
    {
      rank: "Stone1",
      upgradeIds: ids(["plate", "other", "vest", "other", "plate", "other"]),
    },
  ],
}
const ragnar: Character = {
  id: unitIdSchema.parse("spaceRagnar"),
  name: "Ragnar",
  rankUpUpgrades: [
    {
      rank: "Stone1",
      upgradeIds: ids(["other", "other", "other", "other", "other", "other"]),
    },
  ],
}

describe("upgradeUsers", () => {
  it("finds a base material directly and through crafted upgrades at any depth", () => {
    expect(
      upgradeUsers(upgradeId("plate"), [cyrus, ragnar], upgradesById)
    ).toEqual([
      {
        characterId: "astarCyrus",
        ranks: [
          {
            rank: "Stone1",
            slots: [
              { index: 0, amount: 1 },
              { index: 2, amount: 2 },
              { index: 4, amount: 1 },
            ],
          },
          // armour = 3 vest (2 plate each) + 1 plate = 7.
          { rank: "Iron1", slots: [{ index: 0, amount: 7 }] },
        ],
      },
    ])
  })

  it("counts a crafted material where it appears or is an ingredient, not through its own parts", () => {
    expect(
      upgradeUsers(upgradeId("vest"), [cyrus], upgradesById)[0]?.ranks
    ).toEqual([
      { rank: "Stone1", slots: [{ index: 2, amount: 1 }] },
      { rank: "Iron1", slots: [{ index: 0, amount: 3 }] },
    ])
    expect(upgradeUsers(upgradeId("armour"), [ragnar], upgradesById)).toEqual(
      []
    )
  })

  it("ignores a recipe that loops back on itself", () => {
    const looping = new Map(upgradesById)
    looping.set(upgradeId("loop"), crafted("loop", [["loop", 1]]))
    const unit: Character = {
      ...ragnar,
      rankUpUpgrades: [{ rank: "Stone1", upgradeIds: ids(["loop"]) }],
    }
    expect(upgradeUsers(upgradeId("plate"), [unit], looping)).toEqual([])
  })
})

describe("remainingUpgradeUse", () => {
  const [user] = upgradeUsers(upgradeId("plate"), [cyrus], upgradesById)
  if (!user) throw new Error("expected a user")

  it("keeps every rank for a character below them", () => {
    expect(
      remainingUpgradeUse(user, { rank: "Stone1", appliedUpgradeSlots: [] })
    ).toEqual(user)
  })

  it("drops the filled slots at the current rank and ranks already passed", () => {
    expect(
      remainingUpgradeUse(user, { rank: "Stone1", appliedUpgradeSlots: [0, 2] })
        ?.ranks
    ).toEqual([
      { rank: "Stone1", slots: [{ index: 4, amount: 1 }] },
      { rank: "Iron1", slots: [{ index: 0, amount: 7 }] },
    ])
    expect(
      remainingUpgradeUse(user, { rank: "Stone3", appliedUpgradeSlots: [] })
        ?.ranks
    ).toEqual([{ rank: "Iron1", slots: [{ index: 0, amount: 7 }] }])
  })

  it("is null once the character is past every use", () => {
    expect(
      remainingUpgradeUse(user, { rank: "Iron1", appliedUpgradeSlots: [0] })
    ).toBeNull()
    expect(
      remainingUpgradeUse(user, { rank: "Gold1", appliedUpgradeSlots: [] })
    ).toBeNull()
  })
})

describe("rankUseAmount", () => {
  it("sums the slots", () => {
    expect(
      rankUseAmount({
        rank: "Stone1",
        slots: [
          { index: 0, amount: 1 },
          { index: 2, amount: 2 },
        ],
      })
    ).toBe(3)
  })
})
