import { describe, expect, it } from "vitest"

import { hexFacts, stepCell } from "./hex-facts"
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
