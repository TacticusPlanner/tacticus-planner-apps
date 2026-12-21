import { tokensPastDepth } from "./token-plan"
import type { PlannedToken, TokenPastDepth, TokenPlanLane } from "./token-plan"
import { numberFormat } from "@/shared/lib"

// Bonus attempts (spec: bonus attempts when the plan runs out): once the plan has no token left to
// play but the run still has tokens, the battles past each team's estimate that a spare token could
// try, ranked by the points they would add times the rough chance to clear them.

/** How many bonus attempts the Next token card lists. */
export const MAX_BONUS_ATTEMPTS = 3

export interface BonusAttempt extends Omit<TokenPastDepth, "laneOrder"> {
  /** The rough chance (0–1) the team clears the battle; null without an estimate. */
  chance: number | null
}

export interface BonusAttemptsInput {
  lanes: readonly TokenPlanLane[]
  /** A team's rough chance to clear a battle (0-based); null without an estimate. */
  chanceOf: (teamId: string, battleIndex: number) => number | null
  /** Per team id, the battle (0-based) it already failed this run (a bonus attempt it didn't
   *  clear, or a Stop here that ended it before the battle): it tries neither that battle nor a
   *  later one. */
  missedFrom?: (teamId: string) => number | null
}

/**
 * The bonus attempts, best first: tokens a team could try past the battles it reaches
 * (`tokensPastDepth`), skipping a team on a battle it already missed or a later one. Ranked by
 * expected points (points × chance), then the higher chance, then lane, battle and team order;
 * attempts without a chance follow, by points. One attempt per battle: the team most likely to
 * clear it as ranked.
 */
export function bonusAttempts({
  lanes,
  chanceOf,
  missedFrom,
}: BonusAttemptsInput): BonusAttempt[] {
  const ranked = tokensPastDepth(lanes)
    .filter((token) => {
      const missed = missedFrom?.(token.teamId) ?? null
      return missed === null || token.battleIndex < missed
    })
    .map((token) => ({
      token,
      chance: chanceOf(token.teamId, token.battleIndex),
    }))
    .toSorted((a, b) => {
      if ((a.chance === null) !== (b.chance === null))
        return a.chance === null ? 1 : -1
      const expected = (entry: typeof a) =>
        entry.token.points * (entry.chance ?? 1)
      const order = [
        expected(b) - expected(a),
        (b.chance ?? 0) - (a.chance ?? 0),
        a.token.laneOrder - b.token.laneOrder,
        a.token.battleIndex - b.token.battleIndex,
      ]
      return order.find((difference) => difference !== 0) ?? 0
    })
  const seen = new Set<string>()
  return ranked.flatMap(({ token, chance }) => {
    const battle = `${token.laneId}:${token.battleIndex}`
    if (seen.has(battle)) return []
    seen.add(battle)
    return [
      {
        laneId: token.laneId,
        battleIndex: token.battleIndex,
        teamId: token.teamId,
        teamName: token.teamName,
        clearedIds: token.clearedIds,
        points: token.points,
        maybe: token.maybe,
        chance,
      },
    ]
  })
}

/** A chance as the card shows it: to the nearest 5%, never 0% or 100% (it is a rough guide). */
const shownChance = (chance: number) =>
  Math.min(0.95, Math.max(0.05, Math.round(chance * 20) / 20))

/** A chance as text in the app language: "30%". */
export const formatChance = (language: string, chance: number) =>
  numberFormat(language, { style: "percent" }).format(shownChance(chance))

/** A bonus attempt as a token the card's token view renders (it is never in the plan). */
export const bonusAttemptToken = (attempt: BonusAttempt): PlannedToken => ({
  laneId: attempt.laneId,
  battleIndex: attempt.battleIndex,
  teamId: attempt.teamId,
  teamName: attempt.teamName,
  clearedIds: attempt.clearedIds,
  points: attempt.points,
  runningPoints: 0,
  maybe: attempt.maybe,
  playableNow: true,
})
