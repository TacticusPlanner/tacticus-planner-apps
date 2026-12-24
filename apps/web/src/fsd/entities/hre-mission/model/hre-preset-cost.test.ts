import { describe, expect, it } from "vitest"

import { hrePresetCosts } from "./hre-preset-cost"

const offer = (
  id: string,
  eventWeek: number,
  priceUsdCents: number,
  eventNumber = 47
) => ({
  id: `realMoneyProduct_${id}`,
  eventKind: "heroReleaseEvent" as const,
  eventNumber,
  eventWeek,
  priceUsdCents,
})
// Event 47's offers: the same prices both weeks.
const offers = [1, 2].flatMap((week) => [
  offer(`hreEventWeeklyPass_w${week}_47`, week, 1599),
  offer(`hreEcBonus_w${week}_47`, week, 999),
  offer(`hreBundle_w${week}_47_SHD`, week, 4999),
  offer(`hreBundle_w${week}_47_small`, week, 999),
])

describe("hrePresetCosts", () => {
  it("sums the week 1 pass and delivery, and both weeks with the largest bundle", () => {
    // $15.99 + $9.99; twice $15.99 + $9.99 + $49.99.
    expect(hrePresetCosts(offers, 47)).toEqual({ light: 2598, heavy: 15_194 })
  })

  it("has no price without the event's own offers", () => {
    expect(hrePresetCosts(offers, 48)).toEqual({ light: null, heavy: null })
    expect(hrePresetCosts(offers, null)).toEqual({ light: null, heavy: null })
    expect(hrePresetCosts(offers.slice(0, 3), 47)).toEqual({
      light: 2598,
      heavy: null,
    })
  })
})
