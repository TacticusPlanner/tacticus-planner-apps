import { describe, expect, it } from "vitest"

import type {
  LegendaryEventPlan,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { utharEvent } from "@/test/fixtures/legendary-events"

import type { LanePotentialsViewModel } from "../lane-potential.view-model"
import {
  buildTeamsOverview,
  cardReach,
  objectiveRoster,
  strongestObjective,
  weakestObjective,
} from "./teams-overview.view-model"

const MEMBERS = [
  "ultraCalgar",
  "ultraTigurius",
  "ultraTitus",
  "ultraApothecary",
  "ultraEliminatorSgt",
]

const team = (
  id: string,
  overrides: Partial<LegendaryEventTeam> = {}
): LegendaryEventTeam => ({
  id,
  laneId: "alpha",
  name: id,
  sortOrder: 0,
  memberUnitIds: MEMBERS,
  reserveUnitId: null,
  objectiveIndexes: [0],
  runDepths: [],
  ...overrides,
})

const depth = (expectedBattleClears: number) => [
  {
    run: 1 as const,
    expectedBattleClears,
    expectedBattleClearsSource: "manual" as const,
    recordedAt: "2026-12-01T00:00:00Z",
  },
]

const plan = (teams: LegendaryEventTeam[]): LegendaryEventPlan => ({
  eventId: utharEvent.id,
  revision: 1,
  catalogVersion: "1",
  notes: null,
  showPaidOptions: false,
  runs: [],
  annotations: [],
  teams,
})

const ready = (teams: LegendaryEventTeam[]) =>
  ({
    kind: "ready",
    plan: plan(teams),
    units: legendaryEventCharacters,
    roster: undefined,
  }) as const

const overview = (
  state: Parameters<typeof buildTeamsOverview>[0]["state"],
  potentials?: LanePotentialsViewModel
) =>
  buildTeamsOverview({
    event: utharEvent,
    state,
    run: 1,
    estimates: { kind: "hidden" },
    progressByLane: undefined,
    potentials,
  })

describe("cardReach", () => {
  const coverage = [
    { index: 0, derived: true, points: 1, clearedThrough: false },
    { index: 2, derived: false, points: 1, clearedThrough: false },
  ]
  it("reads a complete team's depth and its derived objectives", () => {
    expect(
      cardReach({ incomplete: false, displayedDepth: 6, coverage })
    ).toEqual({ depth: 6, coveredObjectiveIndexes: [0] })
  })

  it("has no reach without a depth, at depth 0 or with too few members", () => {
    for (const card of [
      { incomplete: false, displayedDepth: null, coverage },
      { incomplete: false, displayedDepth: 0, coverage },
      { incomplete: true, displayedDepth: null, coverage },
    ]) {
      expect(cardReach(card)).toBeNull()
    }
  })
})

describe("weakestObjective", () => {
  it("picks the lowest potential depth, in catalog order on a tie", () => {
    const objectives = [{ index: 2 }, { index: 0 }, { index: 1 }]
    // Depths are in catalog order: index 0, 1, 2.
    expect(weakestObjective(objectives, [9, 3, 3])).toEqual({
      index: 1,
      depth: 3,
    })
    expect(weakestObjective(objectives, [0, 3, 3])).toEqual({
      index: 0,
      depth: 0,
    })
  })

  it("has none without depths", () => {
    expect(weakestObjective([{ index: 0 }], [])).toBeNull()
  })
})

describe("strongestObjective", () => {
  it("picks the highest potential depth, in catalog order on a tie", () => {
    const objectives = [{ index: 2 }, { index: 0 }, { index: 1 }]
    expect(strongestObjective(objectives, [9, 3, 9])).toEqual({
      index: 0,
      depth: 9,
    })
    expect(strongestObjective(objectives, [1, 3, 14])).toEqual({
      index: 2,
      depth: 14,
    })
  })

  it("has none without depths", () => {
    expect(strongestObjective([{ index: 0 }], [])).toBeNull()
  })
})

const owned = (unitId: string, rank: "Gold1" | "Diamond1" | "Silver1") => ({
  unitId,
  owned: true,
  rank,
})
const locked = (unitId: string) => ({ unitId, owned: false })

describe("objectiveRoster", () => {
  it("counts owned units, averages the strongest five's ranks and lists seven", () => {
    const result = objectiveRoster([
      {
        objectiveIndexes: [0],
        ownedCount: 9,
        // Five averaged: Diamond1 (15) x3, Gold1 (12) x2 -> 13.8 -> Gold3; seven listed.
        units: [
          ...Array.from({ length: 3 }, (_, i) => owned(`d${i}`, "Diamond1")),
          ...Array.from({ length: 4 }, (_, i) => owned(`g${i}`, "Gold1")),
          owned("s0", "Silver1"),
          owned("s1", "Silver1"),
          locked("x"),
        ],
      },
      {
        objectiveIndexes: [1],
        ownedCount: 0,
        units: [locked("x"), locked("y")],
      },
    ])
    expect(
      result.map(({ topUnits, ...rest }) => ({
        ...rest,
        top: topUnits.map((unit) => unit.unitId),
      }))
    ).toEqual([
      {
        index: 0,
        ownedCount: 9,
        averageRank: "Gold3",
        averagedCount: 5,
        top: ["d0", "d1", "d2", "g0", "g1", "g2", "g3"],
      },
      {
        index: 1,
        ownedCount: 0,
        averageRank: null,
        averagedCount: 0,
        top: [],
      },
    ])
  })
})

describe("buildTeamsOverview", () => {
  it("is hidden while signed out or when the plan failed, loading while it loads", () => {
    expect(overview({ kind: "hidden" }).kind).toBe("hidden")
    expect(overview({ kind: "error", retry: () => {} }).kind).toBe("hidden")
    expect(overview({ kind: "loading" }).kind).toBe("loading")
  })

  it("counts each lane's teams and the battles they still have points in", () => {
    const result = overview(
      ready([
        team("deep", { runDepths: depth(6) }),
        team("none", { sortOrder: 1, runDepths: depth(0) }),
        team("unset", { sortOrder: 2 }),
        team("short", {
          sortOrder: 3,
          memberUnitIds: MEMBERS.slice(0, 2),
          runDepths: depth(6),
        }),
        team("beta", { laneId: "beta", runDepths: depth(3) }),
      ])
    )
    if (result.kind !== "ready") throw new Error("expected ready")
    expect(
      result.lanes.map(({ laneId, teamCount, battlesToClear }) => ({
        laneId,
        teamCount,
        battlesToClear,
      }))
    ).toEqual([
      // Only "deep" plays (depth 6); depth 0, no depth and two members play nothing.
      { laneId: "alpha", teamCount: 4, battlesToClear: 6 },
      { laneId: "beta", teamCount: 1, battlesToClear: 3 },
      { laneId: "gamma", teamCount: 0, battlesToClear: 0 },
    ])
  })

  it("carries the strongest and weakest objectives once the lane's potential is ready", () => {
    const potentials = {
      alpha: {
        kind: "ready",
        potential: {
          defeatAllDepth: 14,
          objectiveDepths: [14, 6, 9, 14, 11],
          pointsLeft: 0,
          lanePointsLeft: 0,
          fallsBehindBattle: null,
          uncoveredObjectiveIndexes: [],
        },
        cells: [],
      },
      beta: { kind: "loading" },
      gamma: { kind: "unavailable", cells: [] },
    } as LanePotentialsViewModel
    const result = overview(ready([]), potentials)
    if (result.kind !== "ready") throw new Error("expected ready")
    const alphaIndexes = utharEvent.alpha.unitsRestrictions
      .map((objective) => objective.index)
      .toSorted((a, b) => a - b)
    expect(
      result.lanes.map((lane) => ({
        strongestObjective: lane.strongestObjective,
        weakestObjective: lane.weakestObjective,
      }))
    ).toEqual([
      {
        strongestObjective: { index: alphaIndexes[0], depth: 14 },
        weakestObjective: { index: alphaIndexes[1], depth: 6 },
      },
      { strongestObjective: null, weakestObjective: null },
      { strongestObjective: null, weakestObjective: null },
    ])
  })
})
