import type { PlannedToken } from "./token-plan"
import { sameSwaps } from "./lineup-variants"
import { groupTokensByTeam } from "./token-groups"

/** Consecutive tokens of one team that play the next battle of the same lane and clear the same
 *  cells, folded into one row of the Token plan (spec: Token plan list). */
export interface TokenBattleRun {
  /** The plan index of the run's first token. */
  start: number
  tokens: PlannedToken[]
}

function sameCells(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/**
 * Splits a team group's tokens (`start` being the first one's plan index) into runs of
 * consecutive battles of one lane that clear the same cells with the same lineup; a token that
 * breaks the chain starts a new run, so a run of one token is a plain row.
 */
export function groupTokenBattleRuns(
  tokens: readonly PlannedToken[],
  start: number
): TokenBattleRun[] {
  const runs: TokenBattleRun[] = []
  for (const [offset, token] of tokens.entries()) {
    const last = runs.at(-1)
    const previous = last?.tokens.at(-1)
    if (
      last &&
      previous &&
      previous.laneId === token.laneId &&
      previous.battleIndex + 1 === token.battleIndex &&
      sameCells(previous.clearedIds, token.clearedIds) &&
      sameSwaps(previous, token)
    ) {
      last.tokens.push(token)
    } else {
      runs.push({ start: start + offset, tokens: [token] })
    }
  }
  return runs
}

/** Whether any team group in these slices of the plan folds into a row of several battles, i.e.
 *  whether the Token plan has anything for Expand all to open. */
export function hasFoldedBattleRuns(
  tokens: readonly PlannedToken[],
  slices: readonly { start: number; count: number }[]
): boolean {
  return slices.some(({ start, count }) =>
    groupTokensByTeam(tokens.slice(start, start + count)).some((group) =>
      groupTokenBattleRuns(group.tokens, start + group.start).some(
        (run) => run.tokens.length > 1
      )
    )
  )
}

/** Whether any team group in these slices plays more than one row, i.e. whether a phone, where
 *  such groups start as one summary line (LE audit 4, W5), has anything for Expand all to open. */
export function hasMultiRowGroups(
  tokens: readonly PlannedToken[],
  slices: readonly { start: number; count: number }[]
): boolean {
  return slices.some(({ start, count }) =>
    groupTokensByTeam(tokens.slice(start, start + count)).some(
      (group) =>
        groupTokenBattleRuns(group.tokens, start + group.start).length > 1
    )
  )
}

/** A team group's one-line summary on a phone: its tokens, the battles they span, the points they
 *  add and the running total after the last. */
export interface TokenGroupSummary {
  count: number
  firstBattle: number
  lastBattle: number
  points: number
  running: number
}

export function tokenGroupSummary(
  tokens: readonly PlannedToken[]
): TokenGroupSummary | null {
  const last = tokens.at(-1)
  if (!last) return null
  const battles = tokens.map((token) => token.battleIndex + 1)
  return {
    count: tokens.length,
    firstBattle: Math.min(...battles),
    lastBattle: Math.max(...battles),
    points: tokens.reduce((sum, token) => sum + token.points, 0),
    running: last.runningPoints,
  }
}

/** Whether a team's name already says its lane ("Alpha · Flying"), so the group header needs no
 *  lane of its own: rows no longer repeat it (LE audit 4, W5). */
export function teamNameShowsLane(
  teamName: string,
  laneLabel: string
): boolean {
  return teamName
    .trim()
    .toLocaleLowerCase()
    .startsWith(laneLabel.trim().toLocaleLowerCase())
}
