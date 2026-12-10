import { describe, expect, it } from "vitest"

import { depthRange, depthSummaryClauses, teamDepthBar } from "./team-depth-bar"

const estimate = (
  depth: number,
  shortfallToNextPct: number | null,
  sureDepth = depth,
  stretchDepth = depth
) => ({
  depth,
  sureDepth,
  stretchDepth,
  battleCount: 18,
  power: 100_000,
  balanceFactor: 1,
  marginAbovePct: 10,
  shortfallToNextPct,
  calibrated: true,
})

describe("teamDepthBar", () => {
  it("is empty without a depth", () => {
    expect(
      teamDepthBar(
        { displayedDepth: null, expectedBattleClears: null, estimate: null },
        18
      )
    ).toEqual({
      cleared: 0,
      filled: 0,
      sure: 0,
      stretch: 0,
      total: 18,
      tone: "none",
    })
  })

  it("marks a manual depth as manual, whatever the estimate", () => {
    expect(
      teamDepthBar(
        {
          displayedDepth: 9,
          expectedBattleClears: 9,
          estimate: estimate(12, 4),
        },
        18
      )
    ).toEqual({
      cleared: 0,
      filled: 9,
      sure: 9,
      stretch: 9,
      total: 18,
      tone: "manual",
    })
  })

  it("marks an estimate within 10% of the next battle as close, else as room", () => {
    const at = (shortfall: number | null) =>
      teamDepthBar(
        {
          displayedDepth: 12,
          expectedBattleClears: null,
          estimate: estimate(12, shortfall),
        },
        18
      ).tone
    expect(at(10)).toBe("close")
    expect(at(11)).toBe("room")
    expect(at(null)).toBe("room")
  })

  it("spans the estimate's sure and stretch depths around it", () => {
    expect(
      teamDepthBar(
        {
          displayedDepth: 7,
          expectedBattleClears: null,
          estimate: estimate(7, 40, 6, 8),
        },
        18
      )
    ).toEqual({
      cleared: 0,
      filled: 7,
      sure: 6,
      stretch: 8,
      total: 18,
      tone: "room",
    })
    expect(
      teamDepthBar(
        {
          displayedDepth: 17,
          expectedBattleClears: null,
          estimate: estimate(17, 40, 16, 20),
        },
        18
      ).stretch
    ).toBe(18)
  })

  it("caps the filled battles at the lane's battle count", () => {
    expect(
      teamDepthBar(
        { displayedDepth: 30, expectedBattleClears: 30, estimate: null },
        18
      ).filled
    ).toBe(18)
  })
})

describe("cleared battles", () => {
  it("reads the team's cleared battles, capped at the lane", () => {
    const at = (clearedBattles: number) =>
      teamDepthBar(
        {
          displayedDepth: 12,
          expectedBattleClears: null,
          estimate: estimate(12, 40),
          clearedBattles,
        },
        18
      ).cleared
    expect(at(7)).toBe(7)
    expect(at(30)).toBe(18)
  })
})

const bar = (
  cleared: number,
  sure: number,
  filled: number,
  stretch: number,
  tone: "room" | "close" | "manual" | "none" = "room"
) => ({ cleared, filled, sure, stretch, total: 18, tone })

describe("depthRange", () => {
  it("starts after the cleared battles", () => {
    expect(depthRange(bar(7, 12, 14, 14))).toEqual({
      kind: "range",
      from: 8,
      to: 14,
    })
    expect(depthRange(bar(0, 10, 10, 10))).toEqual({
      kind: "range",
      from: 1,
      to: 10,
    })
  })

  it("is done once the depth is all cleared", () => {
    expect(depthRange(bar(10, 8, 8, 8))).toEqual({ kind: "done", cleared: 10 })
  })

  it("tells no depth from a team that can't clear battle 1", () => {
    expect(depthRange(bar(0, 0, 0, 0, "none"))).toEqual({ kind: "unset" })
    expect(depthRange(bar(0, 0, 0, 0))).toEqual({ kind: "none" })
  })
})

describe("depthSummaryClauses", () => {
  it("reads cleared, safe and likely battles past the cleared ones", () => {
    expect(depthSummaryClauses(bar(7, 12, 14, 14))).toEqual([
      { key: "cleared", values: { to: 7 } },
      { key: "sure", values: { sure: 12 } },
      { key: "likelyRange", values: { from: 13, to: 14 } },
    ])
  })

  it("leaves out a safe band inside the cleared battles", () => {
    expect(depthSummaryClauses(bar(9, 6, 11, 12))).toEqual([
      { key: "cleared", values: { to: 9 } },
      { key: "likelyRange", values: { from: 10, to: 11 } },
      { key: "stretch", values: { stretch: 12 } },
    ])
  })

  it("says one depth once when the bands agree, and a manual depth is the player's", () => {
    expect(depthSummaryClauses(bar(0, 10, 10, 10))).toEqual([
      { key: "clears", values: { depth: 10 } },
    ])
    expect(depthSummaryClauses(bar(1, 9, 9, 9, "manual"))).toEqual([
      { key: "clearedOne", values: {} },
      { key: "manual", values: { depth: 9 } },
    ])
  })

  it("names a close next battle", () => {
    expect(depthSummaryClauses(bar(0, 11, 11, 11, "close"))).toEqual([
      { key: "clears", values: { depth: 11 } },
      { key: "close", values: { battle: 12 } },
    ])
  })

  it("says when there is no depth or no battle in reach", () => {
    expect(depthSummaryClauses(bar(0, 0, 0, 0, "none"))).toEqual([
      { key: "unset", values: {} },
    ])
    expect(depthSummaryClauses(bar(0, 0, 0, 0))).toEqual([
      { key: "cannotClear", values: {} },
    ])
  })
})
