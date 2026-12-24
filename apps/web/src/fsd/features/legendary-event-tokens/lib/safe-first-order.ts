import { required } from "@/shared/lib"

import type { PlannedToken } from "./token-plan"

// Safe plays first (spec: Safe-first order): the plan picks the most points token by token, so a
// strong team is chained down its lane to the edge of its depth before cheaper, safer battles. A
// run spends the same tokens in any order, so each run's tokens are re-sorted to play the safe
// clears first and keep the risky ones for the end, where a failed token or a missed refill costs
// the least.

/** How risky a token is: 0 a safe clear (within the team's safe depth, or a manual depth), 1 a
 *  likely clear (past the safe depth), 2 flagged Maybe clear. */
export type SafetyTier = 0 | 1 | 2

/** One run's tokens: plan indexes `start`..`start + count − 1`. */
interface Section {
  start: number
  count: number
}

const battleKey = (token: Pick<PlannedToken, "laneId" | "battleIndex">) =>
  `${token.laneId}:${token.battleIndex}`

/**
 * The plan's tokens with each section re-sorted safest tier first, plan order within a tier. A
 * token never moves ahead of the token that wins the battle before it (its battle would not be
 * open) or of an earlier token on its own battle (its cells and points assume that one was played),
 * so every token keeps its points and each run its total; running points are recounted and each
 * run's supply slots stay in order. Tokens outside every section keep their places. Returns `tokens` itself when nothing moves.
 */
export function safeFirstOrder(
  tokens: readonly PlannedToken[],
  sections: readonly Section[],
  tierOf: (token: PlannedToken, index: number) => SafetyTier,
  startingPoints: number
): readonly PlannedToken[] {
  // The plan index of the token that wins each battle (clears its defeat-all).
  const winner = new Map<string, number>()
  for (const [index, token] of tokens.entries())
    if (token.clearedIds.includes(0)) winner.set(battleKey(token), index)

  const order = tokens.map((_, index) => index)
  for (const section of sections) {
    const sorted = sortSection(tokens, section, winner, tierOf)
    order.splice(section.start, sorted.length, ...sorted)
  }

  if (order.every((index, at) => index === at)) return tokens
  let runningPoints = startingPoints
  return order.map((index, at) => {
    const token = required(tokens[index], "a planned token")
    const slot = tokens[at]?.slot
    runningPoints += token.points
    return { ...token, runningPoints, ...(slot === undefined ? {} : { slot }) }
  })
}

interface Entry {
  token: PlannedToken
  index: number
}

/** One section's plan indexes in safe-first order. */
function sortSection(
  tokens: readonly PlannedToken[],
  section: Section,
  winner: ReadonlyMap<string, number>,
  tierOf: (token: PlannedToken, index: number) => SafetyTier
): number[] {
  const pending: Entry[] = tokens
    .slice(section.start, section.start + section.count)
    .map((token, offset) => ({ token, index: section.start + offset }))
  const sorted: number[] = []
  while (pending.length > 0) {
    const position = safestReady(pending, winner, tierOf)
    const [chosen] = pending.splice(position, 1)
    sorted.push(required(chosen, "the chosen token").index)
  }
  return sorted
}

/** The position in `pending` of the first ready token of the lowest tier. The first pending token
 *  is always ready: everything it waits on is earlier in the plan. */
function safestReady(
  pending: readonly Entry[],
  winner: ReadonlyMap<string, number>,
  tierOf: (token: PlannedToken, index: number) => SafetyTier
): number {
  let pick = 0
  const first = required(pending[0], "a pending token")
  let pickTier = tierOf(first.token, first.index)
  for (const [position, entry] of pending.entries()) {
    if (pickTier === 0) break
    if (position === 0 || !isReady(entry, pending, winner)) continue
    const tier = tierOf(entry.token, entry.index)
    if (tier < pickTier) {
      pick = position
      pickTier = tier
    }
  }
  return pick
}

/** No earlier pending token wins the battle before this one or plays this battle. A winner before
 *  the section is already played. */
function isReady(
  { token, index }: Entry,
  pending: readonly Entry[],
  winner: ReadonlyMap<string, number>
): boolean {
  const opener = winner.get(
    battleKey({ ...token, battleIndex: token.battleIndex - 1 })
  )
  const key = battleKey(token)
  return pending.every(
    (other) =>
      other.index >= index ||
      (other.index !== opener && battleKey(other.token) !== key)
  )
}
