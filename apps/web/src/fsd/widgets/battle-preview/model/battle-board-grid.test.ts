import { describe, expect, it } from "vitest"
import type { BattleBoardStorageModel } from "@workspace/game-catalog"

import { toBattleBoardGrid } from "./battle-board-grid"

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
    [{ team: 0, column: 0, row: 0 }],
    [
      { team: 0, column: 0, row: 0 },
      { team: 1, column: 0, row: 2 },
      { team: 2, column: 0, row: 3 },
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

  it("is undefined for a spawn set the board does not have", () => {
    expect(toBattleBoardGrid(board, 2)).toBeUndefined()
  })
})
