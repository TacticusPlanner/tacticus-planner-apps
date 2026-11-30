import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "@/shared/lib"

import {
  attackedCells,
  canSwap,
  cellForZone,
  defaultLayout,
  parseCell,
  parseLayout,
  swapCells,
  warLayout,
  zoneAt,
} from "./battlefield"

const season = required(guildWarFixture[0], "season A")
const at = (row: number, column: number) => ({ row, column })

describe("defaultLayout", () => {
  it("puts each zone in the cell the season places it in, the trenches in row 0", () => {
    const layout = defaultLayout(season)
    expect(zoneAt(layout, at(0, 1))).toBe("Trenches2")
    expect(zoneAt(layout, at(3, 2))).toBe("Armoury")
    expect(zoneAt(layout, at(4, 1))).toBe("HQ")
  })
})

describe("warLayout", () => {
  it("keeps a stored layout that fits the season, else the game's", () => {
    const moved = swapCells(defaultLayout(season), at(3, 2), at(4, 1))
    expect(zoneAt(warLayout(season, moved, []), at(3, 2))).toBe("HQ")
    expect(warLayout(season, ["Armoury"], [])).toEqual(defaultLayout(season))
  })

  it("puts the zone kind an attack was logged at in its cell", () => {
    // Logged at the HQ's cell on the Armoury: the Armoury moves there.
    const layout = warLayout(season, null, [
      { zoneId: "Armoury", row: 4, column: 1 },
    ])
    expect(zoneAt(layout, at(4, 1))).toBe("Armoury")
    expect(zoneAt(layout, at(3, 2))).toBe("HQ")
  })

  it("places twin zones in two cells", () => {
    // Bunker attacks stored as the kind's first copy, in its own cell and its twin's.
    const layout = warLayout(season, null, [
      { zoneId: "Bunker1", row: 2, column: 0 },
      { zoneId: "Bunker1", row: 1, column: 0 },
    ])
    expect(
      [zoneAt(layout, at(2, 0)), zoneAt(layout, at(1, 0))].toSorted((a, b) =>
        String(a).localeCompare(String(b))
      )
    ).toEqual(["Bunker1", "Bunker2"])
  })
})

describe("canSwap", () => {
  const layout = defaultLayout(season)

  it("trades two movable zones of different kinds", () => {
    expect(canSwap(season, layout, new Map(), at(3, 2), at(4, 1))).toBe(true)
  })

  it("keeps the trenches, twins and attacked cells put", () => {
    expect(canSwap(season, layout, new Map(), at(0, 0), at(1, 1))).toBe(false)
    expect(canSwap(season, layout, new Map(), at(1, 0), at(1, 2))).toBe(false)
    const pinned = attackedCells(season, [
      { zoneId: "Armoury", row: 3, column: 2 },
    ])
    expect(canSwap(season, layout, pinned, at(3, 2), at(4, 1))).toBe(false)
  })
})

describe("cellForZone", () => {
  it("keeps the picked cell when it holds the zone, else takes the zone's first cell", () => {
    const layout = defaultLayout(season)
    expect(cellForZone(season, layout, "Bunker1", at(1, 2))).toEqual(at(1, 2))
    expect(cellForZone(season, layout, "Bunker1", at(3, 2))).toEqual(at(1, 0))
    expect(cellForZone(season, layout, "Nowhere", null)).toBeNull()
  })
})

describe("stored text", () => {
  it("reads back cells and layouts, and nothing else", () => {
    expect(parseCell("2,1")).toEqual(at(2, 1))
    expect(parseCell("5,0")).toBeNull()
    expect(parseCell("")).toBeNull()
    expect(parseLayout("a,b")).toBeNull()
  })
})
