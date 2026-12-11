import { describe, expect, it } from "vitest"

import type { GuildRaidTokens } from "../api/guild-raid-settings.api"
import { fitTokenBands, tokensPerSeason } from "./token-bands"

const defaults: GuildRaidTokens = {
  mode: "Fixed",
  perSeason: 28,
  perDay: 2,
  fullSpendAt: 26,
  warnBelow: 23,
  allowPersonalBands: true,
}

describe("tokensPerSeason", () => {
  it("reads the fixed count", () => {
    expect(tokensPerSeason(defaults, 14)).toBe(28)
  })

  it("multiplies the tokens a day by the season's days of tokens", () => {
    expect(
      tokensPerSeason({ ...defaults, mode: "PerDay", perDay: 3 }, 14)
    ).toBe(42)
  })

  it("falls back to the fixed count when the days are unknown", () => {
    expect(
      tokensPerSeason({ ...defaults, mode: "PerDay", perSeason: 30 }, null)
    ).toBe(30)
  })
})

describe("fitTokenBands", () => {
  it("pulls both bands down when the tokens per season drop below them", () => {
    expect(fitTokenBands({ ...defaults, perSeason: 20 }, 14)).toEqual({
      ...defaults,
      perSeason: 20,
      fullSpendAt: 20,
      warnBelow: 20,
    })
  })

  it("keeps Warn below at or under Full spend at", () => {
    expect(
      fitTokenBands({ ...defaults, fullSpendAt: 10, warnBelow: 15 }, 14)
    ).toMatchObject({ fullSpendAt: 10, warnBelow: 10 })
  })

  it("returns the same settings when they already fit", () => {
    expect(fitTokenBands(defaults, 14)).toBe(defaults)
  })
})
