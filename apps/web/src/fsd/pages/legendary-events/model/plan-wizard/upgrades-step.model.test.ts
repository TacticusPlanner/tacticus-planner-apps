import { describe, expect, it } from "vitest"

import {
  shortfallReasons,
  upgradeGroups,
  upgradesVerdict,
} from "./upgrades-step.model"
import type { RecommendUpgradesStop } from "./plan-upgrades"

const exhausted = (
  counts: Partial<
    Pick<
      Extract<RecommendUpgradesStop, { kind: "exhausted" }>,
      "lateUnits" | "unestimatedUnits" | "noGainUnits"
    >
  >
): RecommendUpgradesStop => ({
  kind: "exhausted",
  lastRun: 3,
  lateUnits: 0,
  unestimatedUnits: 0,
  noGainUnits: 0,
  ...counts,
})

describe("upgradeGroups", () => {
  it("groups by the first run helped, then the upgrades ready later", () => {
    expect(
      upgradeGroups([
        { firstRun: null },
        { firstRun: 3 },
        { firstRun: 2 },
        { firstRun: 3 },
        { firstRun: null },
      ])
    ).toEqual([
      { run: 2, indexes: [2] },
      { run: 3, indexes: [1, 3] },
      { run: null, indexes: [0, 4] },
    ])
  })
})

describe("upgradesVerdict", () => {
  it("compares the ceiling with the target", () => {
    expect(upgradesVerdict(null, 5000, 9000)).toBeNull()
    expect(upgradesVerdict(5000, 6000, 9000)).toEqual({ kind: "notNeeded" })
    expect(upgradesVerdict(8000, 6000, 9000)).toEqual({
      kind: "reachable",
      spare: 1000,
    })
    expect(upgradesVerdict(10_000, 6000, 9000)).toEqual({
      kind: "short",
      short: 1000,
    })
  })
})

describe("shortfallReasons", () => {
  it("says nothing when every recommendation reaches the target", () => {
    expect(
      shortfallReasons(exhausted({ lateUnits: 4 }), 10_000, 10_000)
    ).toEqual([])
    expect(shortfallReasons(exhausted({ lateUnits: 4 }), 10_000, null)).toEqual(
      []
    )
  })

  it("lists units ready too late, then units that can't be estimated", () => {
    expect(
      shortfallReasons(
        exhausted({ lateUnits: 5, unestimatedUnits: 2, noGainUnits: 3 }),
        9000,
        12_600
      )
    ).toEqual([
      { kind: "late", count: 5, run: 3 },
      { kind: "unestimated", count: 2 },
    ])
  })

  it("says no other upgrade adds points when nothing was left out for time", () => {
    expect(
      shortfallReasons(exhausted({ noGainUnits: 3 }), 9000, 12_600)
    ).toEqual([{ kind: "noGain", run: 3 }])
  })

  it("names the cap when the list is full", () => {
    expect(shortfallReasons({ kind: "cap", cap: 12 }, 9000, 12_600)).toEqual([
      { kind: "cap", count: 12 },
    ])
  })
})
