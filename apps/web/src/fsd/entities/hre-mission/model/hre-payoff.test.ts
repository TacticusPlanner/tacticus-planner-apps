import { describe, expect, it } from "vitest"

import {
  bracketForPick,
  hreChainEffects,
  hrePayoff,
  hrePointsNeeded,
  ohSoCloseCost,
  projectedPoints,
} from "./hre-payoff"
import type { HreChain, HrePayoffRules } from "./hre-payoff"

const mission = (currency: number) => ({
  currency,
  tasks: [{ name: "DealDamage", target: 100, parameters: {} }],
})

const chain = (
  id: string,
  currencies: number[],
  week: number | null = null
): HreChain => ({
  id,
  premium: week !== null,
  week,
  missions: currencies.map(mission),
})

// Made-up rules: round numbers so each source is easy to follow.
const rules: HrePayoffRules = {
  milestones: [
    { points: 100, cumulative: 100 },
    { points: 1000, cumulative: 300 },
    { points: 10000, cumulative: 600 },
  ],
  brackets: [
    {
      upTo: 1,
      daily: 10,
      week1: { currency: 100, shards: 5 },
      week2: { currency: 200, shards: 10 },
    },
    {
      upTo: Infinity,
      daily: 1,
      week1: { currency: 10, shards: 1 },
      week2: { currency: 20, shards: 2 },
    },
  ],
  chests: [
    { cost: 100, shards: 20 },
    { cost: 200, shards: 30 },
    { cost: 400, shards: 40 },
    { cost: 1000, shards: 0 },
  ],
  chains: [
    chain("free_chain_1", [50, 50]),
    chain("premium_chain_week1", [60], 1),
    chain("premium_chain_week2", [60], 2),
  ],
  battlePassDaily: [1, 2],
  battlePassWeeklyPremium: 100,
  steps: [
    { id: "common-0", shards: 25, unlockFor: "Common" },
    { id: "uncommon-2", shards: 50, unlockFor: "Uncommon" },
    { id: "rare-4", shards: 80, unlockFor: "Rare" },
    { id: "rare-5", shards: 120 },
  ],
}

const currencyOf = (payoff: ReturnType<typeof hrePayoff>, id: string) =>
  payoff.sources.find((source) => source.id === id)?.currency

describe("hrePayoff", () => {
  it("adds the free sources and opens crates while the currency lasts", () => {
    const payoff = hrePayoff(
      rules,
      { points: 1000, rank: null, preset: "free" },
      "Common"
    )

    expect(currencyOf(payoff, "milestones")).toBe(300)
    expect(currencyOf(payoff, "chains")).toBe(100)
    // 3 a day for 14 days; 1 a day in the lowest bracket.
    expect(currencyOf(payoff, "battlePass")).toBe(42)
    expect(currencyOf(payoff, "dailyPayouts")).toBe(14)
    expect(currencyOf(payoff, "leaderboardChests")).toBe(30)
    expect(currencyOf(payoff, "premiumPass")).toBe(0)
    expect(payoff.currency).toBe(486)
    // 100 + 200 fit; the 400 crate doesn't.
    expect([payoff.crates, payoff.spent, payoff.crateShards]).toEqual([
      2, 300, 50,
    ])
    expect(payoff.shards).toBe(53)
    expect(payoff.reached?.id).toBe("uncommon-2")
    expect(payoff.next).toEqual({ step: rules.steps[2], shards: 27 })
  })

  it("uses the picked rank's daily payout and chests", () => {
    const payoff = hrePayoff(
      rules,
      { points: 0, rank: 1, preset: "free" },
      "Common"
    )

    expect(currencyOf(payoff, "dailyPayouts")).toBe(140)
    expect(currencyOf(payoff, "leaderboardChests")).toBe(300)
    expect(payoff.chestShards).toBe(15)
  })

  it("adds the week 1 pass and delivery for light, everything for heavy", () => {
    const light = hrePayoff(
      rules,
      { points: 0, rank: null, preset: "light" },
      "Common"
    )
    const heavy = hrePayoff(
      rules,
      { points: 0, rank: null, preset: "heavy" },
      "Common"
    )

    // 180 + 30 × 7 + the week 1 premium chain.
    expect(currencyOf(light, "premiumPass")).toBe(450)
    expect(currencyOf(heavy, "premiumPass")).toBe(900)
    // Payouts × 5, half for one week: light 3 missions (the week 2 chain stays locked) + 2 × 14
    // dailies + 14 payouts + 2 chests = 47; heavy all 4 missions, 48.
    expect(currencyOf(light, "bonusDelivery")).toBe(118)
    expect(currencyOf(heavy, "bonusDelivery")).toBe(240)
    expect(currencyOf(light, "premiumBattlePass")).toBe(0)
    expect(currencyOf(heavy, "premiumBattlePass")).toBe(200)
    expect(currencyOf(heavy, "bundles")).toBe(1500)
  })

  it("starts a Rare hero's steps at its unlock", () => {
    const payoff = hrePayoff(
      rules,
      { points: 1000, rank: null, preset: "free" },
      "Rare"
    )

    expect(payoff.reached).toBeNull()
    expect(payoff.next?.step.id).toBe("rare-4")
  })
})

describe("the hero's own chain", () => {
  // 200 more currency, from missions that start with unlocking the hero (25 shards).
  const withHero: HrePayoffRules = {
    ...rules,
    chains: [
      ...rules.chains,
      { ...chain("bonus_chain", [100, 100]), needsHero: true },
    ],
  }
  const free = { rank: null, preset: "free" } as const

  it("counts only once the event reaches the unlock without it", () => {
    const short = hrePayoff(withHero, { ...free, points: 100 }, "Common")
    const unlocked = hrePayoff(withHero, { ...free, points: 1000 }, "Common")

    // 286 currency opens the first crate: 23 shards, two short of the unlock.
    expect([short.currency, short.reached]).toEqual([286, null])
    expect(unlocked.currency).toBe(686)
  })

  it("doesn't lower the unlock's own points", () => {
    const needed = hrePointsNeeded(withHero, free, "Common")

    expect(needed[0]?.points).toBe(1000)
  })
})

describe("finished missions only", () => {
  it("counts just the missions done of each chain", () => {
    const payoff = hrePayoff(
      rules,
      {
        points: 1000,
        rank: null,
        preset: "light",
        done: { free_chain_1: 1 },
      },
      "Common"
    )

    expect(currencyOf(payoff, "chains")).toBe(50)
    // The pass's own currency stays; its chain has no finished mission.
    expect(currencyOf(payoff, "premiumPass")).toBe(390)
  })
})

describe("ohSoCloseCost", () => {
  const priced = {
    ohSoClose: {
      unlock: { base: 1000, multiplier: 50 },
      ascension: { base: 100, multiplier: 100 },
    },
  }
  const step = { id: "rare-5", shards: 120 } as const

  it("prices a gap of up to 25 shards, by the step it closes", () => {
    const reached = { id: "rare-4", shards: 80 } as const

    expect(ohSoCloseCost(priced, { reached, next: { step, shards: 18 } })).toBe(
      1900
    )
    expect(
      ohSoCloseCost(priced, { reached: null, next: { step, shards: 18 } })
    ).toBe(1900)
    expect(ohSoCloseCost(priced, { reached, next: { step, shards: 4 } })).toBe(
      500
    )
  })

  it("has no price for a wider gap, the last step or an unserved offer", () => {
    expect(
      ohSoCloseCost(priced, { reached: null, next: { step, shards: 40 } })
    ).toBeNull()
    expect(ohSoCloseCost(priced, { reached: null, next: null })).toBeNull()
    expect(
      ohSoCloseCost({}, { reached: null, next: { step, shards: 5 } })
    ).toBeNull()
  })
})

describe("hrePointsNeeded", () => {
  it("names the first milestone that reaches each step, or null", () => {
    const needed = hrePointsNeeded(
      rules,
      { rank: null, preset: "free" },
      "Common"
    )

    expect(needed.map(({ step, points }) => [step.id, points])).toEqual([
      // 186 currency at 0 points opens crate 1: 20 + 3 shards.
      ["common-0", 1000],
      ["uncommon-2", 1000],
      ["rare-4", 10000],
      ["rare-5", null],
    ])
  })
})

describe("bracketForPick", () => {
  it("falls back to the lowest bracket outside the listed ranks", () => {
    expect(bracketForPick(rules.brackets, null).daily).toBe(1)
    expect(bracketForPick(rules.brackets, 1000).daily).toBe(1)
  })
})

describe("projectedPoints", () => {
  it("stretches the pace so far to the whole event", () => {
    expect(projectedPoints(5000, 2, 14)).toBe(35000)
    expect(projectedPoints(5000, 0, 14)).toBe(70000)
  })
})

describe("hreChainEffects", () => {
  const plan = { points: 100, rank: null, preset: "free" } as const
  const effect = (effects: ReturnType<typeof hreChainEffects>, id: string) =>
    effects.chains.find((item) => item.chain.id === id)

  it("tells what each chain adds and where the event ends without them", () => {
    const effects = hreChainEffects(rules, plan, "Common")
    const payoff = hrePayoff(rules, plan, "Common")
    const free = effect(effects, "free_chain_1")

    expect(free).toMatchObject({ currency: 100, state: "counted" })
    expect(effects.without.currency).toBe(payoff.currency - 100)
    // The only counted chain accounts for the whole difference.
    expect(free?.shards).toBe(payoff.shards - effects.without.shards)
  })

  it("shows what a pass chain would add before the spend buys it", () => {
    const locked = effect(
      hreChainEffects(rules, plan, "Common"),
      "premium_chain_week1"
    )
    expect(locked).toMatchObject({ currency: 60, state: "locked" })
    expect(locked?.shards).toBeGreaterThanOrEqual(0)

    const light = hreChainEffects(rules, { ...plan, preset: "light" }, "Common")
    expect(effect(light, "premium_chain_week1")?.state).toBe("counted")
    expect(effect(light, "premium_chain_week2")?.state).toBe("locked")
  })

  it("holds back the hero's chain until the unlock", () => {
    const hero = { ...chain("bonus_chain", [500]), needsHero: true }
    const withHero = { ...rules, chains: [...rules.chains, hero] }
    const unreachable = [{ id: "common-0", shards: 9999, unlockFor: "Common" }]
    expect(
      effect(
        hreChainEffects(
          { ...withHero, steps: unreachable as typeof rules.steps },
          plan,
          "Common"
        ),
        "bonus_chain"
      )
    ).toMatchObject({ state: "needsHero", shards: 0 })
    const counted = effect(
      hreChainEffects(withHero, { ...plan, points: 1000 }, "Common"),
      "bonus_chain"
    )
    expect(counted?.state).toBe("counted")
    expect(counted?.shards).toBeGreaterThan(0)
  })
})
