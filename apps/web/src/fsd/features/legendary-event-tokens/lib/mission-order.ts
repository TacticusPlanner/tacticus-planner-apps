import {
  UNTRACKED_MISSION_KINDS,
  missionNeeds,
  tokenMissionAmount,
} from "@/entities/legendary-event"
import type {
  LegendaryEventMissionRef,
  LegendaryEventRun,
  LegendaryEventUnit,
  MissionAmount,
} from "@/entities/legendary-event"

import type { LineupSwap } from "./lineup-swaps"
import type { TokenMissionsInput } from "./token-missions"
import { revalueTokens } from "./token-plan"
import type { PlannedToken, TokenPlanLane } from "./token-plan"
import type { RunTokenSection } from "./token-runs"
import { required } from "@/shared/lib"

/** What one token adds to one open mission of its run. */
export interface TokenMissionStep {
  ref: LegendaryEventMissionRef
  /** The mission's count after this token (capped at `needed`). */
  total: number
  /** What this token adds to it. */
  gained: number
  needed: number
  /** This token finishes the mission. */
  completes: boolean
  estimate: boolean
  /** A damage mission's waves after this token (capped at `needed`); `total` is its damage. */
  waves?: WavesStep
}

/** A damage mission's waves part (`MissionNeeds.waves`). */
interface WavesCount {
  total: number
  needed: number
}

/** A token's step on a damage mission's waves part. */
interface WavesStep extends WavesCount {
  /** What the token adds to it. */
  gained: number
}

/** One open mission of a run, as the Missions order reaches it. */
interface RunMissionStatus {
  ref: LegendaryEventMissionRef
  needed: number
  /** The count the run's planned tokens reach (capped at `needed`). */
  reached: number
  /** A damage mission's waves the run's tokens reach; `reached` is its damage. */
  waves?: WavesCount
  /** The plan index of the token that finishes it, or null when the run never does. */
  doneAt: number | null
  estimate: boolean
}

export interface RunMissionSummary {
  run: LegendaryEventRun
  /** Tracked open missions, in mission order. */
  missions: RunMissionStatus[]
  /** Open missions every token progresses (`anyBattle`, `winWithoutSummon`). */
  untracked: LegendaryEventMissionRef[]
  /** Missions the player ticked Done for this run; the order never counts them. */
  completed: LegendaryEventMissionRef[]
}

export interface MissionOrder {
  /** The plan's tokens, reordered inside each run; running points and slots follow the new order. */
  tokens: PlannedToken[]
  /** Per token (new plan index), the open missions it moves. */
  steps: TokenMissionStep[][]
  /** One per run section, in section order. */
  runs: RunMissionSummary[]
}

/** Another lineup a token could be played with (spec: Missions order swaps), aimed at one mission. */
export interface LineupVariant {
  /** The mission the swaps add progress to. */
  target: LegendaryEventMissionRef
  /** The lineup's non-reserve members. */
  members: readonly LegendaryEventUnit[]
  swaps: readonly LineupSwap[]
}

export interface MissionOrderInput {
  tokens: readonly PlannedToken[]
  sections: readonly Pick<RunTokenSection, "run" | "start" | "count">[]
  /** A run's open missions (`openMissions` for that run). */
  missionsOf: (run: LegendaryEventRun) => readonly LegendaryEventMissionRef[]
  /** A run's missions ticked Done (`completedMissions` for that run). */
  completedOf?: (run: LegendaryEventRun) => readonly LegendaryEventMissionRef[]
  membersOf: TokenMissionsInput["membersOf"]
  enemiesOf: TokenMissionsInput["enemiesOf"]
  /** Swapped lineups a token may be played with instead of its team's (each keeps the token a
   *  safe clear and the team's objectives); none when absent. */
  variantsOf?:
    | ((
        token: PlannedToken,
        open: readonly LegendaryEventMissionRef[]
      ) => readonly LineupVariant[])
    | undefined
  /** The plan's lanes: with them, tokens moved ahead of another team's token on the same battle are
   *  re-valued (the first token on a battle earns its defeat-all and scores). */
  lanes?: readonly TokenPlanLane[]
}

interface Tracked {
  ref: LegendaryEventMissionRef
  needed: number
  /** A damage mission's waves, needed as well (`MissionNeeds.waves`). */
  waves?: number
  /** Every token progresses it (`UNTRACKED_MISSION_KINDS`): it finishes with the next token played. */
  untracked: boolean
  /** Its position among the run's tracked (measurable) missions, for their amounts. */
  slot: number
}

/** Per track, where its sequence stands: the current mission's position and what it still needs
 *  (and a damage mission's waves still to defeat). */
type Cursors = { at: number; left: number; wavesLeft: number }[]

interface Step {
  entry: Tracked
  /** The current mission's count after the token. */
  total: number
  /** What the token adds to it. */
  gained: number
  completes: boolean
  estimate: boolean
  waves?: WavesStep
  /** What it moved, as a share of the mission (a finished one adds one more). */
  value: number
}

/**
 * One token played against the run's mission sequences (spec: missions are done in order): in each
 * track only the current mission counts it; when that mission finishes, the next one in order
 * becomes current from the next token on (no carry-over).
 */
function playToken(
  sequences: readonly (readonly Tracked[])[],
  cursors: Cursors,
  amounts: readonly (MissionAmount | null)[]
): Step[] {
  const steps: Step[] = []
  for (const [t, sequence] of sequences.entries()) {
    const cursor = required(cursors[t], `cursor of track ${t}`)
    const entry = sequence[cursor.at]
    if (!entry) continue
    const step = playEntry(
      entry,
      cursor,
      entry.untracked ? null : (amounts[entry.slot] ?? null)
    )
    if (!step) continue
    steps.push(step)
    if (step.completes) {
      cursor.at += 1
      const next = sequence[cursor.at]
      cursor.left = next?.needed ?? 0
      cursor.wavesLeft = next?.waves ?? 0
    }
  }
  return steps
}

/** One token's play on a track's current mission, moving `cursor`; null when it moves nothing. */
function playEntry(
  entry: Tracked,
  cursor: Cursors[number],
  amount: MissionAmount | null
): Step | null {
  const moved = entry.untracked
    ? cursor.left
    : Math.max(0, Math.min(amount?.amount ?? 0, cursor.left))
  const waves =
    entry.waves === undefined
      ? 0
      : Math.max(0, Math.min(amount?.waves ?? 0, cursor.wavesLeft))
  if (moved <= 0 && waves <= 0) return null
  const before = missionShare(entry, cursor)
  cursor.left -= moved
  cursor.wavesLeft -= waves
  const completes = cursor.left === 0 && cursor.wavesLeft === 0
  return {
    entry,
    total: entry.needed - cursor.left,
    gained: moved,
    completes,
    estimate: entry.untracked || (amount?.estimate ?? false),
    // A damage mission moves as far as its part furthest behind; when that is the waves (the same
    // for every battle), more damage breaks the tie.
    value:
      missionShare(entry, cursor) -
      before +
      (completes ? 1 : 0) +
      (entry.waves === undefined
        ? 0
        : (DAMAGE_TIE_WEIGHT * moved) / entry.needed),
    ...(entry.waves === undefined
      ? {}
      : {
          waves: {
            total: entry.waves - cursor.wavesLeft,
            needed: entry.waves,
            gained: waves,
          },
        }),
  }
}

/** How much a damage mission's damage counts on its own, next to its part furthest behind: enough
 *  to order plays that tie on that part, too little to outweigh any real difference. */
const DAMAGE_TIE_WEIGHT = 0.001

/** How much of the current mission is done (0 to 1): a damage mission counts its part furthest
 *  behind. */
function missionShare(entry: Tracked, cursor: Cursors[number]): number {
  const share = 1 - cursor.left / entry.needed
  return entry.waves === undefined
    ? share
    : Math.min(share, 1 - cursor.wavesLeft / entry.waves)
}

const startCursors = (sequences: readonly (readonly Tracked[])[]): Cursors =>
  sequences.map((sequence) => ({
    at: 0,
    left: sequence[0]?.needed ?? 0,
    wavesLeft: sequence[0]?.waves ?? 0,
  }))

/**
 * The Missions order of the token plan (spec: Missions order): the same tokens, reordered inside
 * each run so its open missions finish in as few tokens as possible. Missions are done in order, so
 * a token moves only each track's current mission. A run's points are the sum of its battles'
 * cells, so the order inside a run costs no points. Any team's token on a battle may go first once
 * the battle is open (the battle before it won, in sync or by an earlier token); with `lanes` the
 * tokens are re-valued in the new order. A token may be played with a swapped lineup
 * (`variantsOf`) when that moves the current mission further. Tokens no run covers keep their place.
 */
export function missionOrder(input: MissionOrderInput): MissionOrder {
  let tokens = [...input.tokens]
  const steps: TokenMissionStep[][] = tokens.map(() => [])
  const runs: RunMissionSummary[] = []
  // Battles open in sync: a token flagged playable now sits on one.
  const openInSync = new Set(
    input.tokens
      .filter((token) => token.playableNow)
      .map((token) => battleKey(token.laneId, token.battleIndex))
  )

  for (const section of input.sections) {
    const open = input.missionsOf(section.run)
    const measured = open.filter(
      (entry) => !UNTRACKED_MISSION_KINDS.has(entry.mission.kind)
    )
    const sequences = sequencesOf(open, measured)
    const amountsOf = sectionAmounts(input, open, measured)

    const original = input.tokens.slice(
      section.start,
      section.start + section.count
    )
    const ordered = orderSection(
      original,
      sequences,
      amountsOf,
      openBattles(input.tokens, section.start, openInSync)
    )
    runs.push(
      playSection({
        section,
        original,
        ordered,
        sequences,
        measured,
        amountsOf,
        tokens,
        steps,
        untracked: open.filter((entry) =>
          UNTRACKED_MISSION_KINDS.has(entry.mission.kind)
        ),
        completed: [...(input.completedOf?.(section.run) ?? [])],
      })
    )
  }

  // A token moved ahead of another team's token on its battle now earns the battle's defeat-all
  // and scores (and the other one doesn't): re-value every token in the new order.
  if (input.lanes) tokens = revalueTokens(input.lanes, tokens)

  // Running points follow the new order from the plan's starting points.
  const first = input.tokens[0]
  let running = first ? first.runningPoints - first.points : 0
  for (const [index, token] of tokens.entries()) {
    running += token.points
    tokens[index] = { ...token, runningPoints: running }
  }
  return { tokens, steps, runs }
}

/** Plays a run's ordered tokens into the plan (`tokens`, `steps` at their plan indexes), keeping the
 *  run's supply slots in order, and sums up its missions. */
function playSection({
  section,
  original,
  ordered,
  sequences,
  measured,
  amountsOf,
  tokens,
  steps,
  untracked,
  completed,
}: {
  section: Pick<RunTokenSection, "run" | "start">
  original: readonly PlannedToken[]
  ordered: readonly Placed[]
  sequences: readonly (readonly Tracked[])[]
  measured: readonly LegendaryEventMissionRef[]
  amountsOf: SectionAmounts
  tokens: PlannedToken[]
  steps: TokenMissionStep[][]
  untracked: LegendaryEventMissionRef[]
  completed: LegendaryEventMissionRef[]
}): RunMissionSummary {
  const slots = original.map((token) => token.slot)

  const reach: MissionReach[] = measured.map(() => ({
    reached: 0,
    waves: 0,
    doneAt: null,
    estimate: false,
  }))
  const cursors = startCursors(sequences)
  for (const [offset, { token, variant }] of ordered.entries()) {
    const index = section.start + offset
    const slot = slots[offset]
    tokens[index] = {
      ...token,
      ...(variant ? { lineupSwaps: [...variant.swaps] } : {}),
      ...(slot === undefined ? {} : { slot }),
    }
    for (const step of playToken(
      sequences,
      cursors,
      amountsOf.of(token, variant)
    ))
      required(steps[index], `steps of token ${index}`).push(
        recordStep(reach, step, index)
      )
  }
  return {
    run: section.run,
    missions: measured.map((ref, m) =>
      missionStatus(ref, required(reach[m], `reach of mission ${m}`))
    ),
    untracked,
    completed,
  }
}

/** How far a run's tokens take one tracked mission (`waves`: a damage mission's waves). */
interface MissionReach {
  reached: number
  waves: number
  /** Null until a token completes the mission. */
  doneAt: number | null
  estimate: boolean
}

/** A played step as the plan shows it, noted in its mission's reach. */
function recordStep(
  reach: MissionReach[],
  step: Step,
  index: number
): TokenMissionStep {
  const { entry } = step
  const mission = entry.untracked ? undefined : reach[entry.slot]
  if (mission) {
    mission.reached = step.total
    if (step.waves) mission.waves = step.waves.total
    mission.estimate = mission.estimate || step.estimate
    if (step.completes) mission.doneAt = index
  }
  return {
    ref: entry.ref,
    total: step.total,
    gained: step.gained,
    needed: entry.needed,
    completes: step.completes,
    estimate: entry.untracked || mission?.estimate === true,
    ...(step.waves ? { waves: step.waves } : {}),
  }
}

/** A run's open mission as its tokens reach it (`waves`: a damage mission's waves reached). */
function missionStatus(
  ref: LegendaryEventMissionRef,
  reach: MissionReach
): RunMissionStatus {
  const needs = missionNeeds(ref.mission)
  return {
    ref,
    needed: needs.needed,
    reached: reach.reached,
    ...(needs.waves === undefined
      ? {}
      : { waves: { total: reach.waves, needed: needs.waves } }),
    doneAt: reach.doneAt,
    estimate: reach.estimate,
  }
}

const battleKey = (laneId: string, battleIndex: number) =>
  `${laneId}:${battleIndex}`

/** Whether a battle is open when a run's tokens (from `start`) begin: the first battle, a battle
 *  open in sync, or one whose previous battle a token before the run wins. */
function openBattles(
  tokens: readonly PlannedToken[],
  start: number,
  openInSync: ReadonlySet<string>
): (laneId: PlannedToken["laneId"], battleIndex: number) => boolean {
  const won = new Set(
    tokens
      .slice(0, start)
      .map((token) => battleKey(token.laneId, token.battleIndex))
  )
  return (laneId, battleIndex) =>
    battleIndex === 0 ||
    openInSync.has(battleKey(laneId, battleIndex)) ||
    won.has(battleKey(laneId, battleIndex - 1))
}

/** A section's token amounts per measured mission, for the team's lineup or a swapped one, with
 *  each token's swapped lineups. */
interface SectionAmounts {
  of: (
    token: PlannedToken,
    variant: LineupVariant | null
  ) => readonly (MissionAmount | null)[]
  variants: (token: PlannedToken) => readonly LineupVariant[]
}

function sectionAmounts(
  input: MissionOrderInput,
  open: readonly LegendaryEventMissionRef[],
  measured: readonly LegendaryEventMissionRef[]
): SectionAmounts {
  const cache = new Map<PlannedToken, (MissionAmount | null)[]>()
  const variantCache = new Map<LineupVariant, (MissionAmount | null)[]>()
  const variantsByToken = new Map<PlannedToken, readonly LineupVariant[]>()
  const amounts = (
    members: readonly LegendaryEventUnit[],
    token: PlannedToken
  ) => {
    const enemies = input.enemiesOf(token.laneId, token.battleIndex)
    return measured.map((entry) =>
      tokenMissionAmount(entry.mission, members, enemies)
    )
  }
  return {
    of: (token, variant) => {
      if (variant) {
        let found = variantCache.get(variant)
        if (!found) {
          found = amounts(variant.members, token)
          variantCache.set(variant, found)
        }
        return found
      }
      let found = cache.get(token)
      if (!found) {
        found = amounts(input.membersOf(token.teamId), token)
        cache.set(token, found)
      }
      return found
    },
    variants: (token) => {
      let found = variantsByToken.get(token)
      if (!found) {
        found =
          measured.length > 0 && input.variantsOf
            ? input.variantsOf(token, open)
            : []
        variantsByToken.set(token, found)
      }
      return found
    },
  }
}

/** The run's open missions as one ordered sequence per track. */
function sequencesOf(
  open: readonly LegendaryEventMissionRef[],
  measured: readonly LegendaryEventMissionRef[]
): Tracked[][] {
  const byTrack = new Map<string, Tracked[]>()
  for (const ref of open) {
    const untracked = UNTRACKED_MISSION_KINDS.has(ref.mission.kind)
    const sequence = byTrack.get(ref.track) ?? []
    const needs = untracked
      ? { needed: Math.max(1, ref.mission.count) }
      : missionNeeds(ref.mission)
    sequence.push({
      ref,
      ...needs,
      untracked,
      slot: untracked ? -1 : measured.indexOf(ref),
    })
    byTrack.set(ref.track, sequence)
  }
  return [...byTrack.values()]
}

/** A token placed in the Missions order, with the swapped lineup it is played with (null: its
 *  team's). */
interface Placed {
  token: PlannedToken
  variant: LineupVariant | null
}

const copyCursors = (from: Cursors): Cursors =>
  from.map((cursor) => ({ ...cursor }))

/**
 * Greedy order of a section's tokens: each step weighs every token with the battles it needs
 * opened first (the best token on each earlier closed battle of its lane), and plays the first of
 * the chain that moves the current missions most per token (a finished mission counts double), so a
 * mission battle a few battles deep is still reached and the current mission finishes in the fewest
 * tokens. Each token plays with whichever lineup (its team's, or a swapped one aimed at a current
 * mission) moves the missions most. Ties keep plan order, so a run without mission value stays in
 * points order.
 */
function orderSection(
  tokens: readonly PlannedToken[],
  sequences: readonly (readonly Tracked[])[],
  amounts: SectionAmounts,
  openAtStart: (laneId: PlannedToken["laneId"], battleIndex: number) => boolean
): Placed[] {
  if (sequences.every((sequence) => sequence.every((entry) => entry.untracked)))
    return tokens.map((token) => ({ token, variant: null }))
  const order = new Map(tokens.map((token, index) => [token, index]))
  const remaining = new Set(tokens)
  const wonHere = new Set<string>()
  const isOpen = (laneId: PlannedToken["laneId"], battleIndex: number) =>
    openAtStart(laneId, battleIndex) ||
    wonHere.has(battleKey(laneId, battleIndex - 1))
  let cursors = startCursors(sequences)
  const result: Placed[] = []

  /** The token's best play from `state`: the lineup whose missions move most, the team's on a tie. */
  const bestPlay = (token: PlannedToken, state: Cursors) => {
    let best = playWith(token, null, state)
    const current = new Set(
      sequences.flatMap((sequence, t) => {
        const entry = sequence[state[t]?.at ?? -1]
        return entry ? [entry.ref] : []
      })
    )
    for (const variant of amounts.variants(token)) {
      if (!current.has(variant.target)) continue
      const play = playWith(token, variant, state)
      if (play.value > best.value + 1e-9) best = play
    }
    return best
  }
  const playWith = (
    token: PlannedToken,
    variant: LineupVariant | null,
    from: Cursors
  ) => {
    const state = copyCursors(from)
    const value = playToken(
      sequences,
      state,
      amounts.of(token, variant)
    ).reduce((sum, step) => sum + step.value, 0)
    return { variant, value, state }
  }
  // Each battle's tokens, in plan order.
  const byBattle = new Map<string, PlannedToken[]>()
  for (const token of tokens) {
    const key = battleKey(token.laneId, token.battleIndex)
    byBattle.set(key, [...(byBattle.get(key) ?? []), token])
  }
  // What each token moves now, read once per step (chains share their opening tokens).
  let valueNow = new Map<PlannedToken, number>()

  while (remaining.size > 0) {
    valueNow = new Map()
    let best: { head: PlannedToken; rate: number; order: number } | null = null
    for (const candidate of remaining) {
      const chain = chainTo(candidate)
      if (!chain) continue
      let state = cursors
      let sum = 0
      for (const token of chain) {
        const play = bestPlay(token, state)
        sum += play.value
        state = play.state
      }
      const rate = sum / chain.length
      const head = required(chain[0], "chain head")
      const headOrder = order.get(head) ?? 0
      if (
        !best ||
        rate > best.rate + 1e-9 ||
        (Math.abs(rate - best.rate) <= 1e-9 && headOrder < best.order)
      ) {
        best = { head, rate, order: headOrder }
      }
    }
    // The earliest remaining token (in plan order) is always open, so a chain exists.
    const { head } = required(best, "a token to play")
    const play = bestPlay(head, cursors)
    cursors = play.state
    remaining.delete(head)
    wonHere.add(battleKey(head.laneId, head.battleIndex))
    result.push({ token: head, variant: play.variant })
  }
  return result

  /** The candidate with the tokens that open its battle first, earliest first; null when a closed
   *  battle before it has no token left. */
  function chainTo(candidate: PlannedToken): PlannedToken[] | null {
    const chain = [candidate]
    let battleIndex = candidate.battleIndex
    while (!isOpen(candidate.laneId, battleIndex)) {
      const previous = battleIndex - 1
      let pick: { token: PlannedToken; value: number } | null = null
      for (const token of byBattle.get(battleKey(candidate.laneId, previous)) ??
        []) {
        if (!remaining.has(token)) continue
        let value = valueNow.get(token)
        if (value === undefined) {
          value = bestPlay(token, cursors).value
          valueNow.set(token, value)
        }
        if (!pick || value > pick.value + 1e-9) pick = { token, value }
      }
      if (!pick) return null
      chain.unshift(pick.token)
      battleIndex = previous
    }
    return chain
  }
}
