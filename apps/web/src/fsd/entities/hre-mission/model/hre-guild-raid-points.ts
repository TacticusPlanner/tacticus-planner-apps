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

export type HreGuildRaidPoints = {
  powerLevel: number
  rarities: readonly Rarity[]
  /** The points from this damage in one battle on, per rarity (null where the tier isn't served). */
  tiers: readonly { damage: number; points: readonly (number | null)[] }[]
}

/**
 * What one Guild Raid battle pays by its damage and the boss's rarity. The damage each tier needs
 * grows with the player's Power Level (`damageByPowerLevel`, level 1 first); null for a level it
 * doesn't cover.
 */
export function hreGuildRaidPoints(
  scoring: HreGuildRaidScoring,
  damageByPowerLevel: readonly (readonly number[])[],
  powerLevel: number
): HreGuildRaidPoints | null {
  const damages = damageByPowerLevel[powerLevel - 1]
  return damages
    ? {
        powerLevel,
        rarities: scoring.map(({ rarity }) => rarity),
        tiers: damages.map((damage, tier) => ({
          damage,
          points: scoring.map(({ points }) => points[tier] ?? null),
        })),
      }
    : null
}
