import { describe, expect, it } from "vitest"

import { parseHrePayoffProgress } from "./use-hre-payoff-progress"

describe("parseHrePayoffProgress", () => {
  it("keeps valid picks and per-event progress", () => {
    expect(
      parseHrePayoffProgress({
        preset: "heavy",
        rank: 1000,
        events: {
          a: {
            points: 5000,
            chains: { free_chain_1: 3 },
            crates: 4,
            currency: 120,
          },
        },
      })
    ).toEqual({
      preset: "heavy",
      rank: 1000,
      events: {
        a: {
          points: 5000,
          chains: { free_chain_1: 3 },
          crates: 4,
          currency: 120,
        },
      },
    })
  })

  it("falls back to the defaults for anything it can't read", () => {
    expect(
      parseHrePayoffProgress({
        preset: "whale",
        rank: 7,
        events: { a: { points: -1, chains: { x: "2" }, crates: 1.5 }, b: 3 },
      })
    ).toEqual({
      preset: "free",
      rank: null,
      events: { a: { points: null, chains: {}, crates: 0, currency: null } },
    })
    expect(parseHrePayoffProgress("broken").preset).toBe("free")
  })
})
