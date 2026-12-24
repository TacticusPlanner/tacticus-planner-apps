import { describe, expect, it } from "vitest"
import { battleIdSchema } from "@workspace/game-domain"

import { battle, offPlanBattle, ready } from "@/test/fixtures/daily-raids"

import {
  exhaustedBattleIdsOf,
  materialAlternatives,
  todaysMaterialCell,
} from "./material-details"

const near = battleIdSchema.parse("B5")
const far = battleIdSchema.parse("B6")
const unknown = battleIdSchema.parse("B7")

describe("materialAlternatives", () => {
  const raids = ready({
    sourcesByResource: new Map([
      [
        "U1",
        { battleIds: [battle, unknown, far, near, offPlanBattle], shops: [] },
      ],
    ]),
    eligibleBattleIds: new Set([battle, offPlanBattle]),
  })

  it("lists raidable nodes first, then locked ones closest first with their distance", () => {
    const { campaigns } = materialAlternatives(
      { resourceId: "U1", nodes: [] },
      raids,
      new Set(),
      [
        { battleId: near, distance: "3 battles to go", notes: [] },
        { battleId: far, distance: "20 battles to go", notes: ["Clear X"] },
      ]
    )
    expect(campaigns).toEqual([
      { battleId: battle, locked: false, notes: [] },
      { battleId: offPlanBattle, locked: false, notes: [] },
      {
        battleId: near,
        locked: true,
        distance: "3 battles to go",
        notes: [],
      },
      {
        battleId: far,
        locked: true,
        distance: "20 battles to go",
        notes: ["Clear X"],
      },
      // Not in Goals' unlock paths (another filter locks it): last, with no distance.
      { battleId: unknown, locked: true, distance: undefined, notes: [] },
    ])
  })

  it("keeps a reached battle Raidable only leaves out of the plan unlocked", () => {
    // `eligibleBattleIds` is every reached node, so its manual badge shows instead of a lock.
    const { campaigns } = materialAlternatives(
      { resourceId: "U1", nodes: [] },
      { ...raids, eligibleBattleIds: new Set([battle, near]) },
      new Set(),
      [{ battleId: near, distance: "needs 3 medals", notes: [] }]
    )
    expect(campaigns.slice(0, 2)).toEqual([
      { battleId: battle, locked: false, notes: [] },
      { battleId: near, locked: false, notes: [] },
    ])
  })

  it("leaves out the day's own nodes and lists today's raided-out nodes, muted, before locked ones", () => {
    const { campaigns } = materialAlternatives(
      { resourceId: "U1", nodes: [{ battleId: battle, raidsPerformed: 4 }] },
      raids,
      new Set([offPlanBattle])
    )
    expect(campaigns).toEqual([
      { battleId: offPlanBattle, locked: false, exhausted: true, notes: [] },
      { battleId: unknown, locked: true, distance: undefined, notes: [] },
      { battleId: far, locked: true, distance: undefined, notes: [] },
      { battleId: near, locked: true, distance: undefined, notes: [] },
    ])
  })
})

describe("todaysMaterialCell", () => {
  it("has today's raids, the have / need over every goal and the units in priority order", () => {
    expect(todaysMaterialCell(ready(), "U1")).toMatchObject({
      resourceId: "U1",
      owned: 265,
      target: 500,
      units: [{ unitLabel: "Bellator" }, { unitLabel: "Aleph-Null" }],
      nodes: [{ battleId: battle, raidsPerformed: 7 }],
    })
  })

  it("names every goal's unit the figure counts, one whose need stock covers too", () => {
    const base = ready()
    // Combine goals credits a material's raids to one goal; the total still counts both.
    const today = {
      ...base.today,
      entries: base.today.entries.filter((entry) => entry.goalId === "g2"),
    }
    expect(
      todaysMaterialCell({ ...base, today }, "U1").units.map(
        (unit) => unit.unitLabel
      )
    ).toEqual(["Bellator", "Aleph-Null"])
  })

  it("names the units when today doesn't raid the material", () => {
    expect(todaysMaterialCell(ready(), "U3")).toMatchObject({
      resourceId: "U3",
      units: [{ unitLabel: "Bellator" }],
      nodes: [],
    })
  })
})

describe("exhaustedBattleIdsOf", () => {
  it("keeps only the nodes with no real attempts left", () => {
    expect(
      exhaustedBattleIdsOf({
        attemptsLeftByBattle: new Map([
          [battle, 0],
          [offPlanBattle, 2],
        ]),
      })
    ).toEqual(new Set([battle]))
  })
})
