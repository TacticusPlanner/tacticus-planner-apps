import { firstDifference } from "@/shared/lib"

import { teamDepthBar } from "./team-depth-bar"
import type { TeamCardViewModel } from "./teams.view-model"

/** How a lane's team cards are ordered (feedback Dec 9: manual reordering left the page). */
export const TEAM_SORTS = [
  "run",
  "points",
  "depth",
  "objectives",
  "weakest",
] as const

export type TeamSort = (typeof TEAM_SORTS)[number]

/** Run order: the order the token plan plays the teams. */
const DEFAULT_TEAM_SORT: TeamSort = "run"

/** A stored sort, or the default for anything else. */
export function parseTeamSort(stored: unknown): TeamSort {
  return TEAM_SORTS.find((sort) => sort === stored) ?? DEFAULT_TEAM_SORT
}

type SortableCard = Pick<
  TeamCardViewModel,
  | "id"
  | "incomplete"
  | "displayedDepth"
  | "pointsLeft"
  | "coverage"
  | "estimate"
  | "expectedBattleClears"
  | "sortOrder"
>

/**
 * A lane's team cards in `sort` order. An incomplete team is never played, so it always comes
 * last; ties keep the stored order.
 * - `run`: the team's first token in the token plan (`runOrder`, team id to its first token's
 *   position); a team without a token follows the played ones.
 * - `points`: the most points left within its depth first.
 * - `depth`: the furthest battle first.
 * - `objectives`: the most covered objectives (stored and met) first.
 * - `weakest`: the teams that can't clear battle 1 first, then those close to the next battle,
 *   then the shortest depth.
 */
export function sortTeamCards<T extends SortableCard>(
  cards: readonly T[],
  sort: TeamSort,
  runOrder: ReadonlyMap<string, number> | undefined,
  battleCount: number
): T[] {
  const key = (card: T): number => {
    switch (sort) {
      case "run":
        return runOrder?.get(card.id) ?? Number.MAX_SAFE_INTEGER
      case "points":
        return -(card.pointsLeft ?? -1)
      case "depth":
        return -(card.displayedDepth ?? -1)
      case "objectives":
        return -card.coverage.filter((entry) => entry.derived).length
      case "weakest": {
        // A team that can't clear battle 1 is the weakest of all; then the ones close to their
        // next battle; then the shortest depth (no depth yet last).
        if (card.displayedDepth === 0) return -1
        const close = teamDepthBar(card, battleCount).tone === "close"
        const depth = card.displayedDepth ?? battleCount + 1
        return (close ? 0 : battleCount + 2) + depth
      }
    }
  }
  return cards.toSorted((a, b) =>
    firstDifference(
      Number(a.incomplete) - Number(b.incomplete),
      key(a) - key(b),
      a.sortOrder - b.sortOrder
    )
  )
}

/** Each played team's first token in the token plan, by team id. */
export function teamRunOrder(
  tokens: readonly { teamId: string }[]
): ReadonlyMap<string, number> {
  const order = new Map<string, number>()
  for (const [position, token] of tokens.entries()) {
    if (!order.has(token.teamId)) order.set(token.teamId, position)
  }
  return order
}

/**
 * `cards` in a held order (`ids`): after a depth edit the lane keeps its order, so the card being
 * edited doesn't jump away under the stepper. Null once the lane's teams are no longer the held
 * ones (a team added or deleted), so the sort applies again.
 */
export function holdOrder<T extends { id: string }>(
  cards: readonly T[],
  ids: readonly string[]
): T[] | null {
  if (cards.length !== ids.length) return null
  const byId = new Map(cards.map((card) => [card.id, card]))
  const held: T[] = []
  for (const id of ids) {
    const card = byId.get(id)
    if (!card) return null
    held.push(card)
  }
  return held
}
