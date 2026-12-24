import { describe, expect, it } from "vitest"

import { rankUpSteps } from "@/entities/legendary-event"
import type { LegendaryEventRosterUnit } from "@/entities/legendary-event"

import {
  daysLeft,
  rankBefore,
  recommendationParts,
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
      { run: "later", indexes: [0, 4] },
    ])
  })

  it("keeps upgrades without a date apart, but not those whose date is worked out", () => {
    expect(
      upgradeGroups([
        { firstRun: 3, undated: "needsOrbs" },
        { firstRun: 3, undated: "pending" },
        { firstRun: null, undated: "blocked" },
      ])
    ).toEqual([
      { run: 3, indexes: [1] },
      { run: "undated", indexes: [0, 2] },
    ])
  })
})

describe("upgradesVerdict", () => {
  it("compares the ceiling with the target", () => {
    expect(upgradesVerdict(null, 5000, 9000)).toBeNull()
    expect(upgradesVerdict(5000, 6000, 6000)).toEqual({ kind: "notNeeded" })
    // Reached already: the ticked upgrades add spare points, they don't reach anything.
    expect(upgradesVerdict(5000, 6000, 6964)).toEqual({
      kind: "cushion",
      extra: 964,
    })
    // With a next step to go for, they are measured against it.
    expect(upgradesVerdict(5000, 6000, 6964, 7200)).toEqual({
      kind: "beyond",
      short: 236,
    })
    expect(upgradesVerdict(5000, 6000, 7300, 7200)).toEqual({
      kind: "beyond",
      short: 0,
    })
    expect(upgradesVerdict(5000, 6000, 6000, 7200)).toEqual({
      kind: "notNeeded",
    })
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

describe("daysLeft", () => {
  const day = 24 * 60 * 60 * 1000
  const start = (startMs: number | null, estimated = false) => [
    { run: 3 as const, startMs, guessMs: startMs, estimated },
  ]

  it("counts calendar days to an announced start still ahead, as the page header does", () => {
    const noon = new Date(2026, 11, 23, 12).getTime()
    const midnight = new Date(2027, 0, 17).getTime()
    // 24 and a half days away, and 25 dates.
    expect(daysLeft(start(midnight), 3, noon)).toBe(25)
    expect(daysLeft(start(noon + 0.25 * day), 3, noon)).toBeNull()
    expect(daysLeft(start(noon), 3, noon + day)).toBeNull()
  })

  it("has none for a guessed or unknown start", () => {
    expect(daysLeft(start(25 * day, true), 3, 0)).toBeNull()
    expect(daysLeft(start(null), 3, 0)).toBeNull()
    expect(daysLeft(start(25 * day), 2, 0)).toBeNull()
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

describe("recommendationParts", () => {
  const unit: LegendaryEventRosterUnit = {
    unitId: "ultraTigurius" as LegendaryEventRosterUnit["unitId"],
    rank: "Gold1",
    progressionIndex: "Epic:RedOneStar",
    appliedUpgradeSlots: [],
  }

  it("reads as the rank reached, with the ascension it needs first", () => {
    const steps = rankUpSteps(unit, "ultraTigurius", "Uncommon", "Gold3") ?? []
    expect(recommendationParts(steps)).toMatchObject({
      main: { kind: "rank", rank: "Gold3" },
      unlocksFirst: false,
      ascendsTo: "Legendary:RedThreeStars",
    })
  })

  it("says a locked unit unlocks first, and Unlock alone is just Unlock", () => {
    const steps =
      rankUpSteps(undefined, "ultraTigurius", "Uncommon", "Stone2") ?? []
    expect(recommendationParts(steps)).toMatchObject({
      main: { kind: "rank", rank: "Stone2" },
      unlocksFirst: true,
      ascendsTo: null,
    })
    expect(recommendationParts(steps.slice(0, 1))).toMatchObject({
      main: { kind: "unlock" },
      unlocksFirst: false,
    })
  })
})

describe("rankBefore", () => {
  const unit: LegendaryEventRosterUnit = {
    unitId: "ultraTigurius" as LegendaryEventRosterUnit["unitId"],
    rank: "Gold1",
    progressionIndex: "Legendary:RedThreeStars",
    appliedUpgradeSlots: [],
  }
  const steps = rankUpSteps(unit, unit.unitId, "Uncommon", "Gold3") ?? []

  it("starts from the synced rank, then from where the unit's earlier upgrade ends", () => {
    const list = [
      { unitId: "ultraTigurius", steps },
      { unitId: "orksRuntherd", steps },
      { unitId: "ultraTigurius", steps },
    ]
    expect(rankBefore(list, 0, [unit])).toBe("Gold1")
    expect(rankBefore(list, 2, [unit])).toBe("Gold3")
  })

  it("is null for a unit not owned yet", () => {
    expect(
      rankBefore([{ unitId: "orksRuntherd", steps }], 0, [unit])
    ).toBeNull()
  })
})
