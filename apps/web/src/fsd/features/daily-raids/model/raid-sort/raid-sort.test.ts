import { upgradeIdSchema } from "@workspace/game-domain"
import { describe, expect, it } from "vitest"

import { isRaidSort, raritySortRank, sortRaidResources } from "./raid-sort"

const upgrade = (rarity: "Common" | "Legendary" | "Mythic") => ({
  kind: "upgrade" as const,
  id: upgradeIdSchema.parse(`u-${rarity}`),
  rarity,
  crafted: false,
})

describe("raritySortRank", () => {
  it("puts shards above every upgrade, upgrades by rarity, and unknown resources last", () => {
    expect(
      raritySortRank({ kind: "shard", unitId: "hero" as never })
    ).toBeGreaterThan(raritySortRank(upgrade("Mythic")))
    expect(raritySortRank(upgrade("Mythic"))).toBeGreaterThan(
      raritySortRank(upgrade("Legendary"))
    )
    expect(raritySortRank(upgrade("Common"))).toBeGreaterThan(
      raritySortRank(undefined)
    )
  })
})

describe("sortRaidResources", () => {
  const ranks = new Map([
    ["common", 0],
    ["shard", 6],
    ["mythic", 5],
    ["legendary-a", 4],
    ["legendary-b", 4],
  ])
  const items = ["common", "legendary-b", "shard", "mythic", "legendary-a"]

  it("keeps the plan's order for time to finish", () => {
    expect(
      sortRaidResources(items, "time", (item) => ranks.get(item) ?? -1)
    ).toEqual(items)
  })

  it("puts the highest rarity first and keeps the plan's order within a rarity", () => {
    expect(
      sortRaidResources(items, "rarity", (item) => ranks.get(item) ?? -1)
    ).toEqual(["shard", "mythic", "legendary-b", "legendary-a", "common"])
  })
})

describe("isRaidSort", () => {
  it("accepts only the known sorts", () => {
    expect(isRaidSort("rarity")).toBe(true)
    expect(isRaidSort("time")).toBe(true)
    expect(isRaidSort("priority")).toBe(false)
    expect(isRaidSort(undefined)).toBe(false)
  })
})
