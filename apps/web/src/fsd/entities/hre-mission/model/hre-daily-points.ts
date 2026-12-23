/** The modes that score event points, as the player pays for them: energy, or a mode's tokens. */
const HRE_POINT_SOURCES = ["energy", "arena", "guildRaid"] as const
type HrePointSource = (typeof HRE_POINT_SOURCES)[number]

/**
 * About how many points one energy or token pays. The game's formulas (`scorePoints` of the event):
 * - A campaign battle pays 3 per energy, 1 per skull of difficulty, 1 more per skull for a Lightning
 *   Victory and up to 10 for the enemy's power. A raid loses nobody and keeps an earlier Lightning
 *   Victory, so a 6 or 10 energy raid ends at 3.5 to 5 per energy.
 * - An Arena win pays 11 per skull, less one per skull for each character lost, plus the enemy's
 *   power: a win at 2 or 3 skulls.
 * - A Guild Raid battle pays 1 to 70 by the boss's rarity and the damage dealt: a good hit on a
 *   Legendary boss.
 */
export const HRE_POINT_RATES: Readonly<Record<HrePointSource, number>> = {
  energy: 4,
  arena: 30,
  guildRaid: 40,
}

/** Tokens that regenerate in a day: one every 9,600 seconds in Arena, one every 12 hours in Guild
 *  Raids. */
const TOKENS_PER_DAY = { arena: 9, guildRaid: 2 }

export type HreDailyPoints = {
  sources: readonly {
    id: HrePointSource
    /** The energy or tokens a day gives. */
    amount: number
    /** About the points each pays. */
    rate: number
    points: number
  }[]
  total: number
}

/** About the event points a day brings when all its energy and tokens are spent on the event. */
export function hreDailyPoints(energyPerDay: number): HreDailyPoints {
  const amounts = { energy: energyPerDay, ...TOKENS_PER_DAY }
  const sources = HRE_POINT_SOURCES.map((id) => ({
    id,
    amount: amounts[id],
    rate: HRE_POINT_RATES[id],
    points: amounts[id] * HRE_POINT_RATES[id],
  }))
  return {
    sources,
    total: sources.reduce((total, source) => total + source.points, 0),
  }
}
