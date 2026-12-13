import { describe, expect, it } from "vitest"

import { countCapped, tokenDestination } from "./token-chips"

const bucket = (current: number, max: number) => ({
  bucket: { current, max, nextTokenInSeconds: 0 },
})

describe("token chips", () => {
  it("leads Guild Raid, bombs and Onslaught to their pages, and nothing else", () => {
    expect(tokenDestination("guildRaid")).toBe("/dailies/guild-raids")
    expect(tokenDestination("bombTokens")).toBe("/dailies/guild-raids")
    expect(tokenDestination("onslaught")).toBe("/my-game/onslaught")
    expect(tokenDestination("arena")).toBeUndefined()
  })

  it("counts full buckets as capped", () => {
    expect(countCapped([bucket(3, 3), bucket(1, 3), bucket(5, 4)])).toBe(2)
    expect(countCapped([])).toBe(0)
  })
})
