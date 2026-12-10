import { describe, expect, it } from "vitest"

import { chartTicks, divergingScale, divergingTicks } from "./chart-ticks"

describe("chartTicks", () => {
  it("steps PI by a half", () => {
    expect(chartTicks(1.75)).toEqual([0.5, 1, 1.5])
  })

  it("steps damage in round millions", () => {
    expect(chartTicks(21_380_000)).toEqual([5e6, 10e6, 15e6, 20e6])
  })

  it("steps max % by a quarter", () => {
    expect(chartTicks(1)).toEqual([0.25, 0.5, 0.75, 1])
  })

  it("draws none without a scale", () => {
    expect(chartTicks(0)).toEqual([])
    expect(chartTicks(Number.NaN)).toEqual([])
  })

  it("mirrors steps around the baseline", () => {
    expect(divergingTicks(1.33)).toEqual([-1, -0.5, 0, 0.5, 1])
  })

  it("reaches the largest difference either way, at least 20%", () => {
    expect(divergingScale([0.75, -0.59])).toBe(0.75)
    expect(divergingScale([0.05, -0.1])).toBe(0.2)
  })
})
