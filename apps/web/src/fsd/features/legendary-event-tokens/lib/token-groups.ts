import type { PlannedToken } from "./token-plan"
import { sameSwaps } from "./lineup-variants"

export interface TokenGroup {
  teamId: string
  teamName: string
  /** The plan index of the group's first token. */
  start: number
  tokens: PlannedToken[]
}

/** Consecutive planned tokens of the same team, in plan order (spec: Token plan list). */
export function groupTokensByTeam(
  tokens: readonly PlannedToken[]
): TokenGroup[] {
  const groups: TokenGroup[] = []
  for (const [index, token] of tokens.entries()) {
    const last = groups.at(-1)
    if (last && last.teamId === token.teamId) {
      last.tokens.push(token)
    } else {
      groups.push({
        teamId: token.teamId,
        teamName: token.teamName,
        start: index,
        tokens: [token],
      })
    }
  }
  return groups
}

/** One planned token with its plan-wide index. */
export interface IndexedToken {
  token: PlannedToken
  index: number
}

/** A row of the Up next table: one token, or a run of the same team's next battles. */
export interface UpNextGroup {
  entries: IndexedToken[]
  /** The group's points, summed. */
  points: number
}

const sameRow = (a: IndexedToken, b: IndexedToken) =>
  a.index + 1 === b.index &&
  a.token.teamId === b.token.teamId &&
  a.token.laneId === b.token.laneId &&
  a.token.battleIndex + 1 === b.token.battleIndex &&
  a.token.maybe === b.token.maybe &&
  a.token.clearedIds.join() === b.token.clearedIds.join() &&
  sameSwaps(a.token, b.token)

/**
 * Up next's rows (LE audit 4, R9): consecutive tokens of one team on the lane's next battles,
 * clearing the same cells, share one row ("Beta · Battles 1–5 · 5 tokens"), as the Token plan
 * groups them, so five rows of the same avatars don't fill a phone screen. With per-token mission
 * steps (Missions order) each token keeps its own row. At most `rows` rows.
 */
export function groupUpNext(
  entries: readonly IndexedToken[],
  rows: number,
  perToken: boolean,
  /** A token's safe-first tier: a row never mixes safe and likely clears, so its Likely clear
   *  tag holds for every battle in it. */
  tierOf?: (token: PlannedToken) => number
): UpNextGroup[] {
  const groups: UpNextGroup[] = []
  for (const entry of entries) {
    const last = groups.at(-1)
    const previous = last?.entries.at(-1)
    if (
      last &&
      previous &&
      !perToken &&
      sameRow(previous, entry) &&
      tierOf?.(previous.token) === tierOf?.(entry.token)
    ) {
      last.entries.push(entry)
      last.points += entry.token.points
      continue
    }
    if (groups.length === rows) break
    groups.push({ entries: [entry], points: entry.token.points })
  }
  return groups
}
