import type { BattleBoardGrid, BoardCell } from "@/shared/battle-board"

/**
 * Where the enemy characters noted for an attack stand on its map: one per defender slot, in the
 * order they were listed, on the spawn points the game fills in that order (as many as the attacker
 * has). A character past the last slot is left off.
 */
export function enemiesOnBoard(
  board: BattleBoardGrid,
  unitIds: readonly string[]
): (BoardCell & { unitId: string; slot: number })[] {
  const slots = board.defenderSpawns.slice(0, board.attackerSpawns.length)
  return unitIds.flatMap((unitId, index) => {
    const cell = slots[index]
    return cell
      ? [{ column: cell.column, row: cell.row, unitId, slot: index + 1 }]
      : []
  })
}
