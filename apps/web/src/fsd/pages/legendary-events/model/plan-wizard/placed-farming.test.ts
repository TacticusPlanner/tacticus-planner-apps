import { describe, expect, it } from "vitest"

import type {
  LegendaryEventRosterUnit,
  UpgradeStep,
} from "@/entities/legendary-event"

import { chainRequest } from "./plan-draft"
import type { UnitGoalChain } from "./plan-draft"
import { placedFarming } from "./placed-farming"
import type { PlacedGoals } from "./placed-farming"
import type { UpgradeFarming, UpgradePart } from "./plan-upgrades"

const DAY_MS = 24 * 60 * 60 * 1000
const NOW_MS = Date.parse("2026-12-23T15:00:00Z")
const RUN_3 = { run: 3 as const, startMs: Date.parse("2027-01-17T00:00:00Z") }

const unit = {
  unitId: "abaddon",
  rank: "Diamond1",
  progressionIndex: "legendary0",
} as unknown as LegendaryEventRosterUnit
const rankStep = (rank: "Diamond2" | "Diamond3") =>
  ({ kind: "rank", rank, unit: { ...unit, rank } }) as unknown as UpgradeStep

const own = (days: number): UpgradeFarming => ({
  days,
  readyMs: Date.parse("2026-12-23T00:00:00Z") + days * DAY_MS,
  firstRun: 3,
  energy: 400,
  scarcest: { kind: "shards", missing: 10 },
})

const planned = (goalIds: string[]): UnitGoalChain => ({
  unitId: "abaddon",
  from: unit,
  steps: [],
  request: chainRequest("abaddon", unit, []),
  alreadyPlanned: true,
  plannedGoalIds: [...new Set(goalIds)],
  plannedStepGoalIds: goalIds,
})

const place = (
  outcomes: Record<string, unknown>,
  goalIds = Object.keys(outcomes)
): PlacedGoals => ({
  estimates: new Map(Object.entries(outcomes)) as PlacedGoals["estimates"],
  goalIds: new Set(goalIds),
})
const done = (days: number, date: string, energyTotal = 660) => ({
  status: "Estimated",
  days,
  date,
  energyTotal,
  raidsTotal: 4,
  scarcest: { kind: "shards", missing: 20 },
})

const farm = (
  upgrades: UpgradePart[],
  chain: UnitGoalChain,
  placed: PlacedGoals | null
) =>
  placedFarming({
    upgrades,
    farming: upgrades.map((_, index) => own(index + 1)),
    chains: [chain],
    placed,
    nowMs: NOW_MS,
    runStarts: [RUN_3],
  })

const one: UpgradePart[] = [
  { unitId: "abaddon", steps: [rankStep("Diamond3")] },
]

describe("placedFarming", () => {
  it("dates an upgrade that is a goal already as the Goals page does, with its energy there", () => {
    const [farming] = farm(
      one,
      planned(["g"]),
      place({ g: done(4, "2026-12-26") })
    )
    expect(farming).toEqual({
      days: 4,
      readyMs: Date.parse("2026-12-27T00:00:00Z"),
      firstRun: 3,
      energy: 660,
      scarcest: { kind: "shards", missing: 20 },
    })
  })

  it("is late for the run when the player's order gets to its goal too late", () => {
    const [farming] = farm(
      one,
      planned(["g"]),
      place({ g: done(29, "2027-01-20") })
    )
    expect(farming).toMatchObject({ days: 29, firstRun: null })
  })

  it("dates an upgrade not planned yet by the goal Create makes", () => {
    const steps = [rankStep("Diamond3")]
    const chain: UnitGoalChain = {
      ...planned([]),
      steps,
      request: chainRequest("abaddon", unit, steps),
      alreadyPlanned: false,
    }
    const [farming] = farm(
      one,
      chain,
      place({ "preview:abaddon:0": done(4, "2026-12-26") })
    )
    expect(farming).toMatchObject({ days: 4, energy: 660 })
  })

  it("has nothing left to farm for a goal the plan gives no outcome", () => {
    const [farming] = farm(one, planned(["g"]), place({}, ["g"]))
    // Ready now, not this morning: a run that started today gets nothing from it.
    expect(farming).toMatchObject({
      days: 0,
      energy: 0,
      scarcest: null,
      readyMs: NOW_MS,
    })
  })

  it("follows the goal's date when the wizard has been open past midnight", () => {
    // The engine counts from today, Dec 24: its day 4 is the wizard's day 5.
    const [farming] = farm(
      one,
      planned(["g"]),
      place({ g: done(4, "2026-12-27") })
    )
    expect(farming).toMatchObject({
      days: 5,
      readyMs: Date.parse("2026-12-28T00:00:00Z"),
    })
  })

  it("keeps the upgrade's own figures, without a date, while its goal has none", () => {
    const undated = (placed: PlacedGoals | null) =>
      farm(one, planned(["g"]), placed)[0]
    expect(undated(null)).toEqual({ ...own(1), undated: "pending" })
    expect(undated(place({ other: done(1, "2026-12-23") }))?.undated).toBe(
      "pending"
    )
    expect(undated(place({ g: { status: "NeedsOrbs" } }))?.undated).toBe(
      "needsOrbs"
    )
    for (const status of ["Blocked", "NoSource"]) {
      expect(undated(place({ g: { status } }))?.undated).toBe("blocked")
    }
  })

  it("gives two upgrades of one goal its date, and each its own energy", () => {
    const two: UpgradePart[] = [
      { unitId: "abaddon", steps: [rankStep("Diamond2")] },
      { unitId: "abaddon", steps: [rankStep("Diamond3")] },
    ]
    const farming = farm(
      two,
      planned(["g", "g"]),
      place({ g: done(4, "2026-12-26") })
    )
    expect(farming.map(({ days, energy }) => [days, energy])).toEqual([
      [4, 400],
      [4, 400],
    ])
  })

  it("has a unit's later upgrade ready no sooner than its earlier one", () => {
    const two: UpgradePart[] = [
      { unitId: "abaddon", steps: [rankStep("Diamond2")] },
      { unitId: "abaddon", steps: [rankStep("Diamond3")] },
    ]
    const farming = farm(
      two,
      planned(["a", "b"]),
      place({ a: done(9, "2026-12-31"), b: done(2, "2026-12-24") })
    )
    expect(farming.map(({ days }) => days)).toEqual([9, 9])
  })
})
