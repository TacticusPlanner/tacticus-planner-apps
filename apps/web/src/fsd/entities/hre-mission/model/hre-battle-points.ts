/** How a campaign battle scores event points, as the event serves it. */
export type HreCampaignScoring = {
  perEnergy: number
  perSkull: number
  /** Added per skull for a Lightning Victory. */
  perSkullLightning: number
  /** Enemy power limits, ascending; each one reached pays a point. */
  enemyPowerTable: readonly number[]
}

/**
 * The enemy power, in percent of the best team's power, under which a battle shows 1, 2 or 3 skulls
 * (Easy, Normal, Hard); from the last one on it shows 4 (Very Hard). The game's
 * `battleDifficultyFactors` (`globalValues.json`).
 */
const SKULL_LIMITS = [50, 85, 120] as const

/** The skulls the game shows on a battle: its enemy power against the best team the player could
 *  deploy there. */
export function battleSkulls(enemyPower: number, teamPower: number): number {
  const percent = (100 * enemyPower) / teamPower
  return 1 + SKULL_LIMITS.filter((limit) => percent >= limit).length
}

/** The most skulls a battle shows. */
export const MAX_SKULLS = SKULL_LIMITS.length + 1

/** The highest team power a battle still shows its most skulls against. On the deployment screen the
 *  game compares the enemies with the team placed, not with the best one. */
export function maxSkullsTeamPower(enemyPower: number): number {
  return (100 * enemyPower) / SKULL_LIMITS[2]
}

/** The power of the strongest team for a battle of `slots` characters. */
export function bestTeamPower(
  slots: number,
  powers: readonly number[]
): number {
  return powers
    .toSorted((a, b) => b - a)
    .slice(0, slots)
    .reduce((total, power) => total + power, 0)
}

/**
 * The points one raid of a battle pays. A raid counts as if no character was lost, so nothing is
 * taken off, and pays the Lightning Victory points of a battle won that way before.
 */
export function hreRaidPoints(
  scoring: HreCampaignScoring,
  battle: {
    energyCost: number
    enemyPower: number
    skulls: number
    lightningVictory: boolean
  }
): number {
  const perSkull =
    scoring.perSkull + (battle.lightningVictory ? scoring.perSkullLightning : 0)
  return (
    battle.energyCost * scoring.perEnergy +
    battle.skulls * perSkull +
    scoring.enemyPowerTable.filter((limit) => battle.enemyPower >= limit).length
  )
}
