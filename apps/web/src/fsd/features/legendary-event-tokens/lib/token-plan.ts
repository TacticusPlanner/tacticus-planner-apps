import { buildSyncedLaneProgress } from "@/entities/legendary-event"
import type {
  AscensionStep,
  LanePointsModel,
  LegendaryEventAnnotation,
  LegendaryEventLaneId,
  LegendaryEventLaneRecord,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { required } from "@/shared/lib"

import type { LineupSwap } from "./lineup-swaps"

// Ported from V1 `TokenEstimationService` (`computeNextToken`, `computeAllTokenUsage`,
// `computeNextBestTokenInTrack`, incremental restrictions and points) onto V2's lane cells (design
// D2). Deliberate deviations from V1 are listed in design D3 and pinned by tests.

/** One team as the planner sees it: its lane order, covered objectives and current-run depth. */
export interface TokenPlanTeam {
  id: string
  name: string
  /** Covered lane objective `index`es (cell id `index + 1`). The reserve never counts. */
  objectiveIndexes: readonly number[]
  /** Battles the team reaches this run (manual depth, else the estimate); null plans nothing. */
  depth: number | null
  /** Per-run depths (the 1-click plan's projected rosters); a token spent in a listed run reads
   *  that run's depth instead of `depth` (see `runSlots`). */
  depthByRun?: Partial<Record<LegendaryEventRun, number | null>>
}

export interface TokenPlanLane {
  laneId: LegendaryEventLaneId
  model: LanePointsModel
  /** `null` for a null lane, `undefined` without a synced entry: both start with nothing cleared. */
  synced: LegendaryEventLaneRecord | null | undefined
  /** In lane order (`sortOrder`). */
  teams: readonly TokenPlanTeam[]
  /** The marks in effect on this lane (`applicableAnnotations`). */
  annotations: readonly LegendaryEventAnnotation[]
}

export interface TokenPlanInput {
  /** Alpha, Beta, Gamma order: the order breaks the last tie. */
  lanes: readonly TokenPlanLane[]
  /** Synced `currentPoints` (0 without an entry). */
  startingPoints: number
  /** The token slots each run supplies, in order (the 1-click plan): with them each token is
   *  valued at its run's `depthByRun`, and a run with nothing left to play leaves its remaining
   *  slots unused, so later runs' deeper teams still get their tokens. */
  runSlots?: readonly RunSlots[]
  /** Plays this team on this battle first (the safest token to the run's milestone), then plans
   *  the rest as usual; ignored when that token earns nothing. */
  first?: TokenChoiceKey
}

/** One team on one battle of a lane. */
export interface TokenChoiceKey {
  laneId: LegendaryEventLaneId
  /** 0-based battle index. */
  battleIndex: number
  teamId: string
}

/** Slots `start`..`end − 1` are spent in `run`. */
export interface RunSlots {
  run: LegendaryEventRun
  start: number
  end: number
}

export interface PlannedToken {
  laneId: LegendaryEventLaneId
  /** 0-based battle index. */
  battleIndex: number
  teamId: string
  teamName: string
  /** Cell ids this token clears: 0 defeat-all, `index + 1` an objective; ascending. */
  clearedIds: number[]
  points: number
  /** Synced points plus every planned token up to and including this one. */
  runningPoints: number
  /** A cell it clears is marked Maybe clear. */
  maybe: boolean
  /** Its battle is playable from synced progress alone (first battle, or the previous battle's
   *  defeat-all already cleared in sync). */
  playableNow: boolean
  /** The supply slot it is spent in, with `runSlots` only (slots a run left unused are skipped). */
  slot?: number
  /** Members the Missions order swaps for this play (spec: Missions order swaps); the team's own
   *  lineup when absent. */
  lineupSwaps?: readonly LineupSwap[]
}

interface TokenPlanLaneResult {
  laneId: LegendaryEventLaneId
  /** Lane maximum minus earned points once every planned token is played. */
  pointsLeftAfterPlan: number
  /** Every battle of the lane is complete in sync. */
  completeInSync: boolean
}

export interface TokenPlan {
  tokens: PlannedToken[]
  totalPoints: number
  lanes: TokenPlanLaneResult[]
}

interface LaneState {
  lane: TokenPlanLane
  cleared: boolean[][]
  /** Per battle, the kill score award earned so far (at most `battlePoints`). */
  killScore: number[]
  /** Per battle, the high score award earned so far (at most `battlePoints`). */
  highScore: number[]
  /** Per battle, per objective id: the cell carries a Stop here mark. */
  stopHere: boolean[][]
  /** Per battle, per objective id: the cell carries a Maybe clear mark. */
  maybeClear: boolean[][]
  /** Per team id, the battle (0-based) its Stop here marks end it at: it plays no later battle
   *  (`stoppedTeams`). Read from synced progress and marks only, so shared by every copy. */
  stopAt: ReadonlyMap<string, number>
}

interface Candidate {
  laneId: LegendaryEventLaneId
  laneOrder: number
  battleIndex: number
  team: TokenPlanTeam
  clearedIds: number[]
  points: number
}

/** Whether a mark grid holds the cell (lookups run for every team on every battle, every token). */
const marked = (grid: readonly boolean[][], battleIndex: number, id: number) =>
  grid[battleIndex]?.[id] === true

/** A lane's starting state, read once per lane: the safest next token plans the same lanes once per
 *  playable choice. `initialLaneState` copies the parts a plan changes. */
const startByLane = new WeakMap<TokenPlanLane, Readonly<LaneState>>()
function laneStart(lane: TokenPlanLane): Readonly<LaneState> {
  const cached = startByLane.get(lane)
  if (cached) return cached
  // The same per-battle reading as the progress grid: cleared cells, kill score and high score.
  const progress = buildSyncedLaneProgress(lane.model, lane.synced)
  const stopHere: boolean[][] = []
  const maybeClear: boolean[][] = []
  for (const annotation of lane.annotations) {
    const grid = annotation.status === "stopHere" ? stopHere : maybeClear
    const row = (grid[annotation.battleIndex] ??= [])
    row[annotation.objectiveId] = true
  }
  const cleared = progress.battles.map((battle) => [...battle.cleared])
  const start: LaneState = {
    lane,
    cleared,
    killScore: progress.battles.map((battle) => battle.killScore),
    highScore: progress.battles.map((battle) => battle.highScore),
    stopHere,
    maybeClear,
    stopAt: stoppedTeams(lane, cleared, stopHere),
  }
  startByLane.set(lane, start)
  return start
}

function initialLaneState(lane: TokenPlanLane): LaneState {
  const start = laneStart(lane)
  return {
    ...start,
    cleared: start.cleared.map((cells) => [...cells]),
    killScore: [...start.killScore],
    highScore: [...start.highScore],
  }
}

const isComplete = (cells: readonly boolean[]) => cells.every(Boolean)

const isAvailable = (state: LaneState, battleIndex: number) =>
  battleIndex === 0 || state.cleared[battleIndex - 1]?.[0] === true

/** A team's objective ids (1-based, as the cells count them), built once per team: `tokenOn` runs
 *  for every team on every open battle for each planned token, and the safest next token plans the
 *  event once per playable choice. */
const coveredByTeam = new WeakMap<TokenPlanTeam, ReadonlySet<number>>()
function coveredIds(team: TokenPlanTeam): ReadonlySet<number> {
  let covered = coveredByTeam.get(team)
  if (!covered) {
    covered = new Set(team.objectiveIndexes.map((index) => index + 1))
    coveredByTeam.set(team, covered)
  }
  return covered
}

/**
 * The battle each team's Stop here marks end it at (apps#1102): Stop here means "no chance with this
 * team", so a team that can't clear its objectives on a battle won't clear a later one either, even
 * when the battle itself is won (its defeat-all cleared, so the next battle is open). On a battle
 * with Stop here marks, the teams whose still-uncleared covered objectives there are all marked (at
 * least one) are the ones the marks stop. When one of them already ends right before the battle
 * (depth = the battle), it is the team that fell short and nobody else is stopped. Otherwise the one
 * that reaches the battle and loses the most marked points there (the earlier team on a tie) is
 * stopped: a whole-battle mark covers every team's objectives, and only the team the plan sent there
 * tried it.
 */
function stoppedTeams(
  lane: TokenPlanLane,
  cleared: readonly (readonly boolean[])[],
  stopHere: readonly boolean[][]
): Map<string, number> {
  const stopAt = new Map<string, number>()
  for (let battleIndex = 0; battleIndex < stopHere.length; battleIndex++) {
    const team = teamStoppedOn(lane, battleIndex, cleared, stopHere)
    if (team && !stopAt.has(team.id)) stopAt.set(team.id, battleIndex)
  }
  return stopAt
}

/** The team the Stop here marks on one battle stop (`stoppedTeams`), or null. */
function teamStoppedOn(
  lane: TokenPlanLane,
  battleIndex: number,
  cleared: readonly (readonly boolean[])[],
  stopHere: readonly boolean[][]
): TokenPlanTeam | null {
  const marks = stopHere[battleIndex]
  const cells = cleared[battleIndex]
  const battle = lane.model.battles[battleIndex]
  if (!marks || !cells || !battle) return null
  let stopped: { team: TokenPlanTeam; lost: number } | null = null
  for (const team of lane.teams) {
    const lost = markedLoss(team, cells, marks, battle.objectiveScores)
    if (lost === null) continue
    // It already ends right before the battle: it is the team that fell short there.
    if (team.depth === battleIndex) return null
    if ((team.depth ?? 0) > battleIndex && (!stopped || lost > stopped.lost))
      stopped = { team, lost }
  }
  return stopped?.team ?? null
}

/** The objective points a team loses to Stop here marks on a battle, when every objective it still
 *  has to clear there (at least one) is marked; null otherwise. */
function markedLoss(
  team: TokenPlanTeam,
  cells: readonly boolean[],
  marks: readonly boolean[],
  objectiveScores: readonly number[]
): number | null {
  let lost: number | null = null
  for (const id of coveredIds(team)) {
    if (cells[id] === true) continue
    if (marks[id] !== true) return null
    lost = (lost ?? 0) + (objectiveScores[id - 1] ?? 0)
  }
  return lost
}

/** The battles a team reaches in `run`: that run's depth when listed, else its depth (0 for none). */
function teamDepth(team: TokenPlanTeam, run: LegendaryEventRun | null): number {
  const depth =
    run !== null && team.depthByRun && run in team.depthByRun
      ? team.depthByRun[run]
      : team.depth
  return depth ?? 0
}

/**
 * Between two teams whose tokens on the same battle are worth the same, whether `team` is the
 * stronger pick than `current` (apps#1115, REQ-304): the one that reaches further past the battle,
 * then the one covering fewer objectives (fewer restrictions in its lineup). A team covering more
 * objectives only ties when those extra objectives are already cleared there, so it still wins
 * every battle where they add points.
 */
function isStrongerPick(
  team: TokenPlanTeam,
  current: TokenPlanTeam,
  run: LegendaryEventRun | null
): boolean {
  const depth = teamDepth(team, run)
  const currentDepth = teamDepth(current, run)
  if (depth !== currentDepth) return depth > currentDepth
  return coveredIds(team).size < coveredIds(current).size
}

/** The value of one team's token on one battle (spec: token value), or null when it earns nothing. */
function tokenOn(
  state: LaneState,
  battleIndex: number,
  team: TokenPlanTeam,
  run: LegendaryEventRun | null
): Pick<Candidate, "clearedIds" | "points"> | null {
  if (teamDepth(team, run) <= battleIndex) return null
  // Its Stop here marks on an earlier battle end it there.
  const stop = state.stopAt.get(team.id)
  if (stop !== undefined && battleIndex > stop) return null
  const cells = state.cleared[battleIndex]
  const battle = state.lane.model.battles[battleIndex]
  if (!cells || !battle) return null
  const covered = coveredIds(team)
  const stopped = state.stopHere[battleIndex]
  const clearedIds: number[] = []
  // A won battle awards its full kill score and its full high score.
  let points =
    Math.max(0, battle.battlePoints - (state.killScore[battleIndex] ?? 0)) +
    Math.max(0, battle.battlePoints - (state.highScore[battleIndex] ?? 0))
  // An index loop: this runs for every team on every open battle for each planned token.
  for (let id = 0; id < cells.length; id++) {
    if (cells[id] || stopped?.[id] === true) continue
    if (id === 0) {
      clearedIds.push(0)
      points += battle.defeatAllPoints
    } else if (covered.has(id)) {
      clearedIds.push(id)
      points += battle.objectiveScores[id - 1] ?? 0
    }
  }
  // Objectives only count on a won battle; a Stop here defeat-all is never played.
  const won = cells[0] === true || clearedIds[0] === 0
  if (!won) return null
  return points > 0 ? { clearedIds, points } : null
}

/** The lane's best token: highest value over its available battles (V1
 *  `computeNextBestTokenInTrack`); on a tie the earlier battle, then the stronger team
 *  (`isStrongerPick`), then the earlier team. */
function bestInLane(
  state: LaneState,
  laneOrder: number,
  run: LegendaryEventRun | null
): Candidate | null {
  let best: Candidate | null = null
  for (const [battleIndex, cells] of state.cleared.entries()) {
    if (isComplete(cells) || !isAvailable(state, battleIndex)) continue
    if (!cells[0] && marked(state.stopHere, battleIndex, 0)) continue
    for (const team of state.lane.teams) {
      const token = tokenOn(state, battleIndex, team, run)
      if (
        token &&
        (!best ||
          token.points > best.points ||
          (token.points === best.points &&
            best.battleIndex === battleIndex &&
            isStrongerPick(team, best.team, run)))
      ) {
        best = {
          laneId: state.lane.laneId,
          laneOrder,
          battleIndex,
          team,
          ...token,
        }
      }
    }
  }
  return best
}

const continues = (
  candidate: Pick<Candidate, "laneId" | "battleIndex"> & { teamId: string },
  previous: PlannedToken | undefined
) =>
  previous !== undefined &&
  candidate.laneId === previous.laneId &&
  candidate.teamId === previous.teamId &&
  candidate.battleIndex === previous.battleIndex + 1

/** The next token across lanes (V1 `computeNextToken`): most points, then the previous token's
 *  team on its next battle, then the earlier lane. */
function chooseAcrossLanes(
  candidates: readonly Candidate[],
  previous: PlannedToken | undefined
): Candidate | null {
  let best: Candidate | null = null
  for (const current of candidates) {
    if (!best || current.points > best.points) {
      best = current
      continue
    }
    if (current.points < best.points) continue
    const currentContinues = continues(
      { ...current, teamId: current.team.id },
      previous
    )
    const bestContinues = continues({ ...best, teamId: best.team.id }, previous)
    if (currentContinues && !bestContinues) best = current
    // Otherwise the earlier lane (iteration order) stays best.
  }
  return best
}

function earnedPoints(state: LaneState): number {
  return state.lane.model.battles.reduce((sum, battle) => {
    const cells = state.cleared[battle.index] ?? []
    const cellPoints = cells.reduce(
      (total, isCleared, id) =>
        isCleared
          ? total +
            (id === 0
              ? battle.defeatAllPoints
              : (battle.objectiveScores[id - 1] ?? 0))
          : total,
      0
    )
    return (
      sum +
      (state.killScore[battle.index] ?? 0) +
      (state.highScore[battle.index] ?? 0) +
      cellPoints
    )
  }, 0)
}

/** Each lane's best token, kept until that lane is played or the run (and so the depths) changes:
 *  a token only changes its own lane. */
interface LaneBest {
  run: LegendaryEventRun | null | undefined
  best: (Candidate | null | undefined)[]
}

/** Each lane's best token, from `laneBest` where a lane's is kept, filling it in where it isn't. */
function laneCandidates(
  states: readonly LaneState[],
  laneBest: LaneBest,
  run: LegendaryEventRun | null
): Candidate[] {
  if (laneBest.run !== run) {
    laneBest.run = run
    laneBest.best = []
  }
  return states.flatMap((state, laneOrder) => {
    let best = laneBest.best[laneOrder]
    if (best === undefined) {
      best = bestInLane(state, laneOrder, run)
      laneBest.best[laneOrder] = best
    }
    return best ? [best] : []
  })
}

/**
 * Orders every token the event still rewards (spec: token plan from synced progress, teams, depths
 * and marks). Pure; recomputed by the caller whenever an input changes, never persisted.
 */
export function planTokens({
  lanes,
  startingPoints,
  runSlots,
  first,
}: TokenPlanInput): TokenPlan {
  const states = lanes.map(initialLaneState)
  const syncedAvailable = states.map((state) =>
    state.cleared.map((_, battleIndex) => isAvailable(state, battleIndex))
  )
  const completeInSync = states.map((state) => state.cleared.every(isComplete))
  const tokens: PlannedToken[] = []
  let runningPoints = startingPoints
  let slot = 0
  const laneBest: LaneBest = { run: undefined, best: [] }

  for (;;) {
    const runSlot = runSlots?.find((entry) => slot < entry.end)
    const run = runSlot?.run ?? null
    const forced =
      tokens.length === 0 && first ? forcedCandidate(states, first, run) : null
    const candidates = forced ? [forced] : laneCandidates(states, laneBest, run)
    const chosen = chooseAcrossLanes(candidates, tokens.at(-1))
    if (!chosen) {
      // Nothing left at this run's depths: the next run may reach further.
      if (!runSlot) break
      slot = runSlot.end
      continue
    }
    const state = required(states[chosen.laneOrder], "the chosen lane")
    laneBest.best[chosen.laneOrder] = undefined
    const cleared = required(
      state.cleared[chosen.battleIndex],
      "the chosen battle's clears"
    )
    for (const id of chosen.clearedIds) {
      cleared[id] = true
    }
    const battle = required(
      state.lane.model.battles[chosen.battleIndex],
      "the chosen battle"
    )
    state.killScore[chosen.battleIndex] = battle.battlePoints
    state.highScore[chosen.battleIndex] = battle.battlePoints
    runningPoints += chosen.points
    tokens.push({
      laneId: chosen.laneId,
      battleIndex: chosen.battleIndex,
      teamId: chosen.team.id,
      teamName: chosen.team.name,
      clearedIds: chosen.clearedIds,
      points: chosen.points,
      runningPoints,
      maybe: chosen.clearedIds.some((id) =>
        marked(state.maybeClear, chosen.battleIndex, id)
      ),
      playableNow:
        syncedAvailable[chosen.laneOrder]?.[chosen.battleIndex] === true,
      ...(runSlots ? { slot } : {}),
    })
    slot += 1
  }

  return {
    tokens,
    totalPoints: runningPoints - startingPoints,
    lanes: states.map((state, laneOrder) => ({
      laneId: state.lane.laneId,
      pointsLeftAfterPlan: Math.max(
        0,
        state.lane.model.maxPoints - earnedPoints(state)
      ),
      completeInSync: completeInSync[laneOrder] ?? false,
    })),
  }
}

/**
 * The same tokens played in a new order (the Missions order), each re-valued from synced progress
 * and the tokens before it: the first token on a battle earns its defeat-all and scores, and a cell
 * an earlier token cleared earns nothing again. A token whose lane or team the lanes no longer hold
 * keeps its values.
 */
export function revalueTokens(
  lanes: readonly TokenPlanLane[],
  tokens: readonly PlannedToken[]
): PlannedToken[] {
  const states = new Map(
    lanes.map((lane) => [lane.laneId, initialLaneState(lane)])
  )
  return tokens.map((token) => {
    const state = states.get(token.laneId)
    const team = state?.lane.teams.find((entry) => entry.id === token.teamId)
    const cells = state?.cleared[token.battleIndex]
    const battle = state?.lane.model.battles[token.battleIndex]
    if (!state || !team || !cells || !battle) return token
    const covered = coveredIds(team)
    const stopped = state.stopHere[token.battleIndex]
    const clearedIds: number[] = []
    let points =
      Math.max(
        0,
        battle.battlePoints - (state.killScore[token.battleIndex] ?? 0)
      ) +
      Math.max(
        0,
        battle.battlePoints - (state.highScore[token.battleIndex] ?? 0)
      )
    for (let id = 0; id < cells.length; id++) {
      if (cells[id] || stopped?.[id] === true) continue
      if (id === 0) {
        clearedIds.push(0)
        points += battle.defeatAllPoints
      } else if (covered.has(id)) {
        clearedIds.push(id)
        points += battle.objectiveScores[id - 1] ?? 0
      }
    }
    for (const id of clearedIds) cells[id] = true
    state.killScore[token.battleIndex] = battle.battlePoints
    state.highScore[token.battleIndex] = battle.battlePoints
    return {
      ...token,
      clearedIds,
      points,
      maybe: clearedIds.some((id) =>
        marked(state.maybeClear, token.battleIndex, id)
      ),
    }
  })
}

/** The forced first token of `planTokens`, when it is a battle playable now that earns points. */
function forcedCandidate(
  states: readonly LaneState[],
  first: TokenChoiceKey,
  run: LegendaryEventRun | null
): Candidate | null {
  const laneOrder = states.findIndex(
    (state) => state.lane.laneId === first.laneId
  )
  const state = states[laneOrder]
  const team = state?.lane.teams.find((entry) => entry.id === first.teamId)
  if (!state || !team) return null
  const cells = state.cleared[first.battleIndex]
  if (!cells || isComplete(cells) || !isAvailable(state, first.battleIndex))
    return null
  const token = tokenOn(state, first.battleIndex, team, run)
  return token
    ? {
        laneId: first.laneId,
        laneOrder,
        battleIndex: first.battleIndex,
        team,
        ...token,
      }
    : null
}

/**
 * Every token that could be played next from synced progress: a team on a battle open in sync
 * that earns points and clears no Maybe clear cell (the choices the safest next token weighs).
 */
export function playableNowChoices(
  lanes: readonly TokenPlanLane[]
): TokenChoiceKey[] {
  return lanes.flatMap((lane) => {
    const state = initialLaneState(lane)
    return state.cleared.flatMap((cells, battleIndex) => {
      if (isComplete(cells) || !isAvailable(state, battleIndex)) return []
      if (!cells[0] && marked(state.stopHere, battleIndex, 0)) return []
      return lane.teams.flatMap((team) => {
        const token = tokenOn(state, battleIndex, team, null)
        if (
          !token ||
          token.clearedIds.some((id) =>
            marked(state.maybeClear, battleIndex, id)
          )
        )
          return []
        return [{ laneId: lane.laneId, battleIndex, teamId: team.id }]
      })
    })
  })
}

/** One team's token on a battle open in sync past the battles it reaches (spec: bonus attempts). */
export interface TokenPastDepth {
  laneId: LegendaryEventLaneId
  /** The lane's place in the input (Alpha, Beta, Gamma order). */
  laneOrder: number
  /** 0-based battle index, at or past the team's depth. */
  battleIndex: number
  teamId: string
  teamName: string
  /** Cell ids it would clear (0 defeat-all, `index + 1` an objective); ascending. */
  clearedIds: number[]
  points: number
  /** A cell it clears is marked Maybe clear. */
  maybe: boolean
}

/**
 * Every token a team could try on a battle open in sync (its lane's first battle, or the previous
 * battle's defeat-all cleared) that it does not reach this run: the battle is at or past its depth,
 * it has a depth, its Stop here marks don't end it before the battle, and it would earn points
 * (valued from synced progress as if it won). `planTokens` never plays these.
 */
export function tokensPastDepth(
  lanes: readonly TokenPlanLane[]
): TokenPastDepth[] {
  return lanes.flatMap((lane, laneOrder) => {
    const state = initialLaneState(lane)
    return state.cleared.flatMap((cells, battleIndex) => {
      if (isComplete(cells) || !isAvailable(state, battleIndex)) return []
      if (!cells[0] && marked(state.stopHere, battleIndex, 0)) return []
      return lane.teams.flatMap((team): TokenPastDepth[] => {
        if (team.depth === null || battleIndex < team.depth) return []
        const token = tokenOn(
          state,
          battleIndex,
          { ...team, depth: battleIndex + 1, depthByRun: undefined },
          null
        )
        if (!token) return []
        return [
          {
            laneId: lane.laneId,
            laneOrder,
            battleIndex,
            teamId: team.id,
            teamName: team.name,
            clearedIds: token.clearedIds,
            points: token.points,
            maybe: token.clearedIds.some((id) =>
              marked(state.maybeClear, battleIndex, id)
            ),
          },
        ]
      })
    })
  })
}

type NextTokenReason =
  | "mostPoints"
  | "mostPointsPlayableNow"
  /** The safest battle (or path) that still reaches the run's milestone (`safestNextToken`). */
  | "safestToMilestone"
  /** A safe clear played before riskier, higher-points battles of the run (`safeFirstOrder`). */
  | "safeFirst"

export interface NextTokenChoice {
  token: PlannedToken
  /** Its position in the plan (0-based). */
  index: number
  reason: NextTokenReason
  /** What the safest path still reaches this run (`safestToMilestone` only). */
  goal?: { milestone: number; step: AscensionStep | null }
}

/** The planned token at `index` could be played next: not flagged Maybe, playable now and no
 *  earlier planned token on its battle. */
export function playableNext(
  tokens: readonly PlannedToken[],
  index: number
): boolean {
  const token = tokens[index]
  return (
    token !== undefined &&
    !token.maybe &&
    token.playableNow &&
    tokens
      .slice(0, index)
      .every(
        (earlier) =>
          earlier.laneId !== token.laneId ||
          earlier.battleIndex !== token.battleIndex
      )
  )
}

/**
 * The token the Next token card shows (design D4): the first planned token that is not flagged
 * Maybe, is playable now and has no earlier planned token on its battle, else the plan's first
 * token; null for an empty plan. A token is valued after every earlier token on its battle, so a
 * later token on a skipped token's battle would assume that skipped token was played.
 */
export function nextToken(
  plan: Pick<TokenPlan, "tokens">
): NextTokenChoice | null {
  const { tokens } = plan
  if (tokens.length === 0) return null
  const found = tokens.findIndex((_, index) => playableNext(tokens, index))
  const index = found === -1 ? 0 : found
  const token = required(tokens[index], "the next token")
  return {
    token,
    index,
    // The plan's first token is the best one available now; a later one was picked because the
    // tokens before it are flagged or not playable yet.
    reason: index === 0 ? "mostPoints" : "mostPointsPlayableNow",
  }
}
