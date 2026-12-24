import { describe, expect, it } from "vitest"

import { EMPTY_RUN_INPUT_VALUES } from "@/entities/legendary-event"
import type { LegendaryEventPlan } from "@/entities/legendary-event"

import {
  createAction,
  fileInto,
  needsProject,
  planWrites,
  writeCounts,
} from "./plan-create"
import type { UnitGoalChain } from "./plan-draft"
import type { DraftTeam } from "./plan-teams"
import { EMPTY_PLAN } from "./plan.fixtures"

const draftTeam = (overrides: Partial<DraftTeam>): DraftTeam => ({
  key: "alpha:a,b,c",
  laneId: "alpha",
  storedId: null,
  name: "",
  memberUnitIds: ["a", "b", "c"],
  reserveUnitId: null,
  objectiveIndexes: [0],
  depthByRun: { 2: 4, 3: 4 },
  edited: false,
  ...overrides,
})

const PLAN: LegendaryEventPlan = {
  ...EMPTY_PLAN,
  teams: [
    {
      id: "stored",
      laneId: "alpha",
      name: "Mine",
      sortOrder: 0,
      memberUnitIds: ["x", "y", "z"],
      reserveUnitId: null,
      objectiveIndexes: [1],
      runDepths: [],
    },
  ],
}

const chain = (unitId: string, alreadyPlanned: boolean): UnitGoalChain => ({
  unitId,
  from: undefined,
  steps: [],
  request: { unitId, from: undefined },
  alreadyPlanned,
  plannedGoalIds: alreadyPlanned ? [`goal-${unitId}`] : [],
  plannedStepGoalIds: alreadyPlanned ? [`goal-${unitId}`] : [],
})

const economy = { runs: [], showPaidOptions: false }

describe("planWrites", () => {
  it("writes nothing for kept stored teams and creates the generated ones", () => {
    const writes = planWrites({
      plan: PLAN,
      teams: [draftTeam({ key: "stored", storedId: "stored" }), draftTeam({})],
      chains: [],
      runs: [2, 3],
      economy,
    })
    expect(writes.lanes).toHaveLength(1)
    expect(writes.lanes[0]!.remove).toEqual([])
    expect(writes.lanes[0]!.create.map((team) => team.key)).toEqual([
      "alpha:a,b,c",
    ])
  })

  it("removes the stored teams the draft dropped", () => {
    const writes = planWrites({
      plan: PLAN,
      teams: [],
      chains: [],
      runs: [2, 3],
      economy,
    })
    expect(writes.lanes).toEqual([
      { laneId: "alpha", remove: ["stored"], update: [], create: [] },
    ])
  })

  it("updates an edited stored team instead of removing and recreating it", () => {
    const edited = draftTeam({
      key: "stored",
      storedId: "stored",
      name: "Mine",
      memberUnitIds: ["x", "y", "w"],
      edited: true,
    })
    const writes = planWrites({
      plan: PLAN,
      teams: [edited],
      chains: [],
      runs: [2, 3],
      economy,
    })
    expect(writes.lanes).toEqual([
      { laneId: "alpha", remove: [], update: [edited], create: [] },
    ])
  })

  it("skips goals already planned and unchanged run inputs", () => {
    const writes = planWrites({
      plan: PLAN,
      teams: [draftTeam({ key: "stored", storedId: "stored" })],
      chains: [chain("calgar", false), chain("dante", true)],
      runs: [2, 3],
      economy,
    })
    expect(writes.goals.map((entry) => entry.unitId)).toEqual(["calgar"])
    expect(writes.lanes).toEqual([])
    expect(writes.runs).toEqual([])
  })

  it("saves edited runs (Show paid options is an account setting, never a plan write)", () => {
    const writes = planWrites({
      plan: PLAN,
      teams: [draftTeam({ key: "stored", storedId: "stored" })],
      chains: [],
      runs: [2, 3],
      economy: {
        showPaidOptions: true,
        runs: [
          {
            run: 3,
            ...EMPTY_RUN_INPUT_VALUES,
            regularMissions: 5,
            updatedAt: "",
          },
        ],
      },
    })
    expect(writes.runs).toEqual([
      { run: 3, values: { ...EMPTY_RUN_INPUT_VALUES, regularMissions: 5 } },
    ])
    expect(writes).not.toHaveProperty("showPaidOptions")
  })
})

describe("goals and their project", () => {
  const base = {
    plan: PLAN,
    teams: [draftTeam({ key: "stored", storedId: "stored" })],
    runs: [2, 3] as const,
    economy,
  }

  it("counts the goals created, not the units", () => {
    // Locked and ranked up: an Unlock goal and a Rank goal for one unit.
    const writes = planWrites({
      ...base,
      chains: [
        {
          ...chain("calgar", false),
          request: { unitId: "calgar", from: undefined, rankEnd: "Gold1" },
        },
      ],
    })
    expect(writes.goals).toHaveLength(1)
    expect(writeCounts(writes).goals).toBe(2)
  })

  it("adds goals that already exist to the project, once", () => {
    const writes = (projectGoalIds: string[]) =>
      planWrites({ ...base, chains: [chain("dante", true)], projectGoalIds })
    expect(writes([]).existingGoals).toEqual([
      { unitId: "dante", goalIds: ["goal-dante"] },
    ])
    expect(writeCounts(writes([])).existingGoals).toBe(1)
    expect(writes(["goal-dante"]).existingGoals).toEqual([])
  })

  it("makes no new project without goals, and keeps an existing one", () => {
    const none = planWrites({ ...base, chains: [] })
    const existing = {
      kind: "existing" as const,
      projectId: "project-1",
      goalIds: [],
    }
    expect(needsProject(none)).toBe(false)
    expect(fileInto(none, { kind: "new", name: "Uthar" })).toBeNull()
    expect(fileInto(none, existing)).toBe(existing)
    const some = planWrites({ ...base, chains: [chain("dante", true)] })
    expect(fileInto(some, { kind: "new", name: "Uthar" })).toEqual({
      kind: "new",
      name: "Uthar",
    })
  })

  it("names what Create does: a plan of only existing goals adds them", () => {
    const none = planWrites({ ...base, chains: [] })
    expect(createAction(none, false)).toBe("done")
    // Moving the plan's goals up is a write of its own.
    expect(createAction(none, true)).toBe("farmFirst")
    const existing = planWrites({ ...base, chains: [chain("dante", true)] })
    expect(createAction(existing, true)).toBe("addGoals")
    expect(createAction({ ...existing, lanes: [] }, false)).toBe("addGoals")
    expect(
      createAction(
        planWrites({ ...base, chains: [chain("calgar", false)] }),
        true
      )
    ).toBe("create")
    expect(
      createAction(planWrites({ ...base, teams: [], chains: [] }), false)
    ).toBe("removeTeams")
  })
})
