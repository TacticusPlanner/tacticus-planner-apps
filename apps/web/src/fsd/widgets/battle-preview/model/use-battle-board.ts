import { useMemo } from "react"
import { battleBoardImageLarge } from "@workspace/game-catalog"

import type { BattleBoardGrid } from "@/shared/battle-board"
import { toById, useCatalogDataset } from "@/shared/local-data"

import { toBattleBoardGrid } from "./battle-board-grid"

/** What a battle's board can be drawn from: its 1080 px art and its grid with the battle's spawns. */
interface BattleBoardView {
  /** The art, undefined when no art ships for the board. */
  src: string | undefined
  /** The grid, undefined while `battle-boards` loads, when it is not served or lacks the board. */
  grid: BattleBoardGrid | undefined
}

/**
 * A battle's board by its `boardId` and 0-based `spawnPointsSet` (0 when the battle's dataset does not
 * serve one yet): the art from the shipped board folders and the grid from `battle-boards`.
 */
export function useBattleBoard(
  boardId: string,
  spawnPointsSet = 0
): BattleBoardView {
  const boards = useCatalogDataset("battle-boards", toById)
  const record =
    boards.status === "ready" ? boards.data.get(boardId) : undefined
  const grid = useMemo(
    () => (record ? toBattleBoardGrid(record, spawnPointsSet) : undefined),
    [record, spawnPointsSet]
  )
  return { src: battleBoardImageLarge(boardId), grid }
}
