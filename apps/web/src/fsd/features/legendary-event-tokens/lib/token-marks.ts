import type { LegendaryEventAnnotationStatus } from "@/entities/legendary-event"

/**
 * The cells a Next token card action marks (design D5): Stop here marks every cell the token
 * clears Stop here; Maybe clear marks its objective cells Maybe clear, or its defeat-all cell
 * when it clears no objective.
 */
export function tokenMarkIds(
  clearedIds: readonly number[],
  status: LegendaryEventAnnotationStatus
): number[] {
  if (status === "stopHere") return [...clearedIds]
  const objectives = clearedIds.filter((id) => id > 0)
  return objectives.length > 0
    ? objectives
    : clearedIds.filter((id) => id === 0)
}

/** What a Next token card action does (LE audit 4, R4 and R5). */
export interface TokenMarkOutcome {
  /** The team's new manual depth for the current run (the battles before the one it can't clear),
   *  or null to leave its depth alone. */
  depth: number | null
  /** The team's objective indexes (0-based) it drops: it can't clear them on the lane's first
   *  battle, so it won't later either. */
  dropObjectives: number[]
  /** Mark the token's cells: a Maybe clear always does; a Stop here only when no other team of the
   *  lane reaches the battle, so nobody will play them. */
  markCells: boolean
}

/**
 * What a token action does. Maybe clear ("might clear with a retry") only marks the token's cells:
 * the plan keeps the battle but suggests safer ones first, and Clear marks undoes it fully. It never
 * touches the team's depth (it used to cap it for good, R4). Stop here ("no chance with this team")
 * ends the team before this battle: its depth becomes the battles before it. On battle 1, where no
 * depth fits, the team drops the objectives the token was for, so the plan doesn't send it to the
 * next battle for the same objectives (R5); a defeat-all-only token there is marked. Cells are marked
 * only when no other team of the lane reaches the battle (or covers the dropped objective).
 */
export function tokenMarkOutcome(input: {
  status: LegendaryEventAnnotationStatus
  teamId: string
  laneId: string
  battleIndex: number
  /** The cells the token clears (0 defeat-all, k objective index k − 1). */
  clearedIds: readonly number[]
  teams: readonly {
    id: string
    laneId: string
    objectiveIndexes?: readonly number[]
  }[]
  /** A team's depth this run (manual, else the estimate); null when it has none. */
  depthOf: (teamId: string) => number | null
}): TokenMarkOutcome {
  if (input.status === "maybeClear") {
    return { depth: null, dropObjectives: [], markCells: true }
  }
  const others = input.teams.filter(
    (team) =>
      team.id !== input.teamId &&
      team.laneId === input.laneId &&
      (input.depthOf(team.id) ?? 0) > input.battleIndex
  )
  if (input.battleIndex >= 1) {
    return {
      depth: input.battleIndex,
      dropObjectives: [],
      markCells: others.length === 0,
    }
  }
  const own = input.teams.find((team) => team.id === input.teamId)
  const dropObjectives = input.clearedIds
    .filter((id) => id > 0)
    .map((id) => id - 1)
    .filter((index) => own?.objectiveIndexes?.includes(index) ?? false)
  if (dropObjectives.length === 0) {
    return { depth: null, dropObjectives: [], markCells: true }
  }
  const covered = others.some((team) =>
    dropObjectives.some((index) => team.objectiveIndexes?.includes(index))
  )
  return { depth: null, dropObjectives, markCells: !covered }
}

/**
 * The team a Stop here on a whole battle from the progress grid ends before that battle (apps#1102),
 * as the Next token card's Stop here does: the team the token plan plays first on the battle, else
 * the lane's team reaching it furthest (the earlier on a tie) that has something left to clear there
 * (the battle's defeat-all, or an objective it covers). Null on battle 1, where no depth fits, or
 * when no team reaches the battle.
 */
export function gridStopTeam(input: {
  laneId: string
  battleIndex: number
  /** The battle's cells cleared in sync (0 defeat-all, k objective index k − 1). */
  cleared: readonly boolean[]
  /** The token plan, in plan order. */
  tokens: readonly { laneId: string; battleIndex: number; teamId: string }[]
  /** The lane's teams in lane order. */
  teams: readonly {
    id: string
    laneId: string
    objectiveIndexes: readonly number[]
  }[]
  /** A team's depth this run (manual, else the estimate); null when it has none. */
  depthOf: (teamId: string) => number | null
}): string | null {
  if (input.battleIndex < 1) return null
  const reaches = (teamId: string) =>
    (input.depthOf(teamId) ?? 0) > input.battleIndex
  const planned = input.tokens.find(
    (token) =>
      token.laneId === input.laneId &&
      token.battleIndex === input.battleIndex &&
      reaches(token.teamId)
  )
  if (planned) return planned.teamId
  let best: { id: string; depth: number } | null = null
  for (const team of input.teams) {
    if (team.laneId !== input.laneId || !reaches(team.id)) continue
    const open =
      input.cleared[0] !== true ||
      team.objectiveIndexes.some((index) => input.cleared[index + 1] !== true)
    const depth = input.depthOf(team.id) ?? 0
    if (open && (!best || depth > best.depth)) best = { id: team.id, depth }
  }
  return best?.id ?? null
}
