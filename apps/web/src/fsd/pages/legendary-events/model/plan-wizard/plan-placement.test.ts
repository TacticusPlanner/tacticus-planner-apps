import { describe, expect, it } from "vitest"

import type { ProjectDeadline, ProjectSummary } from "@/entities/project"
import type { DeadlineGoalFit } from "@/features/goal-planning"

import {
  defaultPlacement,
  finishOf,
  movedPlans,
  placementMatters,
  placedUnits,
} from "./plan-placement"

const done = (date: string) =>
  ({
    status: "Estimated",
    days: 1,
    date,
    energyTotal: 0,
    raidsTotal: 0,
  }) as const
const blocked = {
  status: "Blocked",
  reason: "NoSource",
  resourceIds: [],
} as never
const needsOrbs = { status: "NeedsOrbs" } as never

const DAY = 24 * 60 * 60 * 1000
const deadline = (start: string, run: 1 | 2 | 3, estimated = false) =>
  ({
    status: "ready",
    deadlineMs: Date.parse(`${start}T10:00:00Z`),
    endMs: Date.parse(`${start}T10:00:00Z`) + 7 * DAY,
    run,
    estimated,
    ended: false,
  }) as ProjectDeadline

const project = (
  projectId: string,
  goalIds: string[],
  extra: Partial<ProjectSummary> = {}
) =>
  ({
    projectId,
    name: projectId,
    status: "Active",
    goalIds,
    target: { kind: "legendaryEvent", eventId: `event-${projectId}` },
    ...extra,
  }) as ProjectSummary

describe("finishOf", () => {
  it("is the last goal's date, with the goals that have none counted apart", () => {
    const estimates = new Map([
      ["a", done("2027-01-10")],
      ["b", done("2027-01-16")],
      ["c", blocked],
      ["d", needsOrbs],
    ])
    // "reached" has no outcome: nothing is left to farm for it.
    expect(finishOf(["a", "b", "c", "d", "reached"], estimates)).toEqual({
      date: "2027-01-16",
      undated: 2,
      needOrbs: 1,
    })
    expect(finishOf(["reached"], estimates)).toEqual({
      date: null,
      undated: 0,
      needOrbs: 0,
    })
  })
})

describe("movedPlans", () => {
  const after = new Map([
    ["bile", done("2027-02-02")],
    ["uthar", done("2027-03-10")],
    ["late", done("2027-05-01")],
    ["same", done("2027-02-01")],
    ["other", done("2027-02-01")],
    ["ready", done("2027-03-20")],
  ])
  const first = new Map([
    ["bile", done("2027-02-27")],
    ["uthar", done("2027-04-04")],
    ["late", done("2027-05-20")],
    ["same", done("2027-02-01")],
    ["other", done("2027-03-01")],
    ["ready", done("2027-04-20")],
  ])
  const projects = [
    project("uthar", ["uthar"]),
    project("bile", ["bile"]),
    project("late", ["late"]),
    project("same", ["same"]),
    // Shares its last goal with the plan going first: all done no later, yet one goal misses its run.
    project("fewer", ["ready", "moves up", "reached", "resting", "orbs"]),
    project("own", ["other"]),
    project("paused", ["other"], { status: "Paused" }),
    project("plain", ["other"], { target: null }),
  ]
  const deadlines = new Map([
    ["bile", deadline("2027-05-03", 2, true)],
    ["uthar", deadline("2027-03-29", 3, true)],
    ["late", deadline("2027-04-01", 1)],
    ["same", deadline("2027-04-01", 1)],
    ["fewer", deadline("2027-04-01", 1)],
    ["own", deadline("2027-01-17", 3)],
    ["paused", deadline("2027-04-01", 1)],
  ])

  it("lists the other active event plans First delays, and whether they still make their run", () => {
    const moved = movedPlans({
      projects,
      deadlines,
      estimates: {
        first: new Map([
          ...first,
          ["moves up", done("2027-04-10")],
          ["orbs", needsOrbs],
        ]),
        after: new Map([
          ...after,
          ["moves up", done("2027-06-01")],
          ["orbs", needsOrbs],
        ]),
        pausedGoalIds: new Set(["resting"]),
      },
      ownProjectId: "own",
    })
    expect(moved.find((plan) => plan.projectId === "fewer")).toMatchObject({
      from: "2027-06-01",
      to: "2027-04-20",
      late: "already",
      // The paused goal is left out, and one that lacks orbs is not ready.
      inTime: { from: 2, to: 1, of: 4 },
    })
    expect(
      moved.map(({ projectId, from, to, late, run }) => [
        projectId,
        from,
        to,
        late,
        run,
      ])
    ).toEqual([
      ["bile", "2027-02-02", "2027-02-27", "no", 2],
      ["uthar", "2027-03-10", "2027-04-04", "now", 3],
      ["fewer", "2027-06-01", "2027-04-20", "already", 1],
      ["late", "2027-05-01", "2027-05-20", "already", 1],
    ])
  })

  it("leaves out a plan whose run has no date or has ended", () => {
    const ended = { ...deadline("2027-05-03", 2), ended: true }
    expect(
      movedPlans({
        projects: [project("bile", ["bile"]), project("uthar", ["uthar"])],
        deadlines: new Map([["bile", ended as ProjectDeadline]]),
        estimates: { first, after, pausedGoalIds: new Set() },
        ownProjectId: null,
      })
    ).toEqual([])
  })
})

describe("the placement picked for the player", () => {
  const inTime = { fits: true, date: "2027-01-16" } as const
  const during = {
    fits: false,
    duringEvent: true,
    date: "2027-01-20",
  } as const
  const late = {
    fits: false,
    duringEvent: false,
    daysLate: 60,
    date: "2027-03-23",
  } as const

  const ends = (fit: DeadlineGoalFit | null, ready = 0) => ({
    fit,
    inTime: ready,
  })

  it("is First only when After leaves the goals later against the run", () => {
    expect(defaultPlacement(ends(inTime), ends(late), true)).toBe("first")
    expect(defaultPlacement(ends(during), ends(late), true)).toBe("first")
    expect(defaultPlacement(ends(inTime), ends(inTime), true)).toBe("after")
    expect(defaultPlacement(ends(late), ends(late), true)).toBe("after")
    expect(defaultPlacement(ends(null), ends(null), true)).toBe("after")
  })

  it("is First when the last goal is late both ways but more make the run", () => {
    expect(defaultPlacement(ends(late, 4), ends(late, 0), true)).toBe("first")
    expect(defaultPlacement(ends(late, 4), ends(late, 4), true)).toBe("after")
    expect(defaultPlacement(ends(late, 4), ends(late, 0), false)).toBe("after")
  })

  it("leaves goals that all exist already in the player's order", () => {
    expect(defaultPlacement(ends(inTime), ends(late), false)).toBe("after")
  })

  it("is not a choice when both give the same dates", () => {
    const matters = (
      first: [string, ReturnType<typeof done>][],
      after: [string, ReturnType<typeof done>][]
    ) =>
      placementMatters(
        ["a", "b"],
        { first: new Map(first), after: new Map(after) },
        []
      )
    const [early, last] = [done("2027-01-10"), done("2027-02-01")]
    expect(
      matters(
        [
          ["a", early],
          ["b", last],
          ["other", early],
        ],
        [
          ["a", early],
          ["b", last],
          ["other", last],
        ]
      )
    ).toBe(false)
    // The last date is the same: one goal still moves past the run.
    expect(
      matters(
        [
          ["a", early],
          ["b", last],
        ],
        [
          ["a", done("2027-01-30")],
          ["b", last],
        ]
      )
    ).toBe(true)
    expect(
      matters(
        [["a", early]],
        [
          ["a", early],
          ["b", blocked],
        ]
      )
    ).toBe(true)
  })
})

describe("placedUnits", () => {
  it("adds new goals only for units whose upgrade is not planned yet", () => {
    const chain = {
      unitId: "calgar",
      from: undefined,
      steps: [],
      request: {
        unitId: "calgar",
        from: undefined,
        rankEnd: "Gold1" as const,
      },
      alreadyPlanned: false,
      plannedGoalIds: ["kept"],
      plannedStepGoalIds: ["kept"],
    }
    const units = placedUnits([chain, { ...chain, alreadyPlanned: true }])
    expect(units[0]?.existingGoalIds).toEqual(["kept"])
    // A unit not owned yet: its unlock, then its rank.
    expect(units[0]?.newGoals.map((spec) => spec.goalType)).toEqual([
      "Unlock",
      "Rank",
    ])
    expect(units[1]?.newGoals).toEqual([])
  })
})
