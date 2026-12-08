import type { BattleBoardStorageModel } from "@workspace/game-catalog"

import type { BattleBoardGrid } from "@/shared/battle-board"

/** A spawn point's hex, without its team. */
const cell = ({ column, row }: { column: number; row: number }) => ({
  column,
  row,
})

/**
 * A served board with one of its spawn point sets as the shared battle board draws it: team 0 (the
 * player) deploys on the attacker's hexes, every other team on the defender's, and every defender
 * spawn point is marked (unlike Guild War, a battle fields more enemies than the player has
 * hexes). `undefined` when the set is not one of the board's.
 */
export function toBattleBoardGrid(
  board: BattleBoardStorageModel,
  spawnPointsSet: number
): BattleBoardGrid | undefined {
  const spawns = board.spawnPointSets[spawnPointsSet]
  if (!spawns) return undefined
  const defenderSpawns = spawns.filter((spawn) => spawn.team !== 0).map(cell)
  return {
    columns: board.columns,
    rows: board.rows,
    visualColumns: board.visualColumns,
    visualRows: board.visualRows,
    visualFirstColumn: board.visualFirstColumn,
    visualFirstRow: board.visualFirstRow,
    tiles: board.tiles,
    attackerSpawns: spawns.filter((spawn) => spawn.team === 0).map(cell),
    defenderSpawns,
    defenderSlots: defenderSpawns.length,
  }
}
