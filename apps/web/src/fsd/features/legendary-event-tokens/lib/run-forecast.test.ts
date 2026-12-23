import { describe, expect, it } from "vitest"

import type {
  LegendaryEventRewards,
  LegendaryEventRunInputs,
} from "@/entities/legendary-event"
import { utharEvent } from "@/test/fixtures/legendary-events"

import {
  forecastHeadline,
  forecastRuns,
  goalsDoneFigures,
  leftoverThroughRun,
  ohSoCloseHint,
  stepReachedBefore,
} from "./run-forecast"
import type { RunForecast, ForecastInput } from "./run-forecast"
import type { RunSupply } from "./token-supply"

const runInputs = (
  run: 1 | 2 | 3,
  regularMissions: number,
  premiumMissions = 0,
  bundlePurchased = false,
  closeShards = 0
): LegendaryEventRunInputs => ({
  run,
  regularMissions,
  premiumMissions,
  bundlePurchased,
  closeShards,
  completedRegularMissions: [],
  completedPremiumMissions: [],
  updatedAt: "2026-10-15T00:00:00Z",
})

const supply = (
  run: 1 | 2 | 3,
  state: RunSupply["state"],
  total: number
): RunSupply => ({
  run,
  state,
  unknownRun: false,
  free: total,
  ad: 0,
  adTodayPending: false,
  bonusDelivery: 0,
  total,
  unplanned: { ad: 0, bonusDelivery: 0 },
})

const workedPoints = [240, 248, 252, 191, 140, 65].map((points) => ({ points }))

/** The worked forecast: Uthar in run 2 (32 tokens left), run 3 planned (68), Stage 3's inputs. */
const worked = (overrides: Partial<ForecastInput> = {}): ForecastInput => ({
  rewards: utharEvent.rewards,
  ohSoCloseOffer: utharEvent.ohSoCloseOffer,
  progress: {
    currentPoints: 5000,
    currentCurrency: 120,
    currentClaimedChestIndex: 10,
    currentShards: 250,
    extraCurrencyPerPayout: null,
  },
  supply: [
    supply(1, "done", 0),
    supply(2, "now", 32),
    supply(3, "planned", 68),
  ],
  // The event unit is not in the synced roster: steps start at Unlock.
  fromStep: "unlock",
  tokens: workedPoints,
  runs: [runInputs(1, 10), runInputs(2, 6), runInputs(3, 10, 0, true)],
  showPaidOptions: true,
  ...overrides,
})

/** Every run stored with nothing planned (a run without stored inputs plans all 10 free missions). */
const NO_RUN_INPUTS = ([1, 2, 3] as const).map((run) => runInputs(run, 0))

describe("forecastRuns", () => {
  it("works the Uthar forecast", () => {
    const { runs, markers } = forecastRuns(worked())
    const [run1, run2, run3] = runs

    expect(run1).toMatchObject({
      state: "done",
      tokensUsed: 0,
      endingPoints: 5000,
    })
    expect(run2).toMatchObject({
      state: "now",
      tokensUsed: 6,
      tokensLeftOver: 26,
      pointsEarned: 1136,
      endingPoints: 6136,
      // Milestones 13 at 5,500 and 14 at 6,000 pay 85 + 90, no bonus: 295 in hand opens chest 11
      // (260; 35 left).
      currencyEarned: 175,
      missionCurrency: 0,
      endingCurrency: 35,
      chestsOpened: 1,
      chestsClaimed: 11,
      endingShards: 275,
      stepsReached: [],
      next: { step: "unlock", threshold: 400 },
      // 125 > 75: no Oh So Close hint.
      shardsMissing: 125,
      ohSoClose: null,
    })
    expect(run3).toMatchObject({
      state: "planned",
      tokensUsed: 0,
      tokensLeftOver: 68,
      pointsEarned: 0,
      endingPoints: 6136,
      // 10 × 25 missions + the 300 bundle: 585 in hand, chests 12 (280; 305 left) and 13 (300; 5
      // left) open.
      missionCurrency: 250,
      bundleCurrency: 300,
      currencyEarned: 550,
      endingCurrency: 5,
      chestsOpened: 2,
      chestsClaimed: 13,
      endingShards: 325,
      next: { step: "unlock", threshold: 400 },
      shardsMissing: 75,
      // 500 + 75 × 100.
      ohSoClose: { shards: 75, blackstone: 8000 },
    })
    expect(markers.map((marker) => marker.milestones)).toEqual([
      [],
      [],
      [{ milestone: 13, payout: 85 }],
      [],
      [{ milestone: 14, payout: 90 }],
      [],
    ])
  })

  it("adds the payout bonus from the synced premium track", () => {
    const run2 = forecastRuns(
      worked({
        progress: { ...worked().progress!, extraCurrencyPerPayout: 15 },
      })
    ).runs[1]

    // (85 + 15) + (90 + 15).
    expect(run2?.currencyEarned).toBe(205)
  })

  it("carries the plan into the next run when it is longer than the run", () => {
    const tokens = Array.from({ length: 40 }, () => ({ points: 10 }))
    const [, run2, run3] = forecastRuns(worked({ tokens })).runs

    expect(run2).toMatchObject({
      tokensUsed: 32,
      tokensLeftOver: 0,
      pointsEarned: 320,
    })
    expect(run3).toMatchObject({
      tokensUsed: 8,
      tokensLeftOver: 60,
      pointsEarned: 80,
    })
  })

  it("opens the chests synced currency already covers in the current run", () => {
    const run2 = forecastRuns(
      worked({
        progress: { ...worked().progress!, currentCurrency: 300 },
        tokens: [],
      })
    ).runs[1]

    // Chest 11 costs 260: the synced 300 opens it before any token is played.
    expect(run2).toMatchObject({
      chestsOpened: 1,
      endingCurrency: 40,
      endingShards: 275,
    })
  })

  it("ignores paid inputs with paid options off", () => {
    const run3 = forecastRuns(
      worked({
        runs: [runInputs(3, 10, 10, true, 50)],
        showPaidOptions: false,
      })
    ).runs[2]

    // Run 2 opens chest 11 (275 shards, 35 left); 35 + 250 opens chest 12 (300 shards); the 50
    // Oh So Close shards are not added.
    expect(run3).toMatchObject({ missionCurrency: 250, bundleCurrency: 0 })
    expect(run3?.endingShards).toBe(300)
  })

  it("adds a planned run's Oh So Close shards", () => {
    const run3 = forecastRuns(worked({ runs: [runInputs(3, 0, 0, false, 75)] }))
      .runs[2]

    // Run 2 ends at 275 shards (chest 11).
    expect(run3?.endingShards).toBe(350)
  })

  it("starts from zero without a synced entry", () => {
    const { runs } = forecastRuns(
      worked({
        progress: undefined,
        supply: [
          supply(1, "next", 68),
          supply(2, "planned", 68),
          supply(3, "planned", 68),
        ],
        tokens: [{ points: 100 }],
        runs: NO_RUN_INPUTS,
      })
    )

    // Milestone 1 at 100 points pays 25: not enough for chest 1 (60).
    expect(runs[0]).toMatchObject({
      endingPoints: 100,
      endingCurrency: 25,
      chestsClaimed: 0,
    })
  })

  it("marks an ascension step on the token that reaches it", () => {
    // 395 shards: the first chest opened completes Unlock.
    const { runs, markers } = forecastRuns(
      worked({
        progress: {
          ...worked().progress!,
          currentShards: 395,
          currentCurrency: 200,
        },
        tokens: [{ points: 600 }],
      })
    )

    expect(markers[0]?.steps).toEqual(["unlock"])
    expect(runs[1]?.stepsReached).toEqual(["unlock"])
  })

  it("reports every step reached", () => {
    const run2 = forecastRuns(
      worked({ progress: { ...worked().progress!, currentShards: 1300 } })
    ).runs[1]

    expect(run2).toMatchObject({
      next: { step: "fullyAscended" },
      shardsMissing: 0,
    })
  })

  describe("past the last step", () => {
    /** Uthar with 840 currency in hand: chests 11 (260), 12 (280) and 13 (300) open at once. */
    const openThree = (
      overrides: Partial<NonNullable<ForecastInput["progress"]>>,
      fromStep: ForecastInput["fromStep"] = "unlock"
    ) =>
      forecastRuns(
        worked({
          progress: {
            ...worked().progress!,
            currentCurrency: 840,
            ...overrides,
          },
          fromStep,
          tokens: [],
          runs: NO_RUN_INPUTS,
        })
      ).runs

    it("counts the chests opened after Two blue stars is reached mid-run", () => {
      // 1,250 shards: chest 11 → 1,275, chest 12 → 1,300 (Two blue stars at 1,300 from Unlock),
      // chest 13 → 1,325, the one chest past it.
      const [run1, run2, run3] = openThree({ currentShards: 1250 })

      expect(run1?.pastLastStep).toBeNull()
      expect(run2).toMatchObject({
        chestsOpened: 3,
        endingShards: 1325,
        next: { step: "fullyAscended" },
        pastLastStep: { chests: 1, shards: 25 },
      })
      // Nothing opens in run 3: the figures carry over.
      expect(run3?.pastLastStep).toEqual({ chests: 1, shards: 25 })
    })

    it("counts every chest for a unit already at two blue stars", () => {
      const [run1, run2] = openThree({ currentShards: 0 }, "fullyAscended")

      expect(run1?.pastLastStep).toEqual({ chests: 0, shards: 0 })
      expect(run2?.pastLastStep).toEqual({ chests: 3, shards: 75 })
    })

    it("counts the shards held above the threshold, not only whole chests", () => {
      // An owned unit at Legendary:RedThreeStars: four stars on to two blue stars is 900 shards.
      // 885 + 25 = 910 crosses it with 10 over; the next two chests are past it.
      const run2 = openThree({ currentShards: 885 }, "fourStars")[1]

      expect(run2?.pastLastStep).toEqual({ chests: 2, shards: 60 })
    })

    it("stops at the end of the chest ladder", () => {
      // Chests 53 and 54 (1,500 each) are the last two on Uthar's ladder.
      const run2 = forecastRuns(
        worked({
          progress: {
            ...worked().progress!,
            currentClaimedChestIndex: 52,
            currentCurrency: 10_000,
          },
          fromStep: "fullyAscended",
          tokens: [],
          runs: NO_RUN_INPUTS,
        })
      ).runs[1]

      expect(run2).toMatchObject({
        chestsOpened: 2,
        chestsClaimed: 54,
        pastLastStep: { chests: 2, shards: 300 },
      })
    })
  })

  it("counts steps from the owned unit's next step (Uthar at Legendary:RedThreeStars)", () => {
    // Uthar between runs, unit owned: 25 shards toward 4 stars (120), 17 chests claimed, 60 in hand.
    const { runs, markers } = forecastRuns(
      worked({
        progress: {
          currentPoints: 13_139,
          currentCurrency: 60,
          currentClaimedChestIndex: 17,
          currentShards: 25,
          extraCurrencyPerPayout: null,
        },
        supply: [
          supply(1, "done", 0),
          supply(2, "done", 0),
          supply(3, "next", 68),
        ],
        fromStep: "fourStars",
        // 1,611 points reach milestone 33 at 14,750: payouts 320 + 330 + 340 + 350 + 355.
        tokens: [{ points: 1611 }],
        runs: NO_RUN_INPUTS,
      })
    )
    const run3 = runs[2]!

    expect(run3).toMatchObject({
      endingPoints: 14_750,
      currencyEarned: 1695,
      chestsClaimed: 21,
      endingShards: 125,
      stepsReached: ["fourStars"],
      next: { step: "fiveStars", threshold: 300 },
      shardsMissing: 175,
    })
    expect(markers[0]?.steps).toEqual(["fourStars"])
    // From Unlock the same shards would still be 275 short of Unlock.
    expect(
      forecastRuns({ ...worked(), fromStep: "unlock" }).runs[1]?.next
    ).toMatchObject({ step: "unlock" })
  })

  it("starts an owned unit from the chests its shards account for (REQ-350)", () => {
    // Farsight at red 4 stars with 105 shards has opened 25 chests, but the sync said 37: the
    // forecast ended at chest 44, 100 shards short of the blue star.
    const { runs } = forecastRuns(
      worked({
        progress: {
          currentPoints: 15_091,
          currentCurrency: 165,
          currentClaimedChestIndex: 37,
          currentShards: 105,
          extraCurrencyPerPayout: null,
        },
        supply: [
          supply(1, "done", 0),
          supply(2, "done", 0),
          supply(3, "next", 68),
        ],
        fromStep: "fiveStars",
        tokens: [{ points: 4971 }],
        runs: [runInputs(3, 10)],
      })
    )

    expect(runs[2]).toMatchObject({
      endingPoints: 20_062,
      currencyEarned: 9355,
      chestsOpened: 16,
      chestsClaimed: 41,
      endingCurrency: 120,
      stepsReached: ["fiveStars", "blueStar"],
      next: { step: "mythic" },
    })
  })

  it("plans one Next block without run inputs while the run is unknown", () => {
    const { runs } = forecastRuns(
      worked({
        supply: [{ ...supply(1, "next", 68), unknownRun: true }],
        runs: [runInputs(1, 10, 10, true, 50)],
      })
    )

    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({
      state: "next",
      tokensUsed: 6,
      tokensLeftOver: 62,
      missionCurrency: 0,
      bundleCurrency: 0,
      endingPoints: 6136,
    })
  })

  // V1 `le-round-outcome-forecast.service.spec.ts`, translated: Dante's first two milestones and
  // chests, 330 shards held, rounds 1 and 2 finished, round 3 upcoming.
  describe("V1 parity", () => {
    const dante = {
      ...utharEvent.rewards,
      shardsPerChest: 25,
      pointsMilestones: [
        { milestone: 1, cumulativePoints: 100, engramPayout: 25 },
        { milestone: 2, cumulativePoints: 250, engramPayout: 30 },
      ],
      chestsMilestones: [
        { chestLevel: 1, engramCost: 60 },
        { chestLevel: 2, engramCost: 80 },
        { chestLevel: 3, engramCost: 100 },
      ],
    } as LegendaryEventRewards
    const v1 = (overrides: Partial<ForecastInput> = {}) =>
      forecastRuns({
        rewards: dante,
        ohSoCloseOffer: utharEvent.ohSoCloseOffer,
        progress: {
          currentPoints: 0,
          currentCurrency: 0,
          currentClaimedChestIndex: -1,
          currentShards: 330,
          extraCurrencyPerPayout: null,
        },
        supply: [
          supply(1, "done", 0),
          supply(2, "done", 0),
          supply(3, "next", 68),
        ],
        fromStep: "unlock",
        tokens: [],
        runs: NO_RUN_INPUTS,
        showPaidOptions: true,
        ...overrides,
      }).runs[2]

    it("applies point milestones, missions and chests to an upcoming run", () => {
      const round3 = v1({ tokens: [{ points: 250 }], runs: [runInputs(3, 10)] })

      expect(round3).toMatchObject({
        tokensUsed: 1,
        pointsEarned: 250,
        currencyEarned: 305,
        chestsOpened: 3,
        // V1 reports 5 shards past Unlock; V2 keeps the cumulative count.
        endingShards: 405,
        stepsReached: ["unlock"],
        next: { step: "fourStars" },
        shardsMissing: 115,
      })
    })

    it("offers Oh So Close for an Unlock gap of 70 at 500 + 100 per shard", () => {
      expect(v1()?.ohSoClose).toEqual({ shards: 70, blackstone: 7500 })
    })

    it("prices a promotion gap at 500 + 50 per shard", () => {
      // V1's Red 3★ with 50 shards toward four stars is 450 cumulative shards.
      const round3 = v1({
        progress: {
          currentPoints: 0,
          currentCurrency: 0,
          currentClaimedChestIndex: -1,
          currentShards: 450,
          extraCurrencyPerPayout: null,
        },
      })

      expect(round3?.ohSoClose).toEqual({ shards: 70, blackstone: 4000 })
    })
  })
})

describe("ohSoCloseHint", () => {
  it("is offered only within 75 shards", () => {
    expect(
      ohSoCloseHint(
        {
          step: "unlock",
          threshold: 400,
          shardsTowardStep: 340,
          stepSize: 400,
        },
        340,
        utharEvent.ohSoCloseOffer
      )
    ).toEqual({ shards: 60, blackstone: 6500 })
    expect(
      ohSoCloseHint(
        {
          step: "unlock",
          threshold: 400,
          shardsTowardStep: 300,
          stepSize: 400,
        },
        300,
        utharEvent.ohSoCloseOffer
      )
    ).toBeNull()
    expect(
      ohSoCloseHint({ step: "fullyAscended" }, 1300, utharEvent.ohSoCloseOffer)
    ).toBeNull()
  })

  it("prices the gap by the event's served offer", () => {
    const offer = {
      unlock: { base: 200, multiplier: 80 },
      ascension: { base: 300, multiplier: 40 },
    }
    const goal = { threshold: 400, shardsTowardStep: 350, stepSize: 400 }
    expect(ohSoCloseHint({ ...goal, step: "unlock" }, 350, offer)).toEqual({
      shards: 50,
      blackstone: 4200,
    })
    expect(ohSoCloseHint({ ...goal, step: "fourStars" }, 350, offer)).toEqual({
      shards: 50,
      blackstone: 2300,
    })
  })
})

describe("forecastHeadline", () => {
  const run = (n: number, state: RunForecast["state"]) =>
    ({ run: n, state }) as RunForecast

  it("names the chosen run, else the run in progress or next, else the last", () => {
    const runs = [run(1, "done"), run(2, "now"), run(3, "planned")]
    expect(forecastHeadline(runs, 3)?.run).toBe(3)
    expect(forecastHeadline(runs, null)?.run).toBe(2)
    expect(
      forecastHeadline([run(1, "done"), run(2, "done")], undefined)?.run
    ).toBe(2)
    expect(forecastHeadline([], 1)).toBeUndefined()
  })
})

describe("stepReachedBefore", () => {
  it("names the step reached before the next one", () => {
    expect(stepReachedBefore("blueStar")).toBe("fiveStars")
    expect(stepReachedBefore("unlock")).toBeUndefined()
    expect(stepReachedBefore("fullyAscended")).toBeUndefined()
  })
})

describe("goalsDoneFigures (LE audit 4, N4)", () => {
  const run = {
    run: 2 as const,
    endingPoints: 16_356,
    endingCurrency: 4520,
    chestsClaimed: 11,
    endingShards: 275,
  }

  it("gives the run's with-goals figures when any of them differs", () => {
    expect(
      goalsDoneFigures(run, [
        {
          ...run,
          endingPoints: 16_468,
          endingCurrency: 4930,
          chestsClaimed: 12,
          endingShards: 300,
        } as unknown as RunForecast,
      ])
    ).toEqual({ points: 16_468, currency: 4930, chests: 12, shards: 300 })
  })

  it("is null when the goals change nothing or the run is missing", () => {
    expect(goalsDoneFigures(run, [run as unknown as RunForecast])).toBeNull()
    expect(goalsDoneFigures(run, [])).toBeNull()
    expect(goalsDoneFigures(run, undefined)).toBeNull()
  })
})

describe("leftoverThroughRun (LE audit 4, N5)", () => {
  const runs = [
    { run: 1 as const, tokensLeftOver: 0 },
    { run: 2 as const, tokensLeftOver: 12 },
    { run: 3 as const, tokensLeftOver: 75 },
  ]
  const leftover = { tokens: 87, laneId: "alpha" as const }

  it("counts only the runs through the wizard's target run", () => {
    expect(leftoverThroughRun(leftover, runs, 2)).toEqual({
      tokens: 12,
      laneId: "alpha",
    })
    expect(leftoverThroughRun(leftover, runs, 1)).toBeNull()
  })

  it("keeps the view's leftover without a target run", () => {
    expect(leftoverThroughRun(leftover, runs, undefined)).toBe(leftover)
  })
})
