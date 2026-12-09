import { describe, expect, it } from "vitest"

import type {
  LegendaryEventPlan,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import { legendaryEventCharacters } from "@/test/fixtures/legendary-event-characters"
import { utharEvent } from "@/test/fixtures/legendary-events"

import type { LanePotentialsViewModel } from "../lane-potential.view-model"
import { buildTeamsOverview, isStillToClear } from "./teams-overview.view-model"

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

describe("isStillToClear", () => {
  it("counts a complete team with a depth and points left", () => {
    expect(
      isStillToClear({ incomplete: false, displayedDepth: 6, pointsLeft: 900 })
    ).toBe(true)
  })

  it("leaves out a team with nothing left, no depth, depth 0 or too few members", () => {
    for (const card of [
      { incomplete: false, displayedDepth: 6, pointsLeft: 0 },
      { incomplete: false, displayedDepth: null, pointsLeft: null },
      { incomplete: false, displayedDepth: 0, pointsLeft: 0 },
      { incomplete: true, displayedDepth: null, pointsLeft: null },
    ]) {
      expect(isStillToClear(card)).toBe(false)
    }
  })
})

describe("buildTeamsOverview", () => {
  it("is hidden while signed out or when the plan failed, loading while it loads", () => {
    expect(overview({ kind: "hidden" }).kind).toBe("hidden")
    expect(overview({ kind: "error", retry: () => {} }).kind).toBe("hidden")
    expect(overview({ kind: "loading" }).kind).toBe("loading")
  })

  it("counts each lane's teams and the ones still expected to clear", () => {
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
      result.lanes.map(({ laneId, teamCount, stillToClear }) => ({
        laneId,
        teamCount,
        stillToClear,
      }))
    ).toEqual([
      { laneId: "alpha", teamCount: 4, stillToClear: 1 },
      { laneId: "beta", teamCount: 1, stillToClear: 1 },
      { laneId: "gamma", teamCount: 0, stillToClear: 0 },
    ])
  })

  it("carries the roster's reach once the lane's potential is ready", () => {
    const potentials = {
      alpha: {
        kind: "ready",
        potential: {
          defeatAllDepth: 14,
          objectiveDepths: [],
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
    expect(result.lanes.map((lane) => lane.rosterReach)).toEqual([
      14,
      null,
      null,
    ])
  })
})
