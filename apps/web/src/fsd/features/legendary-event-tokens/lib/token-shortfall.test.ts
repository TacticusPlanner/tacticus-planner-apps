import { describe, expect, it } from "vitest"

import { utharEvent } from "@/test/fixtures/legendary-events"

import { forecastRuns } from "./run-forecast"
import type { ForecastInput } from "./run-forecast"
import { tokenShortfall } from "./token-shortfall"
import type { RunSupply } from "./token-supply"

const supply = (
  run: 1 | 2 | 3,
  state: RunSupply["state"],
  total: number,
  unplanned: RunSupply["unplanned"] = { ad: 0, bonusDelivery: 0 }
): RunSupply => ({
  run,
  state,
  unknownRun: false,
  free: total,
  ad: 0,
  adTodayPending: false,
  bonusDelivery: 0,
  total,
  unplanned,
})

/** Uthar run 2 with `now` tokens left and a plan of `planned` tokens of 300 points each. */
const input = ({
  now = 4,
  planned = 60,
  unplanned,
}: {
  now?: number
  planned?: number
  unplanned?: RunSupply["unplanned"]
} = {}): ForecastInput => ({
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
    supply(2, "now", now, unplanned),
    supply(3, "planned", 68),
  ],
  fromStep: "unlock",
  tokens: Array.from({ length: planned }, () => ({ points: 300 })),
  runs: [],
  showPaidOptions: true,
})

/** Whether run 2 reaches Unlock with `extra` more tokens (a brute-force check). */
const reachesUnlock = (base: ForecastInput, extra: number) => {
  const run2 = forecastRuns({
    ...base,
    supply: base.supply.map((entry) =>
      entry.run === 2 ? { ...entry, total: entry.total + extra } : entry
    ),
  }).runs[1]
  return run2?.next.step !== "unlock"
}

const tokensShort = (unplanned: RunSupply["unplanned"]) => {
  const base = input({ unplanned })
  return tokenShortfall(base, forecastRuns(base))
}

describe("tokenShortfall (REQ-252)", () => {
  it("finds the fewest extra tokens that reach the next step this run", () => {
    const base = input()
    const shortfall = tokenShortfall(base, forecastRuns(base))

    expect(shortfall).toMatchObject({ run: 2, step: "unlock" })
    const tokens = shortfall?.tokens ?? 0
    expect(tokens).toBeGreaterThan(0)
    expect(reachesUnlock(base, tokens)).toBe(true)
    expect(reachesUnlock(base, tokens - 1)).toBe(false)
  })

  it("says what the supply leaves out covers: ads, bonus delivery, both or none", () => {
    const short = tokensShort({ ad: 0, bonusDelivery: 0 })?.tokens ?? 0

    expect(tokensShort({ ad: short, bonusDelivery: 6 })?.coveredBy).toBe("ads")
    expect(tokensShort({ ad: 0, bonusDelivery: short })?.coveredBy).toBe(
      "bonusDelivery"
    )
    expect(tokensShort({ ad: short - 1, bonusDelivery: 1 })?.coveredBy).toBe(
      "both"
    )
    expect(tokensShort({ ad: 0, bonusDelivery: 0 })?.coveredBy).toBe("none")
  })

  it("adds the tokens a what-if's ticks took that the run can't pay for", () => {
    const base = input({ now: 0, unplanned: { ad: 0, bonusDelivery: 6 } })
    const spending = (unpaid: number) => {
      const spent = {
        ...base,
        supply: base.supply.map((entry) =>
          entry.run === 2
            ? { ...entry, overspend: { ad: 4, bonusDelivery: 0, unpaid } }
            : entry
        ),
      }
      return tokenShortfall(spent, forecastRuns(spent))
    }
    const paid = spending(0)?.tokens ?? 0

    expect(paid).toBeGreaterThan(0)
    expect(spending(12)).toMatchObject({
      tokens: paid + 12,
      coveredBy: "none",
    })
  })

  it("is null when the plan runs out before the step", () => {
    const base = input({ planned: 6 })

    expect(tokenShortfall(base, forecastRuns(base))).toBeNull()
  })

  it("is null once the run reaches its next step", () => {
    const base = input({ now: 60 })

    expect(forecastRuns(base).runs[1]?.stepsReached).toContain("unlock")
    expect(tokenShortfall(base, forecastRuns(base))?.step).not.toBe("unlock")
  })
})
