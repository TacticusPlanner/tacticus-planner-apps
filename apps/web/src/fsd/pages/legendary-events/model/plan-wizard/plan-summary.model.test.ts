import { describe, expect, it } from "vitest"

import { planSummaryFacts, showsFooterSummary } from "./plan-summary.model"

const FIVE = { step: "fiveStars", kind: "points", points: 16_500 } as const
const BLUE = { step: "blueStar", kind: "points", points: 18_250 } as const

/** 5 stars on a roster that ends on 16,995, with eight ticked upgrades bringing `ceiling`. */
const facts = (
  overrides: Partial<Parameters<typeof planSummaryFacts>[0]> = {}
) =>
  planSummaryFacts({
    chosenTarget: FIVE,
    beyond: BLUE,
    options: {
      options: [
        { target: FIVE, verdict: { kind: "reachableNow", spare: 495 } },
      ],
      best: "fiveStars",
    },
    evaluation: { ceiling: 17_989, teams: [], rosters: new Map() },
    recommendations: { status: "unavailable" },
    settling: false,
    withoutUpgradesCeiling: 16_995,
    planAnyway: { offered: false, active: false, ceiling: null, ready: null },
    lostBattleCost: { now: 0, upgraded: 0, plan: 154 },
    ticked: new Set([0, 1, 2, 3, 4, 5, 6, 7]),
    countedUpgrades: 8,
    ...overrides,
  })

describe("planSummaryFacts", () => {
  it("says how far the ticked upgrades leave the next step", () => {
    expect(facts()).toMatchObject({
      toward: { step: "blueStar", short: 261 },
      fromUpgrades: 994,
      tight: false,
    })
    expect(
      facts({ evaluation: { ceiling: 18_300, teams: [], rosters: new Map() } })
    ).toMatchObject({ toward: { step: "blueStar", short: 0 } })
    expect(facts({ ticked: new Set() })).toMatchObject({ toward: null })
  })

  it("says the target itself is short once team changes bring the plan below it", () => {
    expect(
      facts({ evaluation: { ceiling: 16_000, teams: [], rosters: new Map() } })
    ).toMatchObject({ toward: null, points: 16_500, ceiling: 16_000 })
  })

  it("calls a margin one lost battle can cost tight", () => {
    const at = (ceiling: number) =>
      facts({ evaluation: { ceiling, teams: [], rosters: new Map() } })
    expect(at(16_501)).toMatchObject({ tight: true })
    expect(at(16_654)).toMatchObject({ tight: false })
    // Below the target it is short, not tight.
    expect(at(16_400)).toMatchObject({ tight: false })
  })
})

describe("showsFooterSummary", () => {
  it("shows the phone footer summary on every step before Review", () => {
    expect(showsFooterSummary(false, { tooAmbitious: false })).toBe(true)
    expect(showsFooterSummary(false, null)).toBe(true)
  })

  it("leaves it out on Review while the target is reachable", () => {
    expect(showsFooterSummary(true, { tooAmbitious: false })).toBe(false)
    expect(showsFooterSummary(true, null)).toBe(false)
  })

  it("keeps it on Review while the target is out of reach, for the warning and Change target", () => {
    expect(showsFooterSummary(true, { tooAmbitious: true })).toBe(true)
  })
})
