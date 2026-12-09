import type { CSSProperties } from "react"
import type { Rank } from "@workspace/game-domain"

/** The chip's rank shading: the rank colour at 30% over the card, edged at 70% (lighter than the
 *  leaderboards' `rankTone`, so the name and the rarity badge stay the first thing read). */
export function chipRankTone(
  rank: Rank | undefined
): CSSProperties | undefined {
  if (rank === undefined) return undefined
  const token = `var(--rank-${rank.toLowerCase()})`
  return {
    backgroundColor: `color-mix(in oklab, ${token} 30%, var(--card))`,
    borderColor: `color-mix(in oklab, ${token} 70%, var(--card))`,
  }
}

/** The board tile's rank background, as V1's "Rank Background": the rank colour at 55% over the
 *  card, so a column reads by rank at a glance (feedback Dec 9). */
export function tileRankTone(
  rank: Rank | undefined
): CSSProperties | undefined {
  if (rank === undefined) return undefined
  return {
    backgroundColor: `color-mix(in oklab, var(--rank-${rank.toLowerCase()}) 55%, var(--card))`,
  }
}
