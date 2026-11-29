import { describe, expect, it } from "vitest"

import { filterKey } from "./guild-raid-performance.queries"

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
