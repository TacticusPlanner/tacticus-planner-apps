import type { Progression, Rank } from "@workspace/game-domain"

import type { UnitGoalChain } from "./plan-draft"

/** Whether a team's name already says its lane, as the generated names do ("Alpha · Flying"), so
 *  Review leaves out "in Alpha" (LE audit 2, W6). A player's own name that only starts with the
 *  lane's word ("Alphabet", "Alpha strike") still gets the lane. */
export function teamNameSaysLane(name: string, laneName: string): boolean {
  return name === laneName || name.startsWith(`${laneName} · `)
}

/** What a unit's goals change, as Review names them: where it is now and where it ends, without the
 *  steps between. */
export interface ChainChange {
  unlocks: boolean
  /** `from` is null for a unit not owned yet. */
  rank: { from: Rank | null; to: Rank } | null
  stars: { from: Progression | null; to: Progression } | null
}

export function chainChange({
  from,
  request,
}: Pick<UnitGoalChain, "from" | "request">): ChainChange {
  const { rankEnd, progressionEnd } = request
  return {
    unlocks: !from,
    rank: rankEnd ? { from: from?.rank ?? null, to: rankEnd } : null,
    stars: progressionEnd
      ? { from: from?.progressionIndex ?? null, to: progressionEnd }
      : null,
  }
}
