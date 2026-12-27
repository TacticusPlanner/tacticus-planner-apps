import { describe, expect, it } from "vitest"

import {
  hreGuildRaidPoints,
  servedGuildRaidScoring,
} from "./hre-guild-raid-points"

const TABLE = { Mythic: [5, 15, 25], Epic: [3, 10, 18] }
const DAMAGE = [
  [0, 1, 75],
  [0, 1, 90],
]

describe("servedGuildRaidScoring", () => {
  it("lists the served rarities, lowest first", () => {
    expect(servedGuildRaidScoring(TABLE)).toEqual([
      { rarity: "Epic", points: [3, 10, 18] },
      { rarity: "Mythic", points: [5, 15, 25] },
    ])
  })

  it("is null without a served table", () => {
    expect(servedGuildRaidScoring(undefined)).toBeNull()
    expect(servedGuildRaidScoring({})).toBeNull()
  })
})

describe("hreGuildRaidPoints", () => {
  const scoring = servedGuildRaidScoring(TABLE) ?? []

  it("pairs each tier's points with the damage it needs at the player's Power Level", () => {
    expect(hreGuildRaidPoints(scoring, DAMAGE, 2)).toEqual({
      powerLevel: 2,
      rarities: ["Epic", "Mythic"],
      tiers: [
        { damage: 0, points: [3, 5] },
        { damage: 1, points: [10, 15] },
        { damage: 90, points: [18, 25] },
      ],
    })
  })

  it("is null for a Power Level without damage limits", () => {
    expect(hreGuildRaidPoints(scoring, DAMAGE, 3)).toBeNull()
    expect(hreGuildRaidPoints(scoring, [], 1)).toBeNull()
  })
})
