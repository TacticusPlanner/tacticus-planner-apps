import i18n from "i18next"
import { describe, expect, it } from "vitest"

import { detailsText } from "./history-details-text"
import type { SeasonDetails } from "./history-view"

const details = (overrides: Partial<SeasonDetails> = {}): SeasonDetails => ({
  season: 114,
  live: false,
  matched: true,
  players: [{ key: "a", label: "Abe", style: "primary", pi: 1.17, rank: 2 }],
  median: 0.96,
  ranked: 24,
  ...overrides,
})
const text = async (overrides?: Partial<SeasonDetails>) => {
  await i18n.loadNamespaces("guildPerformance")
  return detailsText(
    i18n.getFixedT("en", "guildPerformance"),
    details(overrides),
    "en"
  )
}

describe("detailsText", () => {
  it("says each player's PI and rank, then the median", async () => {
    expect(await text()).toBe(
      "Season 114: Abe 1.17, 2nd of 24; Guild median 0.96"
    )
  })

  it("says that a player missed the season, and leaves out what is unknown", async () => {
    const [abe] = details().players
    expect(
      await text({
        players: [{ ...abe!, pi: null, rank: null }],
        median: null,
        ranked: null,
      })
    ).toBe("Season 114: Abe No hits")
  })

  it("says that nothing in the season matches the filter", async () => {
    expect(await text({ matched: false })).toBe(
      "Season 114: No hits match this filter"
    )
  })
})
