// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import {
  parseHrePayoffProgress,
  useHrePayoffProgress,
} from "./use-hre-payoff-progress"

describe("parseHrePayoffProgress", () => {
  it("keeps valid picks and per-event progress", () => {
    expect(
      parseHrePayoffProgress({
        preset: "heavy",
        rank: 1000,
        events: {
          a: {
            target: 9000,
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
          target: 9000,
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
      events: {
        a: {
          target: null,
          points: null,
          chains: {},
          crates: 0,
          currency: null,
        },
      },
    })
    expect(parseHrePayoffProgress("broken").preset).toBe("free")
  })
})

describe("useHrePayoffProgress", () => {
  const KEY = "tp.user.dailies.hre.payoff"
  beforeEach(() => window.localStorage.removeItem(KEY))

  it("keeps an edit saved by another tab when this tab edits", () => {
    const first = renderHook(() => useHrePayoffProgress("a"))
    const second = renderHook(() => useHrePayoffProgress("b"))
    act(() => first.result.current[1].setPoints(5000))
    act(() => second.result.current[1].setRank(1000))
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}")
    expect(saved.rank).toBe(1000)
    expect(saved.events.a.points).toBe(5000)
  })

  it("saves the planned points apart from the points earned", () => {
    const { result } = renderHook(() => useHrePayoffProgress("a"))
    act(() => result.current[1].setTarget(9000))
    expect(result.current[0].event).toMatchObject({
      target: 9000,
      points: null,
    })
  })
})
