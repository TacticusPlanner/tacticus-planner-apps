import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "../lib"

import { boardGeometry, squareViewBox } from "./board-geometry"
import type { BattleBoardGrid } from "./board-geometry"

const seasonA = required(guildWarFixture[0], "season A")
const fixtureBoard = (boardId: string) =>
  required(
    seasonA.maps.find((map) => map.boardId === boardId)?.board,
    `board ${boardId}`
  )

// A 2x2 grid on a 13x14 visual board at the game's usual offset, all ground level.
const board = (overrides: Partial<BattleBoardGrid> = {}): BattleBoardGrid => ({
  columns: 2,
  rows: 2,
  visualColumns: 13,
  visualRows: 14,
  visualFirstColumn: 3,
  visualFirstRow: 2,
  tiles: [0, 1].flatMap((row) =>
    [0, 1].map((column) => ({
      column,
      row,
      terrain: "Grass",
      elevation: 2,
      blocked: false,
    }))
  ),
  attackerSpawns: [{ column: 0, row: 0 }],
  defenderSpawns: [{ column: 1, row: 1 }],
  ...overrides,
})

/** A hex's centre on the art: the mean of its six corners. */
function centre(points: string): [number, number] {
  const corners = points.split(" ").map((point) => point.split(",").map(Number))
  const mean = (axis: 0 | 1) =>
    corners.reduce((sum, corner) => sum + (corner[axis] ?? 0), 0) /
    corners.length
  return [mean(0), mean(1)]
}

const hexAt = (
  geometry: ReturnType<typeof boardGeometry>,
  column: number,
  row: number
) =>
  required(
    geometry?.hexes.find((hex) => hex.column === column && hex.row === row),
    `hex ${column},${row}`
  )

describe("battle board geometry", () => {
  it("places the grid's first hex on the art by the board size's fit", () => {
    const geometry = boardGeometry(board())
    // Visual column 3 (odd, so half a row up), row 2: on the 13x14 art 25.2 + 3 * 38.4, 519.7 - 2.5 * 39.6.
    const [x, y] = centre(hexAt(geometry, 0, 0).points)
    expect(x).toBeCloseTo(140.4, 0)
    expect(y).toBeCloseTo(420.7, 0)
  })

  it("fits the small 11x12 boards (campaigns, PvP) too", () => {
    const geometry = boardGeometry(board({ visualColumns: 11, visualRows: 12 }))
    // Visual column 3, row 2: on the 11x12 art 38.9 + 3 * 43.1, 492.2 - 2.5 * 44.55.
    const [x, y] = centre(hexAt(geometry, 0, 0).points)
    expect(x).toBeCloseTo(168.2, 0)
    expect(y).toBeCloseTo(380.8, 0)
  })

  it("lays flat-top hexes in columns, odd visual columns half a row higher", () => {
    const geometry = boardGeometry(board())
    const [x0, y0] = centre(hexAt(geometry, 0, 0).points)
    const [xRight, yRight] = centre(hexAt(geometry, 1, 0).points)
    const [xUp, yUp] = centre(hexAt(geometry, 0, 1).points)
    expect(xRight - x0).toBeCloseTo(38.4, 0)
    expect(yRight - y0).toBeCloseTo(39.6 / 2, 0)
    expect(xUp).toBeCloseTo(x0, 1)
    expect(y0 - yUp).toBeCloseTo(39.6, 0)
  })

  it("draws a raised hex higher, as the art shows a platform's top", () => {
    const flat = boardGeometry(board())
    const raised = boardGeometry(
      board({
        tiles: board().tiles.map((tile) =>
          tile.column === 1 && tile.row === 0 ? { ...tile, elevation: 4 } : tile
        ),
      })
    )
    const [, flatY] = centre(hexAt(flat, 1, 0).points)
    const [, raisedY] = centre(hexAt(raised, 1, 0).points)
    expect(flatY - raisedY).toBeCloseTo(2 * 6.1, 0)
  })

  it("marks deployment hexes before blocked ones", () => {
    const geometry = boardGeometry(
      board({
        tiles: board().tiles.map((tile) => ({
          ...tile,
          blocked: tile.row === 0,
        })),
      })
    )
    expect(geometry?.hexes.map((hex) => hex.kind)).toEqual([
      "attacker",
      "blocked",
      "open",
      "defender",
    ])
  })

  it("marks Space Hulk door triggers", () => {
    const geometry = boardGeometry(
      board({ doorTriggers: [{ column: 0, row: 1 }] })
    )
    expect(geometry?.hexes.map((hex) => hex.kind)).toContain("trigger")
  })

  it("crops the art to the grid with half a hex of margin", () => {
    const geometry = boardGeometry(fixtureBoard("EC1_09"))
    expect(geometry?.hexes).toHaveLength(63)
    const box = required(geometry?.viewBox, "view box")
    expect(box.x).toBeGreaterThan(0)
    expect(box.x + box.width).toBeLessThanOrEqual(512)
    // Six column steps between the outer centres, half a hex (2/3 of a step) to each outer edge
    // and half a hex of margin either side.
    expect(box.width).toBeCloseTo((6 + 4 * (2 / 3)) * 38.4, 0)
  })

  it("serves the deploy screen's hexes of a pool board", () => {
    const kinds = boardGeometry(fixtureBoard("EC1_09"))?.hexes.map(
      (hex) => hex.kind
    )
    expect(kinds?.filter((kind) => kind === "attacker")).toHaveLength(5)
    expect(kinds?.filter((kind) => kind === "defender")).toHaveLength(5)
  })

  it("marks only as many defender spawn points as the attacker has, in the game's order", () => {
    const geometry = boardGeometry(
      board({
        attackerSpawns: [{ column: 0, row: 0 }],
        defenderSpawns: [
          { column: 1, row: 1 },
          { column: 0, row: 1 },
        ],
      })
    )
    expect(hexAt(geometry, 1, 1).kind).toBe("defender")
    expect(hexAt(geometry, 0, 1).kind).toBe("open")
  })

  it("numbers the defender slots in the order the game fills them", () => {
    const geometry = boardGeometry(
      board({
        attackerSpawns: [
          { column: 0, row: 0 },
          { column: 1, row: 0 },
        ],
        defenderSpawns: [
          { column: 1, row: 1 },
          { column: 0, row: 1 },
        ],
      })
    )
    expect(hexAt(geometry, 1, 1).slot).toBe(1)
    expect(hexAt(geometry, 0, 1).slot).toBe(2)
    expect(hexAt(geometry, 0, 0).slot).toBeUndefined()
  })

  it("gives each hex its centre, where a unit on it is drawn", () => {
    const hex = hexAt(boardGeometry(board()), 0, 0)
    const [x, y] = centre(hex.points)
    expect(hex.centre.x).toBeCloseTo(x, 0)
    expect(hex.centre.y).toBeCloseTo(y, 0)
  })

  it("gives a board whose art size has no fit no geometry", () => {
    expect(boardGeometry(board({ visualColumns: 15, visualRows: 15 }))).toBe(
      undefined
    )
  })

  it("squares a crop around its centre, kept on the art", () => {
    expect(squareViewBox({ x: 100, y: 50, width: 300, height: 400 })).toEqual({
      x: 50,
      y: 50,
      width: 400,
      height: 400,
    })
    expect(squareViewBox({ x: 10, y: 0, width: 200, height: 500 })).toEqual({
      x: 0,
      y: 0,
      width: 500,
      height: 500,
    })
  })
})
