import { describe, expect, it } from "vitest"
import type { BattleBoardStorageModel } from "@workspace/game-catalog"

import { leadsWithBoss, placeEnemies } from "./enemy-placement"

const tiles = [0, 1, 2, 3].flatMap((row) =>
  [0, 1, 2, 3].map((column) => ({
    column,
    row,
    terrain: "Grass",
    elevation: 2,
    blocked: false,
  }))
)

const board = (
  spawns: BattleBoardStorageModel["spawnPointSets"][number],
  bossPlatforms: BattleBoardStorageModel["bossPlatforms"] = []
): BattleBoardStorageModel => ({
  id: "C1_01",
  columns: 4,
  rows: 4,
  visualColumns: 13,
  visualRows: 14,
  visualFirstColumn: 3,
  visualFirstRow: 2,
  tiles,
  spawnPointSets: [spawns],
  bossPlatforms,
})

const spawn = (
  team: number,
  column: number,
  row: number,
  wave = false,
  secondary = false
) => ({ team, column, row, wave, secondary })
const npc = (id: string, ladderIndex = 1) => ({ id, ladderIndex })
const never = () => false

describe("placeEnemies", () => {
  it("puts enemy N on the N-th pre-placed spawn point of its team, skipping empty slots", () => {
    const placement = placeEnemies(
      board([
        spawn(0, 0, 0),
        spawn(1, 0, 3),
        spawn(1, 1, 3, true),
        spawn(1, 2, 3),
        spawn(1, 3, 3),
      ]),
      0,
      [[npc("a"), null, npc("b", 4)]],
      never
    )

    expect(placement.placed).toEqual([
      { key: "0-0", column: 0, row: 3, enemy: npc("a"), rival: false },
      { key: "0-2", column: 3, row: 3, enemy: npc("b", 4), rival: false },
    ])
    expect(placement.later).toEqual([])
  })

  it("skips Space Hulk spare (secondary) spawn points", () => {
    const placement = placeEnemies(
      board([spawn(0, 0, 0), spawn(1, 1, 3, false, true), spawn(1, 2, 3)]),
      0,
      [[npc("a")]],
      never
    )

    expect(placement.placed).toEqual([
      { key: "0-0", column: 2, row: 3, enemy: npc("a"), rival: false },
    ])
  })

  it("puts the second lineup list on the second enemy team, as rivals", () => {
    const placement = placeEnemies(
      board([spawn(0, 0, 0), spawn(4, 0, 3), spawn(1, 3, 3)]),
      0,
      [[npc("templar")], [npc("tyranid")]],
      never
    )

    expect(placement.placed).toEqual([
      { key: "0-0", column: 3, row: 3, enemy: npc("templar"), rival: false },
      { key: "1-0", column: 0, row: 3, enemy: npc("tyranid"), rival: true },
    ])
  })

  it("counts enemies past their team's spawn points, and those that fly in, as arriving later", () => {
    const placement = placeEnemies(
      board([spawn(0, 0, 0), spawn(1, 0, 3), spawn(1, 1, 3)]),
      0,
      [[npc("stormboy"), npc("boy"), npc("grot")]],
      (id) => id === "stormboy"
    )

    expect(placement.placed.map((placed) => placed.enemy.id)).toEqual(["boy"])
    expect(placement.later.map((enemy) => enemy.id)).toEqual([
      "stormboy",
      "grot",
    ])
  })

  it("puts a lineup's leading boss on the boss platform and the rest on the other spawn points", () => {
    const platform = [
      { column: 1, row: 2 },
      { column: 2, row: 2 },
      { column: 1, row: 3 },
    ]
    const placement = placeEnemies(
      board(
        [spawn(0, 0, 0), spawn(1, 1, 2), spawn(1, 3, 3), spawn(1, 0, 3)],
        [{ size: 3, hexes: platform, initial: true }]
      ),
      0,
      [[npc("tyranBossHiveTyrantLeviathan"), npc("gaunt"), npc("gaunt")]],
      never
    )

    expect(placement.placed).toEqual([
      {
        key: "0-0",
        column: 1,
        row: 2,
        enemy: npc("tyranBossHiveTyrantLeviathan"),
        rival: false,
        footprint: platform,
      },
      { key: "0-1", column: 3, row: 3, enemy: npc("gaunt"), rival: false },
      { key: "0-2", column: 0, row: 3, enemy: npc("gaunt"), rival: false },
    ])
  })

  it("keeps a lineup that is not led by a boss off the boss platform", () => {
    const placement = placeEnemies(
      board(
        [spawn(0, 0, 0), spawn(1, 1, 2)],
        [{ size: 1, hexes: [{ column: 1, row: 2 }], initial: true }]
      ),
      0,
      [[npc("templNpc1Initiate")]],
      never
    )

    expect(placement.placed).toEqual([
      {
        key: "0-0",
        column: 1,
        row: 2,
        enemy: npc("templNpc1Initiate"),
        rival: false,
      },
    ])
  })
})

describe("leadsWithBoss", () => {
  it("is true for a lineup whose first enemy is a boss NPC", () => {
    expect(leadsWithBoss([[npc("darkaBossLion")]])).toBe(true)
    expect(leadsWithBoss([[npc("orksNpc2OrkBoy"), npc("darkaBossLion")]])).toBe(
      false
    )
    expect(leadsWithBoss([[null]])).toBe(false)
  })
})
