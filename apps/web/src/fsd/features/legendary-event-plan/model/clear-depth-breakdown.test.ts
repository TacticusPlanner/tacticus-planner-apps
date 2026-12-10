import { describe, expect, it } from "vitest"

import { clearDepthBreakdown } from "./clear-depth-breakdown"

const estimate = (
  depth: number,
  sureDepth: number,
  stretchDepth: number,
  shortfallToNextPct: number | null = 42
) => ({
  depth,
  sureDepth,
  stretchDepth,
  battleCount: 18,
  power: 100_000,
  balanceFactor: 1,
  marginAbovePct: 6,
  shortfallToNextPct,
  calibrated: true,
})

describe("clearDepthBreakdown", () => {
  it("lists cleared, safe and likely battles, then how far short the next one is", () => {
    expect(clearDepthBreakdown(7, estimate(14, 12, 14), 18)).toEqual([
      { key: "cleared", from: 1, to: 7 },
      { key: "safe", from: 8, to: 12 },
      { key: "likely", from: 13, to: 14, marginPct: 6 },
      { key: "short", battle: 15, pct: 42 },
    ])
  })

  it("leaves out bands inside the cleared battles and names the at-best ones", () => {
    expect(clearDepthBreakdown(10, estimate(11, 9, 13), 18)).toEqual([
      { key: "cleared", from: 1, to: 10 },
      { key: "likely", from: 11, to: 11, marginPct: 6 },
      { key: "atBest", from: 12, to: 13 },
    ])
  })

  it("shows only the cleared battles without an estimate", () => {
    expect(clearDepthBreakdown(3, null, 18)).toEqual([
      { key: "cleared", from: 1, to: 3 },
    ])
    expect(clearDepthBreakdown(0, null, 18)).toEqual([])
  })

  it("has no next battle past the last one", () => {
    expect(clearDepthBreakdown(0, estimate(18, 18, 18, null), 18)).toEqual([
      { key: "safe", from: 1, to: 18 },
    ])
  })
})
