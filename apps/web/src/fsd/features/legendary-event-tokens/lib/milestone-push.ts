import type {
  AscensionStep,
  LegendaryEventLaneId,
  LegendaryEventRun,
} from "@/entities/legendary-event"

import { forecastRuns } from "./run-forecast"
import type { ForecastInput, RunForecast } from "./run-forecast"
import { planTokens } from "./token-plan"
import type { PlannedToken, TokenPlanInput, TokenPlanLane } from "./token-plan"
import { splitPlanByRun } from "./token-runs"
import { required } from "@/shared/lib"

// "Close the gap": when the current run's forecast falls short of the next reward step, which of the
// battles the plan leaves out could close it. Every push is one token, ranked by the points it adds
// to the run net of the token it pushes out (the forecast spends a fixed supply).

/** Why a battle is out of the plan: a Maybe clear stopped its team right before it (a retry may
 *  clear it), a team's depth was lowered below its estimate, a Stop here cell blocks a battle
 *  another team of the lane reaches, or the battle is the first past a team's clear estimate (a
 *  bonus attempt, spec: bonus attempts). */
type MilestonePushKind =
  "maybeClear" | "belowEstimate" | "stopHere" | "pastEstimate"

/** A planned token, as a push names the one it adds or drops. */
export interface PushToken {
  laneId: LegendaryEventLaneId
  /** 0-based battle index. */
  battleIndex: number
  teamId: string
  teamName: string
  points: number
}

export interface MilestonePush {
  kind: MilestonePushKind
  /** The battle the push plays, with the team the replanned run gives it. */
  token: PushToken
  /** Points it adds to the run, net of what it pushes out. */
  gain: number
  /** On its own it reaches the next step this run. */
  closesGap: boolean
  /** The run's token it pushes out (the run has no spare token); null when a spare token covers it. */
  displaced: PushToken | null
  /** What a failed attempt's retry costs: a spare token (`displaces` null), or the run's weakest
   *  remaining token. */
  retry: { displaces: PushToken | null }
  /** `pastEstimate`: the rough chance (0–1) the team clears the battle; null without one. */
  chance?: number | null
}

export interface MilestoneGap {
  run: LegendaryEventRun
  step: AscensionStep
  shardsMissing: number
  /** Points the run still needs to reach `step` (the next milestone whose payout covers it). */
  pointsNeeded: number
  /** Best first, at most `MAX_PUSHES`. */
  pushes: MilestonePush[]
  /** When no push closes the gap alone: the fewest top pushes (indexes into `pushes`) that do
   *  together, with their summed gain; null when even all of them fall short. */
  combined: { indexes: number[]; gain: number } | null
}

const MAX_PUSHES = 5

/** A gap wider than this many chests is not "almost there": a push or two can't close it. */
const MAX_GAP_CHESTS = 2

/** A battle the plan leaves out, and how to put it back. */
interface PushCandidate {
  kind: MilestonePushKind
  laneId: LegendaryEventLaneId
  /** The Stop here cell to lift (`stopHere`). */
  cell?: { battleIndex: number; objectiveId: number }
  /** The team given one more battle (`maybeClear`, `belowEstimate`). */
  teamId?: string
}

export interface MilestoneGapInput {
  plan: TokenPlanInput
  forecast: Omit<ForecastInput, "tokens">
  /** Each team's clear estimate depth (no manual depth); absent without one. */
  estimateDepthOf: (teamId: string) => number | null
  /** The battle (0-based) a Stop here ended the team before, when its current depth is the one that
   *  Stop here set (the battles before it); null otherwise. A Stop here that another team's reach
   *  left unmarked leaves no mark to read, so the page remembers it. */
  stoppedAt?: (teamId: string) => number | null
  /** A team's rough chance to clear a battle (0-based) past its estimate; null without one. */
  chanceOf?: (teamId: string, battleIndex: number) => number | null
  /** The battle (0-based) a bonus attempt of the team failed this run; null when none did. */
  missedFrom?: (teamId: string) => number | null
}

const tokenKey = (
  token: Pick<PlannedToken, "laneId" | "battleIndex" | "teamId">
) => `${token.laneId}:${token.battleIndex}:${token.teamId}`

const pushToken = (token: PlannedToken): PushToken => ({
  laneId: token.laneId,
  battleIndex: token.battleIndex,
  teamId: token.teamId,
  teamName: token.teamName,
  points: token.points,
})

function nowRunTokens(
  tokens: readonly PlannedToken[],
  forecastInput: MilestoneGapInput["forecast"],
  run: LegendaryEventRun,
  perSlot: boolean
): PlannedToken[] {
  const section = splitPlanByRun(
    tokens.length,
    forecastInput.supply,
    perSlot ? tokens.map((token) => token.slot) : undefined
  ).sections.find((entry) => entry.run === run)
  return section
    ? tokens.slice(section.start, section.start + section.count)
    : []
}

function candidates(
  lanes: readonly TokenPlanLane[],
  {
    estimateDepthOf,
    stoppedAt,
    missedFrom,
  }: Pick<MilestoneGapInput, "estimateDepthOf" | "stoppedAt" | "missedFrom">
): PushCandidate[] {
  return lanes.flatMap((lane) => {
    const marksOn = (battleIndex: number) =>
      lane.annotations.filter(
        (annotation) => annotation.battleIndex === battleIndex
      )
    // One more battle for a team stopped right before it: a Maybe clear there, a depth lowered
    // below the estimate, or the first battle past the estimate (a bonus attempt). Never past a
    // Stop here ("no chance with this team"), marked or not, nor a bonus attempt it missed.
    const retries = lane.teams.flatMap((team): PushCandidate[] => {
      if (team.depth === null || team.depth >= lane.model.battles.length)
        return []
      if (stoppedAt?.(team.id) === team.depth) return []
      const marks = marksOn(team.depth)
      if (marks.some((mark) => mark.status === "stopHere")) return []
      if (marks.some((mark) => mark.status === "maybeClear")) {
        return [{ kind: "maybeClear", laneId: lane.laneId, teamId: team.id }]
      }
      const estimate = estimateDepthOf(team.id)
      if (estimate === null) return []
      if (team.depth < estimate)
        return [{ kind: "belowEstimate", laneId: lane.laneId, teamId: team.id }]
      const missed = missedFrom?.(team.id) ?? null
      return missed !== null && missed <= team.depth
        ? []
        : [{ kind: "pastEstimate", laneId: lane.laneId, teamId: team.id }]
    })
    // A Stop here cell blocks every team: lift it only when another team of the lane reaches the
    // battle, so a different team tries it.
    const otherTeam = lane.annotations.flatMap((annotation): PushCandidate[] =>
      annotation.status === "stopHere" &&
      lane.teams.some((team) => (team.depth ?? 0) > annotation.battleIndex)
        ? [
            {
              kind: "stopHere",
              laneId: lane.laneId,
              cell: {
                battleIndex: annotation.battleIndex,
                objectiveId: annotation.objectiveId,
              },
            },
          ]
        : []
    )
    return [...retries, ...otherTeam]
  })
}

/** The plan's lanes with the candidates' battles put back. */
function relax(
  lanes: readonly TokenPlanLane[],
  applied: readonly PushCandidate[]
): TokenPlanLane[] {
  return lanes.map((lane) => {
    const mine = applied.filter((candidate) => candidate.laneId === lane.laneId)
    if (mine.length === 0) return lane
    const lifted = mine.flatMap((candidate) =>
      candidate.cell ? [candidate.cell] : []
    )
    const raised = new Set(
      mine.flatMap((candidate) => (candidate.teamId ? [candidate.teamId] : []))
    )
    return {
      ...lane,
      annotations: lane.annotations.filter((annotation) =>
        lifted.every(
          (cell) =>
            cell.battleIndex !== annotation.battleIndex ||
            cell.objectiveId !== annotation.objectiveId
        )
      ),
      teams: lane.teams.map((team) =>
        raised.has(team.id) && team.depth !== null
          ? { ...team, depth: team.depth + 1 }
          : team
      ),
    }
  })
}

/** The fewest points past `run.endingPoints` that reach `run.next`: the first points milestone
 *  whose payouts open enough chests. Null when no milestone does. */
function pointsToNextStep(
  input: MilestoneGapInput,
  base: readonly PlannedToken[],
  run: RunForecast,
  lastIndex: number
): number | null {
  if (run.next.step === "fullyAscended" || lastIndex < 0) return null
  const threshold = run.next.threshold
  const milestones = input.forecast.rewards.pointsMilestones
    .map((entry) => entry.cumulativePoints)
    .filter((points) => points > run.endingPoints)
    .toSorted((a, b) => a - b)
  for (const target of milestones) {
    const extra = target - run.endingPoints
    const tokens = base.map((token, index) =>
      index === lastIndex ? { ...token, points: token.points + extra } : token
    )
    const after = forecastRuns({ ...input.forecast, tokens }).runs.find(
      (entry) => entry.run === run.run
    )
    if (after && after.endingShards >= threshold) return extra
  }
  return null
}

/**
 * The current run's milestone gap and the pushes that close it (spec: close the gap), or null when
 * the run has no "now" forecast, reaches its next step, is more than `MAX_GAP_CHESTS` chests short,
 * or no points milestone gets there.
 */
export function milestoneGap(input: MilestoneGapInput): MilestoneGap | null {
  const perSlot = input.plan.runSlots !== undefined
  const evaluate = (lanes: readonly TokenPlanLane[]) => {
    const tokens = planTokens({ ...input.plan, lanes }).tokens
    const forecast = forecastRuns({ ...input.forecast, tokens })
    return { tokens, forecast }
  }
  const base = evaluate(input.plan.lanes)
  const run = base.forecast.runs.find((entry) => entry.state === "now")
  if (
    !run ||
    run.next.step === "fullyAscended" ||
    run.shardsMissing <= 0 ||
    run.shardsMissing > MAX_GAP_CHESTS * input.forecast.rewards.shardsPerChest
  ) {
    return null
  }
  const runOf = (forecast: typeof base.forecast) =>
    required(
      forecast.runs.find((entry) => entry.run === run.run),
      `run ${run.run}'s forecast`
    )
  const baseRunTokens = nowRunTokens(
    base.tokens,
    input.forecast,
    run.run,
    perSlot
  )
  const lastRunToken = baseRunTokens.at(-1)
  const lastIndex = lastRunToken ? base.tokens.indexOf(lastRunToken) : -1
  const pointsNeeded = pointsToNextStep(input, base.tokens, run, lastIndex)
  if (pointsNeeded === null) return null
  const threshold = run.next.threshold

  const pushes = candidates(input.plan.lanes, input).flatMap(
    (candidate): (MilestonePush & { candidate: PushCandidate })[] => {
      const relaxed = evaluate(relax(input.plan.lanes, [candidate]))
      const after = runOf(relaxed.forecast)
      const gain = after.endingPoints - run.endingPoints
      if (gain <= 0) return []
      const runTokens = nowRunTokens(
        relaxed.tokens,
        input.forecast,
        run.run,
        perSlot
      )
      const baseKeys = new Set(baseRunTokens.map(tokenKey))
      const keys = new Set(runTokens.map(tokenKey))
      const added = runTokens.filter((token) => !baseKeys.has(tokenKey(token)))
      const played =
        added.find((token) =>
          candidate.cell
            ? token.battleIndex === candidate.cell.battleIndex &&
              token.laneId === candidate.laneId
            : token.teamId === candidate.teamId
        ) ?? added[0]
      if (!played) return []
      const dropped = baseRunTokens
        .filter((token) => !keys.has(tokenKey(token)))
        .toSorted((a, b) => a.points - b.points)
      const weakest = runTokens
        .filter((token) => token !== played)
        .toSorted((a, b) => a.points - b.points)[0]
      return [
        {
          candidate,
          kind: candidate.kind,
          token: pushToken(played),
          gain,
          closesGap: after.endingShards >= threshold,
          displaced: dropped[0] ? pushToken(dropped[0]) : null,
          retry: {
            displaces:
              after.tokensLeftOver > 0 || !weakest ? null : pushToken(weakest),
          },
          ...(candidate.kind === "pastEstimate"
            ? {
                chance:
                  input.chanceOf?.(played.teamId, played.battleIndex) ?? null,
              }
            : {}),
        },
      ]
    }
  )
  // One push per battle and team: two Stop here cells of one battle play the same token. Battles
  // the plan left out by a mark or a lowered depth come first, by gain; bonus attempts past the
  // estimate follow, by gain × chance (an even chance without one).
  const rank = (push: (typeof pushes)[number]) =>
    push.kind === "pastEstimate" ? push.gain * (push.chance ?? 0.5) : push.gain
  const unique = new Map<string, (typeof pushes)[number]>()
  for (const push of pushes.toSorted((a, b) => {
    const later =
      Number(a.kind === "pastEstimate") - Number(b.kind === "pastEstimate")
    return later === 0 ? rank(b) - rank(a) : later
  })) {
    const key = tokenKey(push.token)
    if (!unique.has(key)) unique.set(key, push)
  }
  const ranked = [...unique.values()].slice(0, MAX_PUSHES)

  let combined: MilestoneGap["combined"] = null
  if (ranked.length > 1 && ranked.every((push) => !push.closesGap)) {
    for (let count = 2; count <= ranked.length; count++) {
      const applied = ranked.slice(0, count)
      const after = runOf(
        evaluate(
          relax(
            input.plan.lanes,
            applied.map((push) => push.candidate)
          )
        ).forecast
      )
      if (after.endingShards >= threshold) {
        combined = {
          indexes: applied.map((_, index) => index),
          gain: after.endingPoints - run.endingPoints,
        }
        break
      }
    }
  }

  return {
    run: run.run,
    step: run.next.step,
    shardsMissing: run.shardsMissing,
    pointsNeeded,
    pushes: ranked.map((push): MilestonePush => ({
      kind: push.kind,
      token: push.token,
      gain: push.gain,
      closesGap: push.closesGap,
      displaced: push.displaced,
      retry: push.retry,
      ...(push.chance === undefined ? {} : { chance: push.chance }),
    })),
    combined,
  }
}
