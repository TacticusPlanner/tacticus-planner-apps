import { describe, expect, it } from "vitest"

import { boardGround, hexFacts, stepCell } from "./hex-facts"
import type { BattleBoardGrid } from "./board-geometry"

// A 2x2 grid: a raised platform, water and an obstacle, one spawn point a side (and a spare).
const board: BattleBoardGrid = {
  columns: 2,
  rows: 2,
  visualColumns: 13,
  visualRows: 14,
  visualFirstColumn: 3,
  visualFirstRow: 2,
  tiles: [
    { column: 0, row: 0, terrain: "DryBush", elevation: 2, blocked: false },
    { column: 1, row: 0, terrain: "Water", elevation: 1, blocked: false },
    { column: 0, row: 1, terrain: "Block", elevation: 2, blocked: true },
    { column: 1, row: 1, terrain: "Grass", elevation: 4, blocked: false },
  ],
  attackerSpawns: [{ column: 0, row: 0 }],
  defenderSpawns: [
    { column: 1, row: 1 },
    { column: 1, row: 0 },
  ],
}

describe("hex facts", () => {
  it("names a hex's terrain and its height against the ground", () => {
    expect(hexFacts(board, { column: 1, row: 1 })).toEqual({
      column: 1,
      row: 1,
      terrain: "Grass",
      impassable: false,
      levelsAboveGround: 2,
      side: "defender",
      slot: 1,
    })
    expect(hexFacts(board, { column: 0, row: 0 })).toMatchObject({
      terrain: "DryBush",
      levelsAboveGround: 0,
      side: "attacker",
    })
  })

  it("marks water and blocked hexes impassable", () => {
    expect(hexFacts(board, { column: 1, row: 0 })).toMatchObject({
      impassable: true,
      levelsAboveGround: -1,
    })
    expect(hexFacts(board, { column: 0, row: 1 })?.impassable).toBe(true)
  })

  it("numbers only the defender spawn points the game fills", () => {
    // The second defender spawn point is a spare: the attacker has one.
    expect(hexFacts(board, { column: 1, row: 0 })?.slot).toBeUndefined()
  })

  it("reads height against the board's own ground, not a fixed level", () => {
    // Most of this board's enterable hexes lie at 1; water sits below them.
    const low: BattleBoardGrid = {
      ...board,
      tiles: [
        { column: 0, row: 0, terrain: "Grass", elevation: 1, blocked: false },
        { column: 1, row: 0, terrain: "Swamp", elevation: 1, blocked: false },
        { column: 0, row: 1, terrain: "Water", elevation: 0, blocked: false },
        { column: 1, row: 1, terrain: "Grass", elevation: 3, blocked: false },
      ],
    }
    expect(boardGround(low)).toBe(1)
    expect(hexFacts(low, { column: 1, row: 0 })?.levelsAboveGround).toBe(0)
    expect(hexFacts(low, { column: 1, row: 1 })?.levelsAboveGround).toBe(2)
    expect(hexFacts(low, { column: 0, row: 1 })?.levelsAboveGround).toBe(-1)
  })

  it("names what else the board marks a hex as", () => {
    const marked: BattleBoardGrid = {
      ...board,
      waveSpawns: [{ column: 0, row: 1 }],
      bossPlatforms: [[{ column: 1, row: 0 }]],
    }
    expect(hexFacts(marked, { column: 0, row: 1 })?.marker).toBe("wave")
    expect(hexFacts(marked, { column: 1, row: 0 })?.marker).toBe("boss")
    expect(hexFacts(marked, { column: 0, row: 0 })?.marker).toBeUndefined()
  })

  it("has no facts for a cell off the grid", () => {
    expect(hexFacts(board, { column: 2, row: 0 })).toBeUndefined()
  })
})

describe("step cell", () => {
  it("moves by arrow key, up towards the defender, kept on the grid", () => {
    const origin = { column: 0, row: 0 }
    expect(stepCell(board, origin, "ArrowUp")).toEqual({ column: 0, row: 1 })
    expect(stepCell(board, origin, "ArrowRight")).toEqual({
      column: 1,
      row: 0,
    })
    expect(stepCell(board, origin, "ArrowDown")).toEqual(origin)
    expect(stepCell(board, origin, "Enter")).toBeUndefined()
  })
})
