import { describe, expect, it } from "vitest"

import { byRarityThenSet, encounterRows } from "./leaderboard-view"

const enemy = (
  difficulty: "Legendary" | "Mythic",
  set: number,
  encounterIndex: number
) => ({
  difficulty,
  set,
  encounterIndex,
  id: `${difficulty}-${set}-${encounterIndex}`,
})

describe("encounterRows", () => {
  it("puts the highest rarity first, a rarity's sets in fight order, each as left prime, boss, right prime", () => {
    const rows = encounterRows([
      enemy("Legendary", 1, 0),
      enemy("Legendary", 0, 2),
      enemy("Legendary", 0, 0),
      enemy("Legendary", 0, 1),
      enemy("Mythic", 0, 0),
    ])

    expect(
      rows.map((row) => [row.left?.id, row.boss?.id, row.right?.id])
    ).toEqual([
      [undefined, "Mythic-0-0", undefined],
      ["Legendary-0-1", "Legendary-0-0", "Legendary-0-2"],
      [undefined, "Legendary-1-0", undefined],
    ])
  })

  it("keeps a set whose boss has no hits for its primes", () => {
    const [row] = encounterRows([enemy("Legendary", 2, 1)])

    expect(row).toMatchObject({ boss: null, right: null })
    expect(row?.left?.id).toBe("Legendary-2-1")
  })
})

describe("byRarityThenSet", () => {
  it("sorts Mythic before Legendary, then by set", () => {
    const sorted = [
      enemy("Legendary", 1, 0),
      enemy("Mythic", 2, 0),
      enemy("Legendary", 0, 0),
      enemy("Mythic", 0, 0),
    ].toSorted(byRarityThenSet)

    expect(sorted.map((item) => item.id)).toEqual([
      "Mythic-0-0",
      "Mythic-2-0",
      "Legendary-0-0",
      "Legendary-1-0",
    ])
  })
})
