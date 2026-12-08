import type { BattleBoardStorageModel } from "@workspace/game-catalog"

import type { BattleBoardGrid } from "@/shared/battle-board"

type BoardSpawn = BattleBoardStorageModel["spawnPointSets"][number][number]

/** A spawn point's hex, without its team. */
const cell = ({ column, row }: { column: number; row: number }) => ({
  column,
  row,
})

/**
 * The enemy teams of a spawn set that start with units on the board, in the order a battle's enemy
 * lineup lists them: every team but the player's (team 0) with a pre-placed (non-wave,
 * non-secondary) spawn point, by ascending team number.
 */
export function enemyTeamsOf(spawns: readonly BoardSpawn[]): number[] {
  return [
    ...new Set(
      spawns
        .filter((spawn) => spawn.team !== 0 && !spawn.wave && !spawn.secondary)
        .map((spawn) => spawn.team)
    ),
  ].toSorted((a, b) => a - b)
}

/**
 * A served board with one of its spawn point sets as the shared battle board draws it: team 0 (the
 * player) deploys on the attacker's hexes, every other team's pre-placed spawn points are the
 * defender's (all marked: unlike Guild War, a battle fields more enemies than the player has hexes)
 * and wave spawn points are marked apart. With `enemyTeams` above 1 (a battle whose lineup has two
 * enemy factions that also fight each other), the enemy teams after the first are `rivalSpawns`.
 * With `bossPlatforms`, the hexes a guild raid boss can start on (its initial platforms) are marked.
 * Space Hulk boards leave out their secondary spawn points (spares the battle does not fill) and mark
 * the hexes that open the next sector's door as `doorTriggers`.
 * `undefined` when the set is not one of the board's.
 */
export function toBattleBoardGrid(
  board: BattleBoardStorageModel,
  spawnPointsSet: number,
  {
    enemyTeams = 1,
    bossPlatforms = false,
  }: { enemyTeams?: number; bossPlatforms?: boolean } = {}
): BattleBoardGrid | undefined {
  const spawns = board.spawnPointSets[spawnPointsSet]
  if (!spawns) return undefined
  const rivalTeams = new Set(enemyTeamsOf(spawns).slice(1, enemyTeams))
  const placed = spawns.filter(
    (spawn) => spawn.team !== 0 && !spawn.wave && !spawn.secondary
  )
  const defenderSpawns = placed
    .filter((spawn) => !rivalTeams.has(spawn.team))
    .map(cell)
  const platforms = bossPlatforms
    ? (board.bossPlatforms ?? [])
        .filter((platform) => platform.initial)
        .map((platform) => platform.hexes.map(cell))
    : []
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
    rivalSpawns: placed.filter((spawn) => rivalTeams.has(spawn.team)).map(cell),
    waveSpawns: spawns
      .filter((spawn) => spawn.team !== 0 && spawn.wave)
      .map(cell),
    bossPlatforms: platforms,
    doorTriggers: (board.doors ?? []).flatMap((door) =>
      door.triggers.map(cell)
    ),
  }
}

/**
 * A grid that marks only the enemy hexes the battle's lineup stands on: a board's spawn set can
 * have more enemy spawn points than the battle fields, and the game leaves the rest empty.
 */
export function withOccupiedEnemyHexes(
  grid: BattleBoardGrid,
  occupied: readonly { column: number; row: number }[]
): BattleBoardGrid {
  const keys = new Set(occupied.map(({ column, row }) => `${column}:${row}`))
  const keep = (cells: readonly { column: number; row: number }[]) =>
    cells.filter(({ column, row }) => keys.has(`${column}:${row}`))
  const defenderSpawns = keep(grid.defenderSpawns)
  return {
    ...grid,
    defenderSpawns,
    defenderSlots: defenderSpawns.length,
    rivalSpawns: keep(grid.rivalSpawns ?? []),
  }
}
