import { describe, expect, it } from "vitest"
import type { BattleId, UpgradeId } from "@workspace/game-domain"

import type { UpgradeWithFarmLocations } from "@/entities/rank-lookup"
import type { FarmLocation } from "@/shared/lib"

import { craftEnergy } from "./craft-energy"

const id = (value: string) => value as UpgradeId
const battle = (value: string) => value as BattleId
const drop = (battleId: string, rate: number): FarmLocation => ({
  battleId: battle(battleId),
  guaranteed: false,
  effectiveRate: rate,
  numerator: null,
  denominator: null,
  isMythic: false,
})
const upgrade = (
  value: string,
  farmLocations: FarmLocation[],
  recipe: [string, number][] = []
): [UpgradeId, UpgradeWithFarmLocations] => [
  id(value),
  {
    id: id(value),
    label: value,
    rarity: "Legendary",
    stat: "Health",
    crafted: recipe.length > 0,
    recipe: recipe.map(([material, count]) => ({
      material: id(material),
      count,
    })),
    farmLocations,
  },
]
// plate = 2 bolt + 1 sheet; armour = 1 plate + 3 bolt + 1 relic (shop only).
const byId = new Map([
  // bolt: 10 energy at 50% (20 per drop) or 6 energy at 20% (30 per drop).
  upgrade("bolt", [drop("cheap", 0.5), drop("pricey", 0.2)]),
  upgrade("sheet", [drop("cheap", 0.25)]),
  upgrade("relic", []),
  upgrade(
    "plate",
    [],
    [
      ["bolt", 2],
      ["sheet", 1],
    ]
  ),
  upgrade(
    "armour",
    [],
    [
      ["plate", 1],
      ["bolt", 3],
      ["relic", 1],
    ]
  ),
])
const energyOf = (battleId: BattleId) =>
  ({ cheap: 10, pricey: 6 })[battleId as string]

describe("craftEnergy", () => {
  it("prices each basic part at its cheapest battle, through nested recipes", () => {
    // plate = 2 bolt (2 × 20) + 1 sheet (40) = 80.
    expect(craftEnergy(id("plate"), 1, byId, energyOf)).toEqual({
      energy: 80,
      unfarmable: [],
    })
  })

  it("scales with the amount and lists parts no battle drops", () => {
    // armour = 5 bolt (100) + 1 sheet (40) + relic (unpriced); ×2.
    expect(craftEnergy(id("armour"), 2, byId, energyOf)).toEqual({
      energy: 280,
      unfarmable: ["relic"],
    })
  })

  it("prices a basic material as itself", () => {
    expect(craftEnergy(id("bolt"), 3, byId, energyOf).energy).toBe(60)
  })

  it("treats a part whose battles the catalog doesn't know as unfarmable", () => {
    expect(
      craftEnergy(id("sheet"), 1, byId, () => undefined).unfarmable
    ).toEqual(["sheet"])
  })
})
