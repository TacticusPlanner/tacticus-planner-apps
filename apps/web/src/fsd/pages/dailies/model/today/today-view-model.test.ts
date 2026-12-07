import { battleIdSchema } from "@workspace/game-domain"
import { describe, expect, it } from "vitest"

import { todayEnergyUsage } from "@/features/daily-raids"
import { battle, offPlanBattle, ready } from "@/test/fixtures/daily-raids"

import {
  BONUS_LIMIT,
  BONUS_STEP,
  buildTodayView,
  todaysAttemptProgress,
} from "./today-view-model"

describe("buildTodayView", () => {
  it("shows the top 3 bonus entries below the limit, then up to 10 more per step", () => {
    const base = ready()
    // 25 bonus entries: 3, then 3 + 10 = 13, then 23, then the last 2.
    const raids = ready({
      bonus: {
        ...base.bonus,
        entries: Array.from({ length: 25 }, (_, index) => ({
          ...base.bonus.entries[0]!,
          resourceId: `B${index}` as never,
        })),
      },
    })

    const first = buildTodayView(raids)
    expect(first.bonusShown).toHaveLength(BONUS_LIMIT)
    expect(first.bonusMoreCount).toBe(10)
    expect(first.bonusCanShowLess).toBe(false)

    const second = buildTodayView(raids, {
      bonusShownCount: BONUS_LIMIT + BONUS_STEP,
    })
    expect(second.bonusShown).toHaveLength(13)
    expect(second.bonusMoreCount).toBe(10)
    expect(second.bonusCanShowLess).toBe(true)

    const third = buildTodayView(raids, {
      bonusShownCount: BONUS_LIMIT + 2 * BONUS_STEP,
    })
    expect(third.bonusShown).toHaveLength(23)
    expect(third.bonusMoreCount).toBe(2)
    expect(third.bonusCanShowLess).toBe(true)

    const all = buildTodayView(raids, {
      bonusShownCount: BONUS_LIMIT + 3 * BONUS_STEP,
    })
    expect(all.bonusShown).toHaveLength(25)
    expect(all.bonusMoreCount).toBe(0)
    expect(all.bonusCanShowLess).toBe(true)
  })

  it("with Combine goals, cuts Bonus raids from the pooled-urgency order and renders one combined list", () => {
    const base = ready()
    const bonusEntry = (resourceId: string) => ({
      ...base.bonus.entries[0]!,
      resourceId: resourceId as never,
    })
    const view = buildTodayView(
      ready({
        bonus: {
          ...base.bonus,
          entries: ["A", "B", "C", "D"].map(bonusEntry),
        },
        combineGoals: true,
        resourceUrgencyByResource: new Map([
          ["A", { days: 1, energyTotal: 10 }],
          ["B", { days: 5, energyTotal: 500 }],
          ["C", { days: 2, energyTotal: 20 }],
          ["D", { days: 9, energyTotal: 900 }],
        ]),
      })
    )

    expect(view.bonusShown.map((entry) => entry.resourceId)).toEqual([
      "D",
      "B",
      "C",
    ])
    expect(view.scheduleProps.grouping).toBe("combined")
    // Cards read the have/need over every goal, keyed by resource alone.
    expect(view.scheduleProps.resourceProgress.get("U1")).toEqual({
      owned: 265,
      target: 500,
    })
  })

  it("shows every bonus entry once the energy limit is reached, with no Show more", () => {
    const view = buildTodayView(
      ready({ dailyEnergy: 288, realEnergyUsedToday: 288 })
    )

    expect(view.selection.planEntries).toEqual([])
    // raidsLeftToday: 2 plan entries + 4 bonus entries.
    expect(view.bonusShown).toHaveLength(6)
    expect(view.bonusMoreCount).toBe(0)
    expect(view.bonusCanShowLess).toBe(false)
    expect(view.energy.overLimit).toBe(true)
  })

  it("counts only location rows with real attempts left", () => {
    const exhausted = battleIdSchema.parse("B9")
    const base = ready()
    const view = buildTodayView(
      ready({
        today: {
          ...base.today,
          entries: [
            ...base.today.entries,
            { ...base.today.entries[0]!, battleId: exhausted },
          ],
        },
        attemptsLeftByBattle: new Map([
          [battle, 3],
          [exhausted, 0],
        ]),
      })
    )

    // Two entries at B1 (one per goal), the B9 entry is spent.
    expect(view.planNodeCount).toBe(2)
  })

  it("prefers the plan's resource for a node, first entry first", () => {
    const view = buildTodayView(ready())

    // B1 is farmed for U1 (Ceramite) by the first plan entry, ahead of the bonus entries there.
    expect(view.planResourceByBattle.get(battle)?.label).toBe("Ceramite")
    // B2 is only in the catalog index, which the attempts card reads separately.
    expect(view.planResourceByBattle.has(offPlanBattle)).toBe(false)
  })

  it("rounds today's Onslaught runs up to whole tokens", () => {
    const base = ready()
    const view = buildTodayView(
      ready({
        today: {
          ...base.today,
          onslaughtEntries: [
            { goalId: "g1", runs: 1.2, expectedShards: 6 },
            { goalId: "g2", runs: 0.5, expectedShards: 2 },
          ],
        },
      })
    )

    expect(view.onslaughtRuns.map((run) => run.unit.unitId)).toEqual([
      "bellator",
      "alephNull",
    ])
    // 1.2 + 0.5 = 1.7 expected runs need 2 whole tokens.
    expect(view.onslaughtTokens).toBe(2)
  })

  it("keeps the energy percentage uncapped", () => {
    const view = buildTodayView(
      ready({ dailyEnergy: 638, realEnergyUsedToday: 663 })
    )

    // 663 / 638 = 103.9%.
    expect(view.energy.percent).toBeCloseTo(103.9, 1)
    expect(view.energy.overLimit).toBe(true)
  })

  it("treats a daily energy of 0 as no limit", () => {
    const view = buildTodayView(
      ready({ dailyEnergy: 0, realEnergyUsedToday: 400 })
    )

    expect(view.energy).toEqual({
      used: 400,
      daily: 0,
      percent: 0,
      overLimit: false,
    })
    expect(view.selection.planEntries).toHaveLength(2)
  })

  it("totals today's attempts", () => {
    const nodes = ["N1", "N2", "N3", "N4", "N5"].map((id) =>
      battleIdSchema.parse(id)
    )
    const view = buildTodayView(
      ready({
        todaysAttempts: [6, 6, 10, 5, 2].map((attemptsUsed, index) => ({
          battleId: nodes[index]!,
          attemptsUsed,
          attemptsLeft: 0,
        })),
      })
    )

    // 6 + 6 + 10 + 5 + 2 = 29 attempts over 5 nodes.
    expect(view.attempts).toEqual({ rows: 5, total: 29 })
  })

  it("passes the energy used of the daily energy and the location emphasis through", () => {
    const view = buildTodayView(ready())

    expect(view.energy).toMatchObject({ used: 120, daily: 288 })
    expect(view.scheduleProps.emphasis).toBe("location")
  })

  it("reads its energy from todayEnergyUsage, as the Home raids card does", () => {
    const raids = ready({ dailyEnergy: 288, realEnergyUsedToday: 300 })

    expect(buildTodayView(raids).energy).toEqual(todayEnergyUsage(raids))
  })
})

describe("todaysAttemptProgress", () => {
  const raids = {
    resourceTotals: new Map([
      ["U1", { owned: 14, target: 24 }],
      ["U2", { owned: 30, target: 24 }],
      ["U3", { owned: 0, target: 0 }],
    ]),
  }

  it("returns the have/need, done once the holding covers the need", () => {
    expect(todaysAttemptProgress(raids, "U1")).toEqual({
      owned: 14,
      target: 24,
      done: false,
    })
    expect(todaysAttemptProgress(raids, "U2")).toEqual({
      owned: 30,
      target: 24,
      done: true,
    })
  })

  it("returns nothing for a resource no goal needs", () => {
    expect(todaysAttemptProgress(raids, "U3")).toBeUndefined()
    expect(todaysAttemptProgress(raids, "missing")).toBeUndefined()
    expect(todaysAttemptProgress(raids, undefined)).toBeUndefined()
  })
})
