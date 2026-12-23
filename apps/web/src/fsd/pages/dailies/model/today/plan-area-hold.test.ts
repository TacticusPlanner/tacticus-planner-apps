import { describe, expect, it } from "vitest"

import { canReleaseHold, planAreaHold } from "./plan-area-hold"

const viewportHeight = 800
const hold = (before: number, after: number, naturalHeight = 600) =>
  planAreaHold({ after, before, naturalHeight, viewportHeight })

describe("planAreaHold", () => {
  it("reserves the freed height when the plan gets shorter", () => {
    expect(hold(700, 500)).toEqual({
      kind: "reserve",
      height: 800,
      naturalHeight: 600,
    })
  })

  it("clips the plan to the height it had when it gets longer", () => {
    expect(hold(500, 700)).toEqual({
      kind: "clip",
      height: 400,
      naturalHeight: 600,
    })
  })

  it("keeps the first rows of a clipped plan visible", () => {
    expect(hold(300, 800)).toMatchObject({ kind: "clip", height: 288 })
    expect(hold(300, 350, 280)).toBeNull()
    // Not worth it when the "Show all" strip would hide more than the clip does.
    expect(hold(100, 300, 316)).toBeNull()
  })

  it("keeps cards from below the screen just out of it", () => {
    expect(hold(1200, 600)).toMatchObject({ kind: "reserve", height: 800 })
  })

  it("reserves the freed height above the screen too", () => {
    expect(hold(-50, -250)).toMatchObject({ kind: "reserve", height: 800 })
  })

  it("does not leave most of the screen empty", () => {
    expect(hold(700, 100)).toBeNull()
  })

  it("does nothing when no card below is seen to move", () => {
    expect(hold(500, 510)).toBeNull()
    expect(hold(900, 1500)).toBeNull()
    expect(hold(1500, 900)).toBeNull()
    expect(hold(-50, 300)).toBeNull()
  })
})

describe("canReleaseHold", () => {
  const reserve = { kind: "reserve", height: 800, naturalHeight: 600 } as const
  const clip = { kind: "clip", height: 400, naturalHeight: 600 } as const

  it("waits until the cards below are off the screen with and without the hold", () => {
    expect(canReleaseHold(reserve, 900, viewportHeight)).toBe(false)
    expect(canReleaseHold(reserve, 1000, viewportHeight)).toBe(true)
    expect(canReleaseHold(clip, 700, viewportHeight)).toBe(false)
    expect(canReleaseHold(clip, 800, viewportHeight)).toBe(true)
  })
})
