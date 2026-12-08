import { useMemo } from "react"
import { battleBoardImageLarge } from "@workspace/game-catalog"

import type { BattleBoardGrid } from "@/shared/battle-board"
import { toById, useCatalogDataset } from "@/shared/local-data"

import { toBattleBoardGrid, withOccupiedEnemyHexes } from "./battle-board-grid"
import { leadsWithBoss, placeEnemies } from "./enemy-placement"
import type { EnemyLineup, EnemyPlacement } from "./enemy-placement"

const NEVER = () => false

/** What a battle's board can be drawn from: its 1080 px art and its grid with the battle's spawns. */
interface BattleBoardView {
  /** The art, undefined when no art ships for the board. */
  src: string | undefined
  /** The grid, undefined while `battle-boards` loads, when it is not served or lacks the board. */
  grid: BattleBoardGrid | undefined
  /** Where the battle's `lineup` starts; undefined without a lineup or a grid. */
  placement: EnemyPlacement | undefined
}

/**
 * A battle's board by its `boardId` and 0-based `spawnPointsSet` (0 when the battle's dataset does not
 * serve one yet): the art from the shipped board folders and the grid from `battle-boards`. With a
 * served enemy `lineup`, where each enemy starts (`fliesIn` names enemies that never start on the
 * board), a second enemy faction's hexes and only the enemy hexes someone starts on; with `bossPlatforms` (or a lineup led by a boss), the
 * hexes a boss can start on.
 */
export function useBattleBoard(
  boardId: string,
  spawnPointsSet = 0,
  {
    lineup,
    fliesIn = NEVER,
    bossPlatforms = false,
  }: {
    lineup?: EnemyLineup | null
    fliesIn?: (id: string) => boolean
    bossPlatforms?: boolean
  } = {}
): BattleBoardView {
  const boards = useCatalogDataset("battle-boards", toById)
  const record =
    boards.status === "ready" ? boards.data.get(boardId) : undefined
  const enemyTeams = lineup?.length ?? 1
  const withPlatforms =
    bossPlatforms || (lineup ? leadsWithBoss(lineup) : false)
  const grid = useMemo(
    () =>
      record
        ? toBattleBoardGrid(record, spawnPointsSet, {
            enemyTeams,
            bossPlatforms: withPlatforms,
          })
        : undefined,
    [record, spawnPointsSet, enemyTeams, withPlatforms]
  )
  const placement = useMemo(
    () =>
      record && grid && lineup
        ? placeEnemies(record, spawnPointsSet, lineup, fliesIn)
        : undefined,
    [record, grid, spawnPointsSet, lineup, fliesIn]
  )
  // With a known lineup, only the enemy hexes someone starts on are marked.
  const shown = useMemo(
    () =>
      grid && placement ? withOccupiedEnemyHexes(grid, placement.placed) : grid,
    [grid, placement]
  )
  return { src: battleBoardImageLarge(boardId), grid: shown, placement }
}
