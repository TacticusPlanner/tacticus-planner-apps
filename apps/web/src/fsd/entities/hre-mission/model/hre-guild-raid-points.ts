import type { Rarity } from "@workspace/game-domain"
import { rarityOrder } from "@workspace/game-domain"

/** The event points of one Guild Raid battle on a boss of a rarity, one per damage tier, lowest
 *  first. */
export type HreGuildRaidScoring = readonly {
  rarity: Rarity
  points: readonly number[]
}[]

/** The served points table by boss rarity, lowest rarity first; null without a known rarity. */
export function servedGuildRaidScoring(
  table: Readonly<Record<string, readonly number[]>> | undefined
): HreGuildRaidScoring | null {
  const scoring = rarityOrder.flatMap((rarity) => {
    const points = table?.[rarity]
    return points ? [{ rarity, points }] : []
  })
  return scoring.length > 0 ? scoring : null
}

/** The points of a battle that deals `from` to `to` damage; `to` is null for the highest tier. */
export type HreGuildRaidTier = {
  from: number
  to: number | null
  points: number
}

export type HreGuildRaidPoints = {
  powerLevel: number
  /** Per boss rarity, lowest first; the tiers lowest damage first. */
  bosses: readonly { rarity: Rarity; tiers: readonly HreGuildRaidTier[] }[]
}

/**
 * What one Guild Raid battle pays by its damage and the boss's rarity. The damage each tier needs
 * grows with the player's Power Level (`damageByPowerLevel`, level 1 first); null for a level it
 * doesn't cover. A tier without served points is left out.
 */
export function hreGuildRaidPoints(
  scoring: HreGuildRaidScoring,
  damageByPowerLevel: readonly (readonly number[])[],
  powerLevel: number
): HreGuildRaidPoints | null {
  const damages = damageByPowerLevel[powerLevel - 1]
  if (!damages) return null
  return {
    powerLevel,
    bosses: scoring.map(({ rarity, points }) => {
      const limits = damages.slice(0, points.length)
      return {
        rarity,
        tiers: limits.map((from, tier) => {
          const next = limits[tier + 1]
          return {
            from,
            to: next === undefined ? null : next - 1,
            points: points[tier] ?? 0,
          }
        }),
      }
    }),
  }
}
