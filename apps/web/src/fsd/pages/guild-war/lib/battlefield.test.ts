import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "@/shared/lib"

import { attackedCells, cellFits, cellForZone, parseCell } from "./battlefield"

const season = required(guildWarFixture[0], "season A")
const at = (row: number, column: number) => ({ row, column })

describe("attackedCells", () => {
  it("names the zone kind first attacked in each cell", () => {
    const cells = attackedCells(season, [
      { zoneId: "Bunker2", row: 2, column: 0 },
      { zoneId: "Armoury", row: 2, column: 0 },
      { zoneId: "HQ", row: null, column: null },
    ])
    // Twins count as their kind's first copy.
    expect([...cells]).toEqual([[6, "Bunker1"]])
  })
})

describe("cellFits", () => {
  it("keeps the Frontline trenches in row 0 and every other zone above them", () => {
    expect(cellFits(season, "Trenches2", at(0, 2), [])).toBe(true)
    expect(cellFits(season, "Trenches2", at(1, 2), [])).toBe(false)
    expect(cellFits(season, "Armoury", at(4, 0), [])).toBe(true)
    expect(cellFits(season, "Armoury", at(0, 0), [])).toBe(false)
  })

  it("keeps a cell another zone was attacked in for that zone", () => {
    const attacks = [{ zoneId: "HQ", row: 3, column: 2 }]
    expect(cellFits(season, "Armoury", at(3, 2), attacks)).toBe(false)
    expect(cellFits(season, "HQ", at(3, 2), attacks)).toBe(true)
  })

  it("allows no more cells for a zone than it has copies", () => {
    const attacks = [
      { zoneId: "Bunker1", row: 1, column: 0 },
      { zoneId: "Bunker2", row: 2, column: 0 },
    ]
    expect(cellFits(season, "Bunker1", at(2, 0), attacks)).toBe(true)
    expect(cellFits(season, "Bunker1", at(3, 0), attacks)).toBe(false)
    expect(cellFits(season, "HQ", at(3, 0), attacks.slice(0, 1))).toBe(true)
  })

  it("fits nothing without a known zone", () => {
    expect(cellFits(season, null, at(2, 0), [])).toBe(false)
    expect(cellFits(season, "Nowhere", at(2, 0), [])).toBe(false)
    expect(cellFits(undefined, "Armoury", at(2, 0), [])).toBe(false)
  })
})

describe("cellForZone", () => {
  it("keeps the picked cell while the zone fits it, else none", () => {
    expect(cellForZone(season, "Bunker1", at(1, 2), [])).toEqual(at(1, 2))
    expect(cellForZone(season, "Trenches1", at(1, 2), [])).toBeNull()
    expect(cellForZone(season, "Bunker1", null, [])).toBeNull()
  })
})

describe("parseCell", () => {
  it("reads back a stored cell, and nothing else", () => {
    expect(parseCell("2,1")).toEqual(at(2, 1))
    expect(parseCell("5,0")).toBeNull()
    expect(parseCell("")).toBeNull()
  })
})
