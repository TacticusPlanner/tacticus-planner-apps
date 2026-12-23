import { describe, expect, it } from "vitest"

import {
  deriveLegendaryEventLifecycle,
  resolveLegendaryEventRunsAt,
} from "@/entities/legendary-event"
import type {
  LegendaryEventRunInputs,
  LegendaryEventRunResolution,
} from "@/entities/legendary-event"

import { utharEvent } from "@/test/fixtures/legendary-events"

import { runTokenSupply } from "./token-supply"
import type { TokenSupplyInput } from "./token-supply"

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const NOW = Date.parse("2026-10-15T12:00:00Z")

const premiumRun = (
  run: 1 | 2 | 3,
  premiumMissions: number
): LegendaryEventRunInputs => ({
  run,
  regularMissions: 0,
  premiumMissions,
  bundlePurchased: false,
  closeShards: 0,
  completedRegularMissions: [],
  completedPremiumMissions: [],
  updatedAt: "2026-10-15T00:00:00Z",
})

const inRun = (run: 1 | 2 | 3): LegendaryEventRunResolution => ({
  kind: "known",
  endedRuns: (run - 1) as 0 | 1 | 2,
  currentRun: run,
  nextRun: run < 3 ? ((run + 1) as 2 | 3) : null,
  nextStartMs: null,
})

/** An upcoming event's lifecycle and resolved runs from its schedule on 2026-10-16. */
const between = (
  eventStageStartDatesUtc: string[],
  points: number
): Pick<TokenSupplyInput, "lifecycle" | "resolution" | "nowMs"> => {
  const nowMs = Date.parse("2026-10-16T00:00:00Z")
  const schedule = { eventStageStartDatesUtc }
  const lifecycle = deriveLegendaryEventLifecycle(schedule, nowMs)
  return {
    lifecycle,
    nowMs,
    resolution: resolveLegendaryEventRunsAt(
      schedule,
      {
        currentEventRun: null,
        currentPoints: points,
        alpha: null,
        beta: null,
        gamma: null,
      },
      nowMs,
      lifecycle
    ),
  }
}

const states = (supply: ReturnType<typeof runTokenSupply>) =>
  supply?.map((run) => [run.run, run.state, run.total])

/** The worked supply: Uthar active in run 2 with 76 hours left, observed now. */
const worked = (
  overrides: Partial<TokenSupplyInput> = {}
): TokenSupplyInput => ({
  bank: utharEvent.tokens,
  lifecycle: {
    state: "active",
    runStartMs: NOW + 76 * HOUR - 7 * DAY,
    runEndMs: NOW + 76 * HOUR,
  },
  resolution: inRun(2),
  progress: {
    currentEventTokens: {
      current: 3,
      max: 12,
      nextTokenInSeconds: 5400,
      regenDelayInSeconds: 10_800,
    },
    hasUsedAdForExtraTokenToday: false,
    extraCurrencyPerPayout: null,
  },
  progressObservedAtMs: NOW,
  nowMs: NOW,
  runs: [],
  showPaidOptions: true,
  ...overrides,
})

/** Run 2 active, ending `left` from now, with the next token `next` from now. */
const endingIn = (left: number, next: number, current = 3) =>
  runTokenSupply(
    worked({
      lifecycle: {
        state: "active",
        runStartMs: NOW + left - 7 * DAY,
        runEndMs: NOW + left,
      },
      progress: {
        currentEventTokens: {
          current,
          max: 12,
          nextTokenInSeconds: next / 1000,
          regenDelayInSeconds: 10_800,
        },
        hasUsedAdForExtraTokenToday: false,
        extraCurrencyPerPayout: null,
      },
    })
  )?.[1]

describe("runTokenSupply", () => {
  it("works the Uthar run 2 supply", () => {
    expect(runTokenSupply(worked())).toEqual([
      {
        run: 1,
        state: "done",
        unknownRun: false,
        free: 0,
        ad: 0,
        adTodayPending: false,
        bonusDelivery: 0,
        total: 0,
        unplanned: { ad: 0, bonusDelivery: 0 },
      },
      // 3 + 1 + ⌊(76 h − 1.5 h) ÷ 3 h⌋ = 28 free; ⌊(76 h − 1 ms) ÷ 24 h⌋ + 1 = 4 ad.
      {
        run: 2,
        state: "now",
        unknownRun: false,
        free: 28,
        ad: 4,
        adTodayPending: true,
        bonusDelivery: 0,
        total: 32,
        // Show paid options is on and the run plans no bonus delivery: it could add 6.
        unplanned: { ad: 0, bonusDelivery: 6 },
      },
      {
        run: 3,
        state: "planned",
        unknownRun: false,
        free: 61,
        ad: 7,
        adTodayPending: false,
        bonusDelivery: 0,
        total: 68,
        unplanned: { ad: 0, bonusDelivery: 6 },
      },
    ])
  })

  it("adds bonus delivery when premium is planned for the current run", () => {
    const now = runTokenSupply(worked({ runs: [premiumRun(2, 10)] }))?.[1]

    expect(now).toMatchObject({ bonusDelivery: 6, total: 38 })
  })

  it("adds nothing when premium is already bought", () => {
    const base = worked()
    const now = runTokenSupply({
      ...base,
      runs: [premiumRun(2, 10)],
      progress: { ...base.progress!, extraCurrencyPerPayout: 15 },
    })?.[1]

    expect(now).toMatchObject({ bonusDelivery: 0, total: 32 })
  })

  describe("a what-if that spends more tokens than the bucket holds", () => {
    const spending = (tokens: number, runs?: LegendaryEventRunInputs[]) => {
      const base = worked(runs && { runs })
      const progress = base.progress!
      return runTokenSupply({
        ...base,
        progress: {
          ...progress,
          currentEventTokens: {
            ...progress.currentEventTokens!,
            current: 3 - tokens,
          },
        },
      })
    }

    it("pays with the run's later free tokens first", () => {
      expect(spending(10)?.[1]).toMatchObject({
        free: 18,
        ad: 4,
        adTodayPending: true,
        total: 22,
      })
      expect(spending(10)?.[1]).not.toHaveProperty("overspend")
    })

    it("then pays with ad tokens and bonus delivery", () => {
      expect(spending(30, [premiumRun(2, 10)])?.[1]).toMatchObject({
        free: 0,
        ad: 2,
        bonusDelivery: 6,
        total: 8,
        overspend: { ad: 2, bonusDelivery: 0, unpaid: 0 },
      })
      expect(spending(34, [premiumRun(2, 10)])?.[1]).toMatchObject({
        free: 0,
        ad: 0,
        adTodayPending: false,
        bonusDelivery: 4,
        total: 4,
        overspend: { ad: 4, bonusDelivery: 2, unpaid: 0 },
      })
    })

    it("never supplies fewer than 0 tokens, and leaves the next run alone", () => {
      const supply = spending(40)
      expect(supply?.[1]).toMatchObject({
        free: 0,
        ad: 0,
        total: 0,
        overspend: { ad: 4, bonusDelivery: 0, unpaid: 8 },
      })
      expect(supply?.[2]).toMatchObject({ total: 68 })
    })
  })

  it("adds bonus delivery to a planned run only with paid options on", () => {
    expect(
      runTokenSupply(worked({ runs: [premiumRun(3, 5)] }))?.[2]?.total
    ).toBe(74)
    expect(
      runTokenSupply(
        worked({ runs: [premiumRun(3, 5)], showPaidOptions: false })
      )?.[2]?.total
    ).toBe(68)
  })

  it("counts no ad token for today once it is used", () => {
    const base = worked()
    const now = runTokenSupply({
      ...base,
      progress: { ...base.progress!, hasUsedAdForExtraTokenToday: true },
    })?.[1]

    expect(now).toMatchObject({ ad: 3, adTodayPending: false })
  })

  it("trusts today's ad flag when it was synced earlier the same run day", () => {
    const base = worked()
    // The run ends 76 h from now, so its days turn 4 h from now and 20 h ago.
    const now = runTokenSupply({
      ...base,
      progress: { ...base.progress!, hasUsedAdForExtraTokenToday: true },
      progressObservedAtMs: NOW - 19 * HOUR,
    })?.[1]

    expect(now).toMatchObject({ ad: 3, adTodayPending: false })
  })

  it("counts today's ad again when the used flag was synced the run day before", () => {
    const base = worked()
    const now = runTokenSupply({
      ...base,
      progress: { ...base.progress!, hasUsedAdForExtraTokenToday: true },
      progressObservedAtMs: NOW - 21 * HOUR,
    })?.[1]

    expect(now).toMatchObject({ ad: 4, adTodayPending: true })
  })

  it("counts no ad tokens in any run when the player does not watch ads", () => {
    const supply = runTokenSupply(worked({ watchAds: false }))

    expect(supply?.[1]?.ad).toBe(0)
    expect(supply?.[2]).toMatchObject({ free: 61, ad: 0, total: 61 })
  })

  it("plans an unknown run of 61 when the player does not watch ads", () => {
    const supply = runTokenSupply(
      worked({ ...between([], 12_530), watchAds: false })
    )

    expect(supply?.[0]).toMatchObject({ free: 61, ad: 0, total: 61 })
  })

  it("regenerates from now every 3 hours with a null bucket", () => {
    const base = worked()
    const now = runTokenSupply({
      ...base,
      progress: { ...base.progress!, currentEventTokens: null },
    })?.[1]

    expect(now?.free).toBe(Math.floor(76 / 3))
  })

  it("adds no forced token when the next token comes after the run ends", () => {
    const base = worked({
      lifecycle: {
        state: "active",
        runStartMs: NOW - 7 * DAY + HOUR,
        runEndMs: NOW + HOUR,
      },
    })
    const now = runTokenSupply(base)?.[1]

    // The next token is 1.5 h away, after the run's end in 1 h.
    expect(now?.free).toBe(3)
    expect(now?.ad).toBe(1)
  })

  describe("a token that arrives as the run ends", () => {
    it("is not counted when a tick lands exactly on the run's end", () => {
      // Next token in 0.5 h, run ends in 6.5 h: tokens at 0.5 h and 3.5 h; the one at 6.5 h
      // arrives as the run ends.
      expect(endingIn(6.5 * HOUR, 0.5 * HOUR, 0)?.free).toBe(2)
    })

    it("is not counted when a tick lands in the run's last minute", () => {
      expect(endingIn(6.5 * HOUR, 0.5 * HOUR - 30_000, 0)?.free).toBe(2)
    })

    it("is counted when a tick lands more than a minute before the run's end", () => {
      expect(endingIn(6.5 * HOUR, 0.5 * HOUR - 2 * 60_000, 0)?.free).toBe(3)
    })

    it("counts no token when the next one lands on the run's end", () => {
      expect(endingIn(HOUR, HOUR)?.free).toBe(3)
    })

    it("is not counted with a null bucket either", () => {
      const now = runTokenSupply(
        worked({
          lifecycle: {
            state: "active",
            runStartMs: NOW + 6 * HOUR - 7 * DAY,
            runEndMs: NOW + 6 * HOUR,
          },
          progress: {
            currentEventTokens: null,
            hasUsedAdForExtraTokenToday: false,
            extraCurrencyPerPayout: null,
          },
        })
      )?.[1]

      // Ticks at 3 h and 6 h from now; the one at 6 h arrives as the run ends.
      expect(now?.free).toBe(1)
    })
  })

  it("Uthar between runs: runs 1 and 2 Done, run 3 Next with 68", () => {
    const supply = runTokenSupply(
      worked(between(["2026-03-08T00:00:00Z", "2026-10-04T00:00:00Z"], 13_139))
    )

    expect(states(supply)).toEqual([
      [1, "done", 0],
      [2, "done", 0],
      [3, "next", 68],
    ])
  })

  it("Lysander after run 1: run 1 Done, run 2 Next", () => {
    const supply = runTokenSupply(
      worked(between(["2026-08-30T00:00:00Z"], 12_531))
    )

    expect(states(supply)).toEqual([
      [1, "done", 0],
      [2, "next", 68],
      [3, "planned", 68],
    ])
  })

  it("plans one conservative Next run of 68 when the run is unknown", () => {
    const supply = runTokenSupply(
      worked({ ...between([], 12_530), runs: [premiumRun(1, 10)] })
    )

    expect(supply).toEqual([
      {
        run: 1,
        state: "next",
        unknownRun: true,
        free: 61,
        ad: 7,
        adTodayPending: false,
        bonusDelivery: 0,
        total: 68,
        unplanned: { ad: 0, bonusDelivery: 6 },
      },
    ])
  })

  it("has no supply once every run has ended", () => {
    expect(
      runTokenSupply(
        worked(
          between(
            [
              "2026-03-08T00:00:00Z",
              "2026-06-07T00:00:00Z",
              "2026-09-06T00:00:00Z",
            ],
            14_000
          )
        )
      )
    ).toBeNull()
  })

  it("plans all three runs without a synced entry", () => {
    const supply = runTokenSupply(
      worked({
        lifecycle: { state: "upcoming" },
        resolution: {
          kind: "known",
          endedRuns: 0,
          currentRun: null,
          nextRun: 1,
          nextStartMs: null,
        },
        progress: undefined,
      })
    )

    expect(supply?.map((run) => run.state)).toEqual([
      "next",
      "planned",
      "planned",
    ])
  })

  it("has no supply on an archived event", () => {
    expect(
      runTokenSupply(worked({ lifecycle: { state: "archived" } }))
    ).toBeNull()
  })

  // V1 `le-token-service.spec.ts`, translated: a run that started one day ago with no tokens held.
  describe("V1 parity", () => {
    const started = (daysIn: number, adUsed: boolean) =>
      worked({
        lifecycle: {
          state: "active",
          runStartMs: NOW - daysIn * DAY,
          runEndMs: NOW - daysIn * DAY + 7 * DAY,
        },
        resolution: inRun(1),
        progress: {
          currentEventTokens: null,
          hasUsedAdForExtraTokenToday: adUsed,
          extraCurrencyPerPayout: null,
        },
      })

    it("regenerates 47 free tokens over the 6 days left", () => {
      // V1 counts 48: it also counts the token that arrives as the run ends, which a full run
      // (7 × 8 − 1 ticks) does not, so V2 drops it here too.
      expect(runTokenSupply(started(1, false))?.[0]?.free).toBe(47)
    })

    it("offers 4 ad tokens 2.5 days in after today's ad", () => {
      // V1: getAdTokensRemainingInIteration(event, true, 2.5 days in) === 4.
      expect(runTokenSupply(started(2.5, true))?.[0]?.ad).toBe(4)
    })

    it("plans a later run from the event's served token bank", () => {
      const supply = runTokenSupply({
        ...started(1, false),
        bank: { start: 10, regenSeconds: 2 * 60 * 60, regenAmount: 2 },
      })

      // 10 to start plus (7 × 12 − 1) ticks of 2 tokens.
      expect(supply?.[1]?.free).toBe(176)
    })

    it("plans 61 free and 7 ad tokens for each later run", () => {
      const supply = runTokenSupply(started(1, false))

      expect(supply?.slice(1).map((run) => [run.free, run.ad])).toEqual([
        [61, 7],
        [61, 7],
      ])
    })
  })

  it("leaves out the ad tokens while Watch daily ads is off, and offers them as unplanned", () => {
    const supply = runTokenSupply(worked({ watchAds: false }))

    // Today's ad (not watched) plus one a day for the 3 days after it; a full run's 7.
    expect(supply?.[1]).toMatchObject({
      ad: 0,
      total: 28,
      unplanned: { ad: 4, bonusDelivery: 6 },
    })
    expect(supply?.[2]).toMatchObject({
      ad: 0,
      unplanned: { ad: 7, bonusDelivery: 6 },
    })
  })

  it("offers no bonus delivery once planned, bought or with paid options off", () => {
    expect(
      runTokenSupply(worked({ runs: [premiumRun(3, 10)] }))?.[2]?.unplanned
    ).toEqual({ ad: 0, bonusDelivery: 0 })
    expect(
      runTokenSupply(
        worked({
          progress: {
            currentEventTokens: null,
            hasUsedAdForExtraTokenToday: false,
            extraCurrencyPerPayout: 15,
          },
        })
      )?.[1]?.unplanned
    ).toEqual({ ad: 0, bonusDelivery: 0 })
    expect(
      runTokenSupply(worked({ showPaidOptions: false }))?.[1]?.unplanned
    ).toEqual({ ad: 0, bonusDelivery: 0 })
  })
})
