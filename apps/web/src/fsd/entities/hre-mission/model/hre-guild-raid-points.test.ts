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

  it("pairs each tier's points with its damage range at the player's Power Level, per boss rarity", () => {
    expect(hreGuildRaidPoints(scoring, DAMAGE, 2)).toEqual({
      powerLevel: 2,
      bosses: [
        {
          rarity: "Epic",
          tiers: [
            { from: 0, to: 0, points: 3 },
            { from: 1, to: 89, points: 10 },
            { from: 90, to: null, points: 18 },
          ],
        },
        {
          rarity: "Mythic",
          tiers: [
            { from: 0, to: 0, points: 5 },
            { from: 1, to: 89, points: 15 },
            { from: 90, to: null, points: 25 },
          ],
        },
      ],
    })
  })

  it("ends at the last tier with served points", () => {
    const short = servedGuildRaidScoring({ Epic: [3, 10] }) ?? []
    expect(hreGuildRaidPoints(short, DAMAGE, 2)?.bosses[0]?.tiers).toEqual([
      { from: 0, to: 0, points: 3 },
      { from: 1, to: null, points: 10 },
    ])
  })

  it("is null for a Power Level without damage limits", () => {
    expect(hreGuildRaidPoints(scoring, DAMAGE, 3)).toBeNull()
    expect(hreGuildRaidPoints(scoring, [], 1)).toBeNull()
  })
})
