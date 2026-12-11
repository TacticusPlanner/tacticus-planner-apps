import { describe, expect, it } from "vitest"

import {
  excludedKey,
  filterKey,
  guildRaidPerformanceQueries,
} from "./guild-raid-performance.queries"

const base = {
  encounters: "Boss",
  damage: "Battle",
  kills: "Exclude",
} as const

describe("filterKey", () => {
  it("gives equal picks the same key whatever their order", () => {
    const magnus = {
      bossId: "guildBossAvatarMagnus",
      difficulty: "Legendary",
    } as const
    const mortarion = {
      bossId: "guildBossAvatarMortarion",
      difficulty: "Mythic",
    } as const

    expect(filterKey({ ...base, bosses: [magnus, mortarion] })).toBe(
      filterKey({ ...base, bosses: [mortarion, magnus] })
    )
  })

  it("keeps the automatic pick apart from an empty pick", () => {
    expect(filterKey({ ...base, bosses: null })).not.toBe(
      filterKey({ ...base, bosses: [] })
    )
  })
})

describe("excludedKey", () => {
  it("gives equal exclusions the same key whatever their order", () => {
    expect(excludedKey(["b", "a", "b"])).toBe(excludedKey(["a", "b"]))
    expect(excludedKey([])).toBe("")
  })

  it("gives different exclusions different keys", () => {
    const filter = { ...base, bosses: null }
    expect(excludedKey(["a"])).not.toBe(excludedKey(["b"]))
    expect(excludedKey(["a"])).not.toBe(excludedKey(["a", "b"]))
    expect(
      guildRaidPerformanceQueries.summary("latest", filter, ["a"]).queryKey
    ).not.toEqual(
      guildRaidPerformanceQueries.summary("latest", filter, ["b"]).queryKey
    )
    expect(
      guildRaidPerformanceQueries.hits(114, filter, ["a"]).queryKey
    ).not.toEqual(guildRaidPerformanceQueries.hits(114, filter, ["b"]).queryKey)
  })

  it("keeps the summary with and without exclusions apart", () => {
    const filter = { ...base, bosses: null }
    expect(
      guildRaidPerformanceQueries.summary("latest", filter, ["a"]).queryKey
    ).not.toEqual(
      guildRaidPerformanceQueries.summary("latest", filter).queryKey
    )
    expect(
      guildRaidPerformanceQueries.hits(114, filter, ["b", "a"]).queryKey
    ).toEqual(
      guildRaidPerformanceQueries.hits(114, filter, ["a", "b"]).queryKey
    )
  })
})

describe("tokens query", () => {
  it("is one entry under the raid data, so the toolbar's refresh reaches it", () => {
    const { queryKey } = guildRaidPerformanceQueries.tokens()
    expect(queryKey).toEqual(["guild-raid-performance", "tokens"])
    expect(guildRaidPerformanceQueries.tokens().queryKey).toEqual(queryKey)
  })
})
