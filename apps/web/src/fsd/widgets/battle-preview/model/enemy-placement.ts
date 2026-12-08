import type { BattleBoardStorageModel } from "@workspace/game-catalog"

import type { BoardCell } from "@/shared/battle-board"

import { enemyTeamsOf } from "./battle-board-grid"

/** One enemy of a battle's served lineup: an NPC at a 1-based ladder index. */
interface LineupEnemy {
  id: string
  ladderIndex: number
}

/**
 * A battle's served enemy lineup: one list per enemy team in game order, null for an empty slot or a
 * power-up (it still takes its spawn point).
 */
export type EnemyLineup = readonly (readonly (LineupEnemy | null)[])[]

/**
 * An enemy standing on its starting hex; `rival` when it belongs to a second enemy faction. A boss
 * on a boss platform names the platform's hexes in `footprint`.
 */
interface PlacedEnemy extends BoardCell {
  key: string
  enemy: LineupEnemy
  rival: boolean
  footprint?: readonly BoardCell[]
}

export interface EnemyPlacement {
  placed: PlacedEnemy[]
  /** Enemies that do not start on the board: past their team's spawn points, or flying in. */
  later: LineupEnemy[]
}

// A boss NPC's id: faction, then "Boss" (tyranBossHiveTyrantLeviathan, darkaBossLion, adeptBossCelestineCE).
const BOSS_ID = /^[a-z]+Boss[A-Z]/

/**
 * Whether a lineup is led by a boss (a Campaign Event's final battle, a boss node of a campaign):
 * on a board with a boss platform, that boss starts on the platform.
 */
export function leadsWithBoss(lineup: EnemyLineup): boolean {
  return BOSS_ID.test(lineup[0]?.[0]?.id ?? "")
}

/**
 * Where a battle's enemies start, as the game's deploy screen shows them: enemy N of the K-th
 * lineup list stands on the N-th pre-placed (non-wave, non-secondary) spawn point of the K-th enemy
 * team of the battle's spawn set (enemy teams by ascending team number). An enemy past its team's spawn points
 * arrives during the battle, and so does one that `fliesIn` (Stormboyz fly into a free hex on their
 * first turn instead of starting on their spawn point). On a board with a boss platform, a lineup led
 * by a boss puts the boss on the board's first initial platform and the rest of its team on the
 * spawn points off the platform, in order (checked on every such campaign battle: the counts then
 * match the spawn points exactly).
 */
export function placeEnemies(
  board: BattleBoardStorageModel,
  spawnPointsSet: number,
  lineup: EnemyLineup,
  fliesIn: (id: string) => boolean
): EnemyPlacement {
  const spawns = board.spawnPointSets[spawnPointsSet] ?? []
  const teams = enemyTeamsOf(spawns)
  const placed: PlacedEnemy[] = []
  const later: LineupEnemy[] = []
  const platform = leadsWithBoss(lineup)
    ? board.bossPlatforms?.find((candidate) => candidate.initial)
    : undefined
  const onPlatform = (cell: BoardCell) =>
    platform?.hexes.some(
      (hex) => hex.column === cell.column && hex.row === cell.row
    ) ?? false
  const boss = lineup[0]?.[0]
  const first = platform?.hexes[0]
  if (boss && platform && first) {
    placed.push({
      key: "0-0",
      column: first.column,
      row: first.row,
      enemy: boss,
      rival: false,
      footprint: platform.hexes.map(({ column, row }) => ({ column, row })),
    })
  }
  lineup.forEach((enemies, teamIndex) => {
    const team = teams[teamIndex]
    const bossTeam = platform !== undefined && teamIndex === 0
    const hexes = spawns.filter(
      (spawn) =>
        team !== undefined &&
        spawn.team === team &&
        !spawn.wave &&
        !spawn.secondary &&
        (!bossTeam || !onPlatform(spawn))
    )
    enemies.forEach((enemy, at) => {
      if (!enemy || (bossTeam && at === 0)) return
      const index = bossTeam ? at - 1 : at
      const hex = hexes[index]
      if (!hex || fliesIn(enemy.id)) {
        later.push(enemy)
        return
      }
      placed.push({
        key: `${teamIndex}-${at}`,
        column: hex.column,
        row: hex.row,
        enemy,
        rival: teamIndex > 0,
      })
    })
  })
  return { placed, later }
}
