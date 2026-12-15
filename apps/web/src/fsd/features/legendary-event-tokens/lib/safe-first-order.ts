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
 * so every token keeps its points and each run its total; running points are recounted. Tokens
 * outside every section keep their places. Returns `tokens` itself when nothing moves.
 */
export function safeFirstOrder(
  tokens: readonly PlannedToken[],
  sections: readonly Section[],
  tierOf: (token: PlannedToken) => SafetyTier,
  startingPoints: number
): readonly PlannedToken[] {
  // The plan index of the token that wins each battle (clears its defeat-all).
  const winner = new Map<string, number>()
  for (const [index, token] of tokens.entries())
    if (token.clearedIds.includes(0)) winner.set(battleKey(token), index)

  const order = tokens.map((_, index) => index)
  for (const section of sections) {
    const end = Math.min(section.start + section.count, tokens.length)
    const pending = tokens
      .slice(section.start, end)
      .map((token, offset) => ({ token, index: section.start + offset }))
    const placed = new Set<number>()
    // Tokens before the section are played before it.
    const played = (index: number) => index < section.start || placed.has(index)
    const ready = ({
      token,
      index,
    }: {
      token: PlannedToken
      index: number
    }) => {
      const opener = winner.get(
        battleKey({ ...token, battleIndex: token.battleIndex - 1 })
      )
      if (opener !== undefined && opener < index && !played(opener))
        return false
      return pending.every(
        (other) =>
          other.index >= index || battleKey(other.token) !== battleKey(token)
      )
    }
    let at = section.start
    while (pending.length > 0) {
      // The first pending token is always ready: everything it waits on is earlier in the plan.
      let pick = 0
      let pickTier = tierOf(required(pending[0], "a pending token").token)
      for (const [position, entry] of pending.entries()) {
        if (pickTier === 0) break
        if (position === 0 || !ready(entry)) continue
        const tier = tierOf(entry.token)
        if (tier < pickTier) {
          pick = position
          pickTier = tier
        }
      }
      const [chosen] = pending.splice(pick, 1)
      const { index } = required(chosen, "the chosen token")
      placed.add(index)
      order[at] = index
      at += 1
    }
  }

  if (order.every((index, at) => index === at)) return tokens
  let runningPoints = startingPoints
  return order.map((index) => {
    const token = required(tokens[index], "a planned token")
    runningPoints += token.points
    return { ...token, runningPoints }
  })
}
