import { describe, expect, it } from "vitest"
import type { BattleBoardStorageModel } from "@workspace/game-catalog"

import { toBattleBoardGrid, withOccupiedEnemyHexes } from "./battle-board-grid"

const board: BattleBoardStorageModel = {
  id: "C1_01",
  columns: 1,
  rows: 4,
  visualColumns: 13,
  visualRows: 14,
  visualFirstColumn: 3,
  visualFirstRow: 2,
  tiles: [0, 1, 2, 3].map((row) => ({
    column: 0,
    row,
    terrain: "Grass",
    elevation: 2,
    blocked: false,
  })),
  spawnPointSets: [
    [{ team: 0, column: 0, row: 0, wave: false, secondary: false }],
    [
      { team: 0, column: 0, row: 0, wave: false, secondary: false },
      { team: 1, column: 0, row: 2, wave: false, secondary: false },
      { team: 2, column: 0, row: 3, wave: false, secondary: false },
    ],
  ],
}

describe("toBattleBoardGrid", () => {
  it("draws team 0 as the player's hexes and every other team as the enemy's", () => {
    const grid = toBattleBoardGrid(board, 1)

    expect(grid?.attackerSpawns).toEqual([{ column: 0, row: 0 }])
    expect(grid?.defenderSpawns).toEqual([
      { column: 0, row: 2 },
      { column: 0, row: 3 },
    ])
    // More enemies than player hexes: every enemy spawn point is marked.
    expect(grid?.defenderSlots).toBe(2)
    expect(grid?.tiles).toHaveLength(4)
  })

  it("marks wave spawn points apart from the enemy's pre-placed hexes", () => {
    const grid = toBattleBoardGrid(
      {
        ...board,
        spawnPointSets: [
          [
            { team: 0, column: 0, row: 0, wave: false, secondary: false },
            { team: 1, column: 0, row: 2, wave: true, secondary: false },
            { team: 1, column: 0, row: 3, wave: true, secondary: false },
          ],
        ],
      },
      0
    )

    expect(grid?.defenderSpawns).toEqual([])
    expect(grid?.waveSpawns).toEqual([
      { column: 0, row: 2 },
      { column: 0, row: 3 },
    ])
  })

  it("marks the enemy teams after the first as rivals when the lineup has that many", () => {
    expect(toBattleBoardGrid(board, 1, { enemyTeams: 2 })).toMatchObject({
      defenderSpawns: [{ column: 0, row: 2 }],
      rivalSpawns: [{ column: 0, row: 3 }],
    })
  })

  it("marks the initial boss platforms only when asked", () => {
    const withPlatforms = {
      ...board,
      bossPlatforms: [
        { size: 1, hexes: [{ column: 0, row: 3 }], initial: true },
        { size: 1, hexes: [{ column: 0, row: 1 }], initial: false },
      ],
    }

    expect(toBattleBoardGrid(withPlatforms, 1)?.bossPlatforms).toEqual([])
    expect(
      toBattleBoardGrid(withPlatforms, 1, { bossPlatforms: true })
        ?.bossPlatforms
    ).toEqual([[{ column: 0, row: 3 }]])
  })

  it("keeps only the enemy hexes a lineup stands on", () => {
    const grid = toBattleBoardGrid(board, 1, { enemyTeams: 2 })
    const shown = grid && withOccupiedEnemyHexes(grid, [{ column: 0, row: 3 }])

    expect(shown?.defenderSpawns).toEqual([])
    expect(shown?.defenderSlots).toBe(0)
    expect(shown?.rivalSpawns).toEqual([{ column: 0, row: 3 }])
    expect(shown?.attackerSpawns).toEqual([{ column: 0, row: 0 }])
  })

  it("leaves out Space Hulk spare spawn points and marks the door triggers", () => {
    const grid = toBattleBoardGrid(
      {
        ...board,
        spawnPointSets: [
          [
            { team: 0, column: 0, row: 0, wave: false, secondary: false },
            { team: 1, column: 0, row: 2, wave: false, secondary: false },
            { team: 1, column: 0, row: 3, wave: false, secondary: true },
          ],
        ],
        doors: [
          { column: 0, row: 1, triggers: [{ column: 0, row: 0 }] },
          { column: 0, row: 2, triggers: [{ column: 0, row: 3 }] },
        ],
      },
      0
    )

    expect(grid?.defenderSpawns).toEqual([{ column: 0, row: 2 }])
    expect(grid?.waveSpawns).toEqual([])
    expect(grid?.doorTriggers).toEqual([
      { column: 0, row: 0 },
      { column: 0, row: 3 },
    ])
  })

  it("is undefined for a spawn set the board does not have", () => {
    expect(toBattleBoardGrid(board, 2)).toBeUndefined()
  })
})
