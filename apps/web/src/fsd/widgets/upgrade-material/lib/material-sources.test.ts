import { describe, expect, it } from "vitest"
import type { BattleId, UpgradeId } from "@workspace/game-domain"

import type { FarmLocation } from "@/shared/lib"

import { bestFarmSpots, recipeTree } from "./material-sources"

const id = (value: string) => value as UpgradeId
const craft = (recipe: [string, number][]) => ({
  crafted: true,
  recipe: recipe.map(([material, count]) => ({
    material: id(material),
    count,
  })),
})
const basic = { crafted: false, recipe: [] }
// plate = 2 bolt + 1 sheet; armour = 1 plate + 3 bolt.
const byId = new Map([
  [id("bolt"), basic],
  [id("sheet"), basic],
  [
    id("plate"),
    craft([
      ["bolt", 2],
      ["sheet", 1],
    ]),
  ],
  [
    id("armour"),
    craft([
      ["plate", 1],
      ["bolt", 3],
    ]),
  ],
])
const stock = (entries: Record<string, number>) =>
  new Map(Object.entries(entries).map(([key, value]) => [id(key), value]))

describe("recipeTree", () => {
  it("nests crafted parts with their held counts", () => {
    expect(recipeTree(id("armour"), stock({ bolt: 2 }), byId)).toEqual([
      {
        id: "plate",
        count: 1,
        have: 0,
        parts: [
          { id: "bolt", count: 2, have: 2, parts: [] },
          { id: "sheet", count: 1, have: 0, parts: [] },
        ],
      },
      { id: "bolt", count: 3, have: 2, parts: [] },
    ])
    expect(recipeTree(id("bolt"), stock({}), byId)).toEqual([])
  })

  it("leaves the held counts out without holdings", () => {
    expect(recipeTree(id("plate"), null, byId)).toEqual([
      { id: "bolt", count: 2, have: null, parts: [] },
      { id: "sheet", count: 1, have: null, parts: [] },
    ])
  })
})

const location = (
  battle: string,
  overrides: Partial<FarmLocation> = {}
): FarmLocation => ({
  battleId: battle as BattleId,
  guaranteed: false,
  effectiveRate: null,
  numerator: null,
  denominator: null,
  isMythic: false,
  ...overrides,
})

describe("bestFarmSpots", () => {
  it("ranks by energy per drop and leaves out unknown or never-dropping battles", () => {
    const energy: Record<string, number> = { a: 6, b: 10, c: 5, d: 6 }
    const spots = bestFarmSpots(
      [
        location("a", { effectiveRate: 0.5 }),
        location("b", { guaranteed: true }),
        location("c", { numerator: 1, denominator: 4 }),
        location("d"),
        location("unknown", { guaranteed: true }),
      ],
      (battleId) => energy[battleId],
      2
    )
    expect(spots).toEqual([
      { battleId: "b", energyCost: 10, dropRate: 1, energyPerItem: 10 },
      { battleId: "a", energyCost: 6, dropRate: 0.5, energyPerItem: 12 },
    ])
  })
})
