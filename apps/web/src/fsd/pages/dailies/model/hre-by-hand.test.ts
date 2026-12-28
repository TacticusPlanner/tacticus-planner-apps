import { battleIdSchema, unitIdSchema } from "@workspace/game-domain/schemas"
import { describe, expect, it } from "vitest"

import { hreByHandBattles } from "./hre-by-hand"
import type { PoweredUnit } from "./hre-battle-points"

type Input = Parameters<typeof hreByHandBattles>[0]

const unit = (id: string, faction: string, power: number): PoweredUnit => ({
  id: unitIdSchema.parse(id),
  faction,
  power,
})
const battle = (id: string, overrides = {}): Input["battles"][number] => ({
  id: battleIdSchema.parse(id),
  energyCost: 10,
  enemyPower: 120_000,
  slots: 3,
  alliesFactions: ["Necrons"] as never,
  lightningVictoryTurns: 4,
  rarityCap: null,
  enemyLineup: null,
  ...overrides,
})
/** Every fight is as good as its power against a 50% point at 0.8 of the enemies'. */
const config: Input["config"] = {
  powerRatio: 0.8,
  curve: {
    referencePower: 100_000,
    exponent: 0,
    sureRatio: 1.2,
    stretchRatio: 0.5,
  },
  calibrated: true,
  hordeMultipliers: new Map(),
  unitPower: null,
}
const roster = [
  unit("strong", "Necrons", 200_000),
  unit("b", "Necrons", 40_000),
  unit("c", "Necrons", 35_000),
  unit("d", "Necrons", 24_000),
  unit("e", "Orks", 100_000),
]
const listed = (overrides: Partial<Input> = {}) =>
  hreByHandBattles({
    battles: [battle("I30")],
    scoring: {
      perEnergy: 3,
      perSkull: 1,
      perSkullLightning: 1,
      enemyPowerTable: [5000, 100_000],
    },
    raids: {
      pointsByBattleId: new Map([["I30", 34]]),
      skullsByBattleId: new Map([["I30", 1]]),
    },
    rosterAt: () => roster,
    equippedOf: () => undefined,
    config,
    ...overrides,
  })

describe("hreByHandBattles", () => {
  it("picks the best allied team within the power 4 skulls allow", () => {
    const [row] = listed()
    expect(row).toMatchObject({
      battleId: "I30",
      team: ["b", "c", "d"],
      teamPower: 99_000,
      maxPower: 100_000,
      // 30 for energy, 4 skulls twice and 2 power limits.
      points: 40,
      raidPoints: 34,
    })
    expect(row?.chance).toBeGreaterThan(0.5)
  })

  it("offers every allied character for other teams, at the same estimate", () => {
    const [row] = listed()
    const search = row?.search
    expect(search).toMatchObject({ slots: 3, maxPower: 100_000 })
    expect(search?.candidates.map(({ id }) => id)).toEqual([
      "strong",
      "b",
      "c",
      "d",
    ])
    expect(search?.chanceOf(search.candidates.slice(1))).toBe(row?.chance)
  })

  it("counts no Lightning Victory where the battle has none", () => {
    const [row] = listed({
      battles: [battle("I30", { lightningVictoryTurns: null })],
    })
    expect(row?.points).toBe(36)
  })

  it("leaves out battles that raid at 4 skulls or can't be fought", () => {
    const raids = (skulls: [string, number][]) => ({
      pointsByBattleId: new Map([["I30", 34]]),
      skullsByBattleId: new Map(skulls),
    })
    expect(listed({ raids: raids([["I30", 4]]) })).toEqual([])
    expect(
      listed({
        raids: { pointsByBattleId: new Map(), skullsByBattleId: new Map() },
      })
    ).toEqual([])
  })

  it("leaves out a battle whose best weak team would probably lose", () => {
    expect(listed({ rosterAt: () => roster.slice(0, 2) })).toEqual([])
    expect(listed({ rosterAt: () => roster.slice(0, 1) })).toEqual([])
  })

  it("lists the safest battles first, then the ones that add the most points", () => {
    const rows = listed({
      battles: [
        battle("I30"),
        battle("I31"),
        battle("I32", { enemyPower: 119_000 }),
        battle("I33", { slots: 2 }),
      ],
      raids: {
        pointsByBattleId: new Map([
          ["I30", 38],
          ["I31", 34],
          ["I32", 38],
          ["I33", 34],
        ]),
        skullsByBattleId: new Map([
          ["I30", 3],
          ["I31", 1],
          ["I32", 3],
          ["I33", 1],
        ]),
      },
      rosterAt: () => [
        unit("b", "Necrons", 33_000),
        unit("c", "Necrons", 50_000),
        unit("d", "Necrons", 16_000),
        unit("f", "Necrons", 49_000),
      ],
    })
    expect(rows.map((row) => row.battleId)).toEqual([
      "I31",
      "I33",
      "I30",
      "I32",
    ])
  })
})
