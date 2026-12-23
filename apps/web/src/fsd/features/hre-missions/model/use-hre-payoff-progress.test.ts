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
        refills: "50",
        events: {
          a: {
            target: 9000,
            points: 5000,
            pointsAt: 1_798_329_600_000,
            tier: "epic-red-3",
            energy: 800,
            energyAt: 1_798_000_000_000,
            chains: { free_chain_1: 3 },
            crates: 4,
            currency: 120,
          },
        },
      })
    ).toEqual({
      preset: "heavy",
      rank: 1000,
      refills: "50",
      events: {
        a: {
          target: 9000,
          points: 5000,
          pointsAt: 1_798_329_600_000,
          tier: "epic-red-3",
          energy: 800,
          energyAt: 1_798_000_000_000,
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
        refills: 50,
        events: {
          a: { points: -1, tier: "gold", chains: { x: "2" }, crates: 1.5 },
          b: 3,
        },
      })
    ).toEqual({
      preset: "free",
      rank: null,
      refills: null,
      events: {
        a: {
          target: null,
          points: null,
          pointsAt: null,
          tier: null,
          energy: null,
          energyAt: null,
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
  it("remembers when the points were entered, and forgets it with them", () => {
    const { result } = renderHook(() => useHrePayoffProgress("a"))
    const before = Date.now()
    act(() => result.current[1].setPoints(5000))
    expect(result.current[0].event.pointsAt).toBeGreaterThanOrEqual(before)
    act(() => result.current[1].setPoints(null))
    expect(result.current[0].event.pointsAt).toBeNull()
  })

  it("applies a finished step and takes it back", () => {
    const { result } = renderHook(() => useHrePayoffProgress("a"))
    const [, actions] = result.current
    act(() => actions.setCurrency(100))
    act(() =>
      actions.applyStep({ chainId: "free_chain_1", missions: 1, currency: 30 })
    )
    act(() => actions.applyStep({ crates: 1, currency: -120 }))
    expect(result.current[0].event).toMatchObject({
      chains: { free_chain_1: 1 },
      crates: 1,
      currency: 10,
    })
    act(() => actions.applyStep({ crates: -1, currency: 120 }))
    act(() =>
      actions.applyStep({
        chainId: "free_chain_1",
        missions: -1,
        currency: -30,
      })
    )
    expect(result.current[0].event).toMatchObject({
      chains: { free_chain_1: 0 },
      crates: 0,
      currency: 100,
    })
  })

  it("restores the currency when steps are taken back out of order", () => {
    const { result } = renderHook(() => useHrePayoffProgress("a"))
    const [, actions] = result.current
    const mission = { chainId: "free_chain_1", missions: 1, currency: 30 }
    act(() => actions.setCurrency(100))
    act(() => actions.applyStep(mission))
    act(() => actions.applyStep({ crates: 1, currency: -120 }))
    act(() => actions.applyStep({ ...mission, missions: -1, currency: -30 }))
    // 20 below zero, shown as nothing held.
    expect(result.current[0].event.currency).toBe(0)
    act(() => actions.applyStep({ crates: -1, currency: 120 }))
    expect(result.current[0].event.currency).toBe(100)
  })

  it("takes a step back after its page is gone, and tells the page open now", () => {
    const first = renderHook(() => useHrePayoffProgress("a"))
    const [, actions] = first.result.current
    const step = { chainId: "free_chain_1", missions: 1, currency: 30 }
    act(() => actions.applyStep(step))
    first.unmount()
    const second = renderHook(() => useHrePayoffProgress("a"))
    expect(second.result.current[0].event.chains).toEqual({ free_chain_1: 1 })
    act(() => actions.applyStep({ ...step, missions: -1, currency: -30 }))
    expect(second.result.current[0].event.chains).toEqual({ free_chain_1: 0 })
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}")
    expect(saved.events.a.chains).toEqual({ free_chain_1: 0 })
  })

  it("remembers when the saved energy was entered", () => {
    const { result } = renderHook(() => useHrePayoffProgress("a"))
    const before = Date.now()
    act(() => result.current[1].setEnergy(310))
    expect(result.current[0].event.energyAt).toBeGreaterThanOrEqual(before)
    act(() => result.current[1].setEnergy(null))
    expect(result.current[0].event.energyAt).toBeNull()
  })

  it("leaves the currency unknown when none is entered", () => {
    const { result } = renderHook(() => useHrePayoffProgress("a"))
    act(() => result.current[1].applyStep({ crates: 1, currency: -120 }))
    expect(result.current[0].event).toMatchObject({ crates: 1, currency: null })
  })
})
