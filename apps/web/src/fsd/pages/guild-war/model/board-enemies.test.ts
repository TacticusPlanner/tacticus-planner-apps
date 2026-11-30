import { describe, expect, it } from "vitest"
import { guildWarFixture } from "@workspace/game-catalog/testing"

import { required } from "@/shared/lib"

import { enemiesOnBoard } from "./board-enemies"

const board = required(
  guildWarFixture[0]?.maps.find((map) => map.boardId === "EC1_09")?.board,
  "board EC1_09"
)

describe("enemies on board", () => {
  it("stands the listed characters on the defender slots in order", () => {
    const placed = enemiesOnBoard(board, ["ultraCalgar", "bloodDante"])
    expect(placed).toEqual([
      { ...board.defenderSpawns[0], unitId: "ultraCalgar", slot: 1 },
      { ...board.defenderSpawns[1], unitId: "bloodDante", slot: 2 },
    ])
  })

  it("leaves off a character past the last slot the game fills", () => {
    const ids = ["a", "b", "c", "d", "e", "f"]
    expect(enemiesOnBoard(board, ids)).toHaveLength(board.attackerSpawns.length)
  })
})
