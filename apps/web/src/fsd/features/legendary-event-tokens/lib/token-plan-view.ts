import {
  LEGENDARY_EVENT_LANE_IDS,
  applicableAnnotations,
  buildLanePointsModel,
  completedMissions,
  currentLegendaryEventRun,
  isCompleteTeam,
  openMissions,
  buildSyncedLaneProgress,
  teamClearedThrough,
  teamDepthForRun,
  teamEffectiveDepth,
  unitNextAscensionStep,
} from "@/entities/legendary-event"
import type {
  ClearEstimate,
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventMissionRef,
  LegendaryEventLifecycle,
  LegendaryEventPlan,
  LegendaryEventProgress,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  LegendaryEventRunResolution,
  LegendaryEventTeam,
  LegendaryEventUnit,
} from "@/entities/legendary-event"

import { fewestTokensForFullClear } from "./minimum-tokens"
import type { FullClearFigure } from "./minimum-tokens"
import { forecastRuns } from "./run-forecast"
import { bonusAttempts, MAX_BONUS_ATTEMPTS } from "./bonus-attempts"
import type { BonusAttempt } from "./bonus-attempts"
import { milestoneGap } from "./milestone-push"
import type { MilestoneGap } from "./milestone-push"
import { nextToken, planTokens, playableNext } from "./token-plan"
import type {
  NextTokenChoice,
  PlannedToken,
  TokenPlan,
  RunSlots,
  TokenPlanLane,
} from "./token-plan"
import { runTokenSupply } from "./token-supply"
import type { RunSupply } from "./token-supply"
import { safestNextToken } from "./safest-next"
import { safeFirstOrder } from "./safe-first-order"
import type { SafetyTier } from "./safe-first-order"
import type { TokenRisk } from "./safest-next"
import { nextTokenMissions, tokenMissionProgress } from "./token-missions"
import type {
  MissionProgress,
  NextTokenMissions,
  TokenMissionsInput,
} from "./token-missions"
import { gainsFromProgress, gainsFromSteps } from "./mission-gains"
import type { MissionGain } from "./mission-gains"
import { splitPlanByRun } from "./token-runs"
import { tokenShortfall } from "./token-shortfall"
import type { TokenShortfall } from "./token-shortfall"
import type { PlanByRun, RunTokenSection } from "./token-runs"
import { lineupMembers, lineupVariants } from "./lineup-variants"
import { missionOrder } from "./mission-order"
import type { MissionOrder } from "./mission-order"
import type { TokenMarker, Forecast, ForecastInput } from "./run-forecast"
import { required } from "@/shared/lib"

/** A lane's team estimator, as the page builds it from the Stage 5 clear estimates. */
type LaneTeamEstimator = {
  team: (
    memberUnitIds: readonly string[]
  ) =>
    | (Pick<ClearEstimate, "depth"> &
        Partial<Pick<ClearEstimate, "sureDepth" | "stretchDepth">>)
    | null
  /** A team's rough chance (0–1) to clear one battle (0-based), for bonus attempts past its
   *  estimate; absent or null without one. */
  chance?: (
    memberUnitIds: readonly string[],
    battleIndex: number
  ) => number | null
  /** One unit's estimate, to try the strongest units first in the Missions order's swaps. */
  unit?: (unitId: string) => Pick<ClearEstimate, "power"> | null
  /** The synced roster the estimates read (owned units); without it nothing is swapped. */
  inputs?: { roster: ReadonlyMap<string, unknown> }
}

/** The clear estimates the depth fallback reads (design D8): `hidden` degrades to manual depths. */
type TokenPlanEstimates =
  | { kind: "hidden" }
  | { kind: "pending" }
  | { kind: "ready"; byLane: Record<LegendaryEventLaneId, LaneTeamEstimator> }

/** A team's clear depth as the Next token's team popover shows it. */
export interface TeamClearDepth {
  depth: number | null
  /** True when no manual depth is set, so `depth` is the clear estimate. */
  estimated: boolean
  /** The lane's battle count. */
  total: number
  /** The estimate's sure depth when `estimated` (battles 1..sure clear for sure); null with a
   *  manual depth or an estimate without bands. */
  sureDepth: number | null
}

/** How sure the estimate is that a team clears a battle: `sure` within its sure depth, `likely`
 *  past it (within the headline depth); null for a manual depth or an estimate without bands. */
export type TokenClearBand = "sure" | "likely"

/** The band of the estimate a token's battle (0-based `battleIndex`) falls in. */
export function tokenClearBand(
  depth: TeamClearDepth | undefined,
  battleIndex: number
): TokenClearBand | null {
  if (!depth?.estimated || depth.sureDepth === null) return null
  return battleIndex < depth.sureDepth ? "sure" : "likely"
}

/** What matching tokens with missions reads; without it the card shows no mission lines. */
export interface TokenPlanMissionsSource {
  event: Pick<LegendaryEvent, "regularMissions" | "premiumMissions">
  unitsById: ReadonlyMap<string, LegendaryEventUnit>
  enemiesOf: TokenMissionsInput["enemiesOf"]
}

export interface TokenPlanViewInput {
  /** `rewards` is missing on a record cached before rewards were served. */
  event: Pick<
    LegendaryEvent,
    "alpha" | "beta" | "gamma" | "tokens" | "ohSoCloseOffer"
  > &
    Partial<Pick<LegendaryEvent, "rewards">>
  lifecycle: LegendaryEventLifecycle
  nowMs: number
  /** The event's synced entry, `undefined` without one, or the read's pending / failed status. */
  progress: LegendaryEventProgress | undefined | "loading" | "error"
  progressObservedAtMs: number | null
  /** The account's Watch daily ads setting; false plans no ad tokens (default true). */
  watchAds?: boolean
  plan: {
    enabled: boolean
    status: "pending" | "error" | "success"
    data: LegendaryEventPlan | undefined
  }
  /** The event's resolved runs: the token supply's run states and the run depths are read for
   *  (`currentLegendaryEventRun`). */
  resolution: LegendaryEventRunResolution
  /** The event unit's synced roster record (undefined when not owned): the forecast's steps start
   *  from its next step, as the reward projection's do. */
  eventUnit: Pick<LegendaryEventRosterUnit, "progressionIndex"> | undefined
  estimates: TokenPlanEstimates
  /** The name a team is shown by (its display name); the stored name when absent. */
  teamName?: (team: LegendaryEventTeam) => string
  missions?: TokenPlanMissionsSource
  /** Plan each token with its run's stored depth (the 1-click plan's draft, whose teams carry a
   *  depth per run), instead of the current run's depth for every token. */
  perRunDepths?: boolean
  /** With `perRunDepths`, per team id the battles each run's estimate clears for sure (null: the
   *  depth is the player's own, safe throughout), for the Safe first order; without it that order
   *  isn't built. */
  sureDepthsByRun?: ReadonlyMap<
    string,
    Partial<Record<LegendaryEventRun, number | null>>
  >
  /** Per team id, the battle (0-based) a Stop here ended it before this run, while its depth is
   *  still the one that Stop here set: Close the gap never offers that battle to it again. */
  stoppedTeams?: ReadonlyMap<string, number>
  /** Per team id, the battle (0-based) a bonus attempt of the team failed this run (the card's
   *  Didn't clear): neither bonus attempts nor Close the gap offer it that battle or a later one. */
  bonusMisses?: ReadonlyMap<string, number>
}

/** Why there is no next token (spec: Next token card), checked in this order. */
export type NextTokenEmpty =
  | { kind: "allCleared" }
  | { kind: "noTeams"; laneId: LegendaryEventLaneId }
  | {
      kind: "noDepth"
      laneId: LegendaryEventLaneId
      teamId: string
      teamName: string
    }
  | { kind: "nothingLeft"; laneId: LegendaryEventLaneId; points: number }

export interface LaneFullClear {
  laneId: LegendaryEventLaneId
  figure: FullClearFigure
}

export interface TokenPlanReady {
  kind: "ready"
  plan: TokenPlan
  next: NextTokenChoice | null
  /** The current missions the Next token progresses; null without a next token
   *  or a missions source. */
  missions: NextTokenMissions | null
  empty: NextTokenEmpty | null
  /** Non-reserve members by team id, for the card's portraits. */
  membersByTeam: ReadonlyMap<string, readonly string[]>
  /** Each played team's clear depth for the team popover: the battles it reaches this run (the
   *  manual depth, else the estimate; null with neither), whether that is the estimate, and the
   *  lane's battle count. */
  depthByTeam: ReadonlyMap<string, TeamClearDepth>
  /** One per lane with a team that has a depth, in lane order. */
  fullClear: LaneFullClear[]
  /** Null when the event's reward ladder is missing (a record cached before rewards were served). */
  forecast: Forecast | null
  /** The plan's tokens by run, as the forecast spends them; null without a token supply. */
  byRun: PlanByRun | null
  /** The run an upcoming event starts next (`run` null when the run is unknown); null when the
   *  event is active. */
  upcoming: { run: LegendaryEventRun | null } | null
  /** The plan in Safe first order (spec: Safe-first order): each run's safe clears first, riskier
   *  battles last, for the same run points; null with an empty plan, or in the 1-click plan without
   *  `sureDepthsByRun`. */
  safeFirstOrder: SafeFirstOrder | null
  /** The Missions order of the plan (spec: Missions order) with its forecast markers; null without
   *  a missions source or a token supply. */
  missionOrder:
    | (MissionOrder & {
        markers: TokenMarker[]
        /** The current missions the order's first playable token progresses (what it adds now). */
        nextProgress: MissionProgress[]
      })
    | null
  /** The current run's shortfall to its next reward step and the left-out battles that could
   *  close it; null when it reaches the step, without a forecast, or in the 1-click plan. */
  milestoneGap: MilestoneGap | null
  /** The tokens the run the tokens are spent in next is short of its next reward step; null when
   *  it reaches it, the plan runs out first, without a forecast, or in the 1-click plan. */
  tokenShortfall: TokenShortfall | null
  /** Tokens left over across runs while the plan is shorter than the supply, with the first lane
   *  that still has points left; null when every token has a battle to play. */
  leftover: { tokens: number; laneId: LegendaryEventLaneId | null } | null
  /** The plan index the run the tokens are spent in next ends at (its tokens are `0..runEnd − 1`):
   *  Up next lists none past it. Null without a token supply. */
  runEnd: number | null
  /** Bonus attempts (spec: bonus attempts when the plan runs out): when the teams have nothing left
   *  to clear but the run in progress still has tokens, the best battles past their estimates (at
   *  most `MAX_BONUS_ATTEMPTS`) and the run's spare tokens; null otherwise. */
  bonus: { attempts: BonusAttempt[]; spareTokens: number } | null
}

/** The Overview's token sections by data state (design D8). Signed out there is no plan to read, so
 *  nothing renders (as with the Teams section). */
export type TokenPlanView =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "unavailable" }
  | { kind: "planError" }
  | TokenPlanReady

/**
 * The token plan, next token, fewest tokens, supply and forecast from the page's reads (design D2,
 * D4, D6, D8). Depths are the current run's stored depth, else the Stage 5 estimate.
 */
export function buildTokenPlanView(input: TokenPlanViewInput): TokenPlanView {
  const { event, lifecycle, progress, plan, resolution, estimates } = input
  const run = currentLegendaryEventRun(resolution)
  // A finished event (every run over, `isLegendaryEventFinished`) reads as archived: no token plan
  // or forecast.
  if (lifecycle.state === "archived" || !plan.enabled) {
    return { kind: "hidden" }
  }
  if (progress === "error") return { kind: "unavailable" }
  if (plan.status === "error") return { kind: "planError" }
  if (progress === "loading" || !plan.data || estimates.kind === "pending") {
    return { kind: "loading" }
  }
  const entry = progress
  const planData = plan.data
  // An incomplete team (fewer than three members) is never played: a lane holding only such
  // teams reads as having no team.
  const teams = plan.data.teams
    .filter(isCompleteTeam)
    .toSorted((a, b) => a.sortOrder - b.sortOrder)

  const estimateByTeam = new Map<
    string,
    ReturnType<LaneTeamEstimator["team"]>
  >()
  const lanes = LEGENDARY_EVENT_LANE_IDS.map((laneId): TokenPlanLane => {
    const synced = entry ? entry[laneId] : undefined
    const estimator =
      estimates.kind === "ready" ? estimates.byLane[laneId] : undefined
    for (const team of teams)
      if (team.laneId === laneId)
        estimateByTeam.set(team.id, estimator?.team(team.memberUnitIds) ?? null)
    return {
      laneId,
      model: buildLanePointsModel(event[laneId]),
      synced,
      teams: teams
        .filter((team) => team.laneId === laneId)
        .map((team) => ({
          id: team.id,
          name: input.teamName?.(team) ?? team.name,
          objectiveIndexes: team.objectiveIndexes,
          depth: teamEffectiveDepth(
            teamDepthForRun(team, run)?.expectedBattleClears ?? null,
            estimateByTeam.get(team.id) ?? null
          ),
          ...(input.perRunDepths
            ? {
                depthByRun: Object.fromEntries(
                  team.runDepths.map((entry) => [
                    entry.run,
                    entry.expectedBattleClears,
                  ])
                ),
              }
            : {}),
        })),
      annotations: applicableAnnotations(planData.annotations, laneId, synced),
    }
  })

  const teamById = new Map(teams.map((team) => [team.id, team]))
  const depthByTeam = new Map(
    lanes.flatMap((lane) =>
      lane.teams.map((team): [string, TeamClearDepth] => {
        const stored = teamById.get(team.id)
        const manual = stored
          ? (teamDepthForRun(stored, run)?.expectedBattleClears ?? null)
          : null
        const estimatedSure = estimateByTeam.get(team.id)?.sureDepth ?? null
        return [
          team.id,
          {
            depth: team.depth,
            estimated: manual === null,
            total: lane.model.battles.length,
            sureDepth:
              manual === null && estimatedSure !== null
                ? Math.min(
                    // Never below the battles the team already cleared (LE audit 4, R8).
                    Math.max(estimatedSure, clearedThrough(lane, team)),
                    team.depth ?? estimatedSure
                  )
                : null,
          },
        ]
      })
    )
  )
  const supply = runTokenSupply({
    bank: event.tokens,
    lifecycle,
    resolution,
    progress: entry,
    progressObservedAtMs: input.progressObservedAtMs,
    nowMs: input.nowMs,
    runs: plan.data.runs,
    showPaidOptions: plan.data.showPaidOptions,
    watchAds: input.watchAds,
  })
  const planInput = {
    lanes,
    startingPoints: entry?.currentPoints ?? 0,
    runSlots: input.perRunDepths && supply ? supplySlots(supply) : undefined,
  }
  const mostPoints = planTokens(planInput)
  const forecastInput =
    supply && event.rewards
      ? {
          rewards: event.rewards,
          ohSoCloseOffer: event.ohSoCloseOffer,
          progress: entry,
          supply,
          fromStep: unitNextAscensionStep(input.eventUnit),
          runs: plan.data.runs,
          showPaidOptions: plan.data.showPaidOptions,
        }
      : null
  const mostPointsForecast = forecastInput
    ? forecastRuns({ ...forecastInput, tokens: mostPoints.tokens })
    : null
  // The safest path to the run's milestone replaces the most-points plan (not in the 1-click plan,
  // whose runs are projected).
  const safest =
    forecastInput && mostPointsForecast && !input.perRunDepths
      ? safestNextToken({
          planInput,
          plan: mostPoints,
          forecast: mostPointsForecast,
          forecastInput,
          riskOf: (token) =>
            tokenRisk(depthByTeam.get(token.teamId), token.battleIndex),
        })
      : null
  const tokenPlan = safest?.plan ?? mostPoints
  const forecast = safest?.forecast ?? mostPointsForecast
  // A team's rough chance to clear a battle past its estimate (bonus attempts).
  const chanceOf = (teamId: string, battleIndex: number) => {
    const team = teamById.get(teamId)
    if (!team || estimates.kind !== "ready") return null
    return (
      estimates.byLane[team.laneId].chance?.(team.memberUnitIds, battleIndex) ??
      null
    )
  }
  const bonusMissedFrom = (teamId: string) =>
    input.bonusMisses?.get(teamId) ?? null
  const gap =
    forecastInput && !input.perRunDepths
      ? milestoneGap({
          plan: planInput,
          forecast: forecastInput,
          estimateDepthOf: (teamId) =>
            estimateByTeam.get(teamId)?.depth ?? null,
          stoppedAt: (teamId) => input.stoppedTeams?.get(teamId) ?? null,
          chanceOf,
          missedFrom: bonusMissedFrom,
        })
      : null

  const shortfall =
    forecastInput && forecast && !input.perRunDepths
      ? tokenShortfall({ ...forecastInput, tokens: tokenPlan.tokens }, forecast)
      : null

  const firstLaneWithPoints =
    tokenPlan.lanes.find((lane) => lane.pointsLeftAfterPlan > 0)?.laneId ?? null
  const tokensLeftOver = forecast
    ? forecast.runs.reduce((sum, entry) => sum + entry.tokensLeftOver, 0)
    : 0

  const pointsNext = nextToken(tokenPlan)
  const next: NextTokenChoice | null =
    safest && pointsNext?.index === 0
      ? { ...pointsNext, reason: "safestToMilestone", goal: safest.goal }
      : pointsNext
  const membersByTeam = new Map(
    teams.map((team) => [team.id, team.memberUnitIds])
  )
  const source = input.missions
  const membersOf = (teamId: string) =>
    source
      ? (membersByTeam.get(teamId) ?? []).flatMap((id) => {
          const unit = source.unitsById.get(id)
          return unit ? [unit] : []
        })
      : []
  const missionsOf = (run: LegendaryEventRun | null) =>
    source
      ? openMissions({
          event: source.event,
          runs: planData.runs,
          currentRun: run,
          showPaidOptions: planData.showPaidOptions,
        })
      : []
  // Before run 1 (or between runs) the next run's missions are the ones to plan for.
  const missionRun = resolution.currentRun ?? resolution.nextRun
  const missions =
    next && source
      ? nextTokenMissions({
          next,
          open: missionsOf(missionRun),
          membersOf,
          enemiesOf: source.enemiesOf,
        })
      : null
  const byRun = supply
    ? splitPlanByRun(
        tokenPlan.tokens.length,
        supply,
        input.perRunDepths
          ? tokenPlan.tokens.map((token) => token.slot)
          : undefined
      )
    : null
  // Safe first (spec: Safe-first order): the 1-click plan reads each token's risk from its own
  // run's estimate, and skips the order without one (the upgrade search).
  const { sureDepthsByRun } = input
  const safeFirst = safeFirstView({
    enabled: !input.perRunDepths || sureDepthsByRun !== undefined,
    plan: tokenPlan,
    next,
    sections: byRun?.sections ?? [{ start: 0, count: tokenPlan.tokens.length }],
    tierOf: sureDepthsByRun
      ? runSafetyTier(lanes, sureDepthsByRun, byRun?.sections ?? [])
      : (token) => safetyTier(depthByTeam.get(token.teamId), token),
    startingPoints: planInput.startingPoints,
    forecastInput,
    missionsOf: (choice) =>
      source
        ? nextTokenMissions({
            next: choice,
            open: missionsOf(missionRun),
            membersOf,
            enemiesOf: source.enemiesOf,
          })
        : null,
  })
  const variantsOf = missionVariants(
    source,
    estimates,
    event,
    teamById,
    estimateByTeam
  )
  const ordered =
    source && byRun && tokenPlan.tokens.length > 0
      ? missionOrder({
          tokens: tokenPlan.tokens,
          sections: byRun.sections,
          lanes,
          variantsOf,
          missionsOf,
          completedOf: (run) =>
            completedMissions({
              event: source.event,
              runs: planData.runs,
              currentRun: run,
              showPaidOptions: planData.showPaidOptions,
            }),
          membersOf,
          enemiesOf: source.enemiesOf,
        })
      : null
  const orderedMarkers =
    ordered && supply && event.rewards
      ? forecastRuns({
          rewards: event.rewards,
          ohSoCloseOffer: event.ohSoCloseOffer,
          progress: entry,
          supply,
          fromStep: unitNextAscensionStep(input.eventUnit),
          tokens: ordered.tokens,
          runs: plan.data.runs,
          showPaidOptions: plan.data.showPaidOptions,
        }).markers
      : []

  const empty =
    tokenPlan.tokens.length > 0 ? null : emptyReason(tokenPlan, lanes)

  return {
    kind: "ready",
    plan: tokenPlan,
    next,
    missions,
    empty,
    membersByTeam,
    depthByTeam,
    fullClear: lanes.flatMap((lane) => {
      const figure = fewestTokensForFullClear(
        lane.teams,
        lane.model.objectives.length
      )
      return figure ? [{ laneId: lane.laneId, figure }] : []
    }),
    forecast,
    byRun,
    safeFirstOrder: safeFirst,
    missionOrder: ordered
      ? {
          ...ordered,
          markers: orderedMarkers,
          nextProgress: source
            ? nextOrderedProgress(
                ordered.tokens,
                missionsOf(missionRun),
                (token) => lineupMembers(membersByTeam, source, token),
                source.enemiesOf
              )
            : [],
        }
      : null,
    upcoming:
      lifecycle.state !== "upcoming" ? null : { run: resolution.nextRun },
    milestoneGap: gap,
    tokenShortfall: shortfall,
    runEnd: byRun
      ? (byRun.sections[0]?.start ?? 0) + (byRun.sections[0]?.count ?? 0)
      : null,
    leftover:
      tokensLeftOver > 0
        ? { tokens: tokensLeftOver, laneId: firstLaneWithPoints }
        : null,
    bonus:
      empty?.kind === "nothingLeft" &&
      lifecycle.state !== "upcoming" &&
      !input.perRunDepths
        ? bonusView({
            lanes,
            chanceOf,
            missedFrom: (teamId) =>
              earliest(
                bonusMissedFrom(teamId),
                input.stoppedTeams?.get(teamId) ?? null
              ),
            spareTokens: forecast
              ? (forecast.runs.find((entry) => entry.state === "now")
                  ?.tokensLeftOver ?? 0)
              : (supply?.find((entry) => entry.state === "now")?.total ?? 0),
          })
        : null,
  }
}

const earliest = (a: number | null, b: number | null) =>
  a === null ? b : b === null ? a : Math.min(a, b)

/** The card's bonus attempts: none without spare tokens this run or a battle to try. */
function bonusView({
  spareTokens,
  ...input
}: Parameters<typeof bonusAttempts>[0] & {
  spareTokens: number
}): TokenPlanReady["bonus"] {
  if (spareTokens <= 0) return null
  const attempts = bonusAttempts(input).slice(0, MAX_BONUS_ATTEMPTS)
  return attempts.length > 0 ? { attempts, spareTokens } : null
}

interface SafeFirstOrder {
  tokens: PlannedToken[]
  /** The forecast's markers for `tokens`. */
  markers: TokenMarker[]
  /** The Next token in this order, with why it is next. */
  next: NextTokenChoice | null
  /** The current missions that token progresses. */
  missions: NextTokenMissions | null
}

/** The plan with each run's tokens in safe-first order (`safeFirstOrder`); without a token supply
 *  the whole plan is one run. Null for an empty plan or when not `enabled`. */
function safeFirstView({
  enabled,
  plan,
  next,
  sections,
  tierOf,
  startingPoints,
  forecastInput,
  missionsOf,
}: {
  enabled: boolean
  plan: TokenPlan
  /** The points order's Next token. */
  next: NextTokenChoice | null
  sections: readonly Pick<RunTokenSection, "start" | "count">[]
  /** A token's tier, by the token and its plan index. */
  tierOf: (token: PlannedToken, index: number) => SafetyTier
  startingPoints: number
  forecastInput: Omit<ForecastInput, "tokens"> | null
  missionsOf: (choice: NextTokenChoice) => NextTokenMissions | null
}): SafeFirstOrder | null {
  if (!enabled || plan.tokens.length === 0) return null
  const tokens = [
    ...safeFirstOrder(plan.tokens, sections, tierOf, startingPoints),
  ]
  const shown = nextToken({ tokens })
  // Why it is next: safe-first when the points order shows another token, else the same reason.
  const choice: NextTokenChoice | null =
    shown && next && !sameToken(shown.token, next.token)
      ? { ...shown, reason: "safeFirst" }
      : shown && next
        ? { ...next, token: shown.token, index: shown.index }
        : shown
  return {
    tokens,
    markers: forecastInput
      ? forecastRuns({ ...forecastInput, tokens }).markers
      : [],
    next: choice,
    missions: choice ? missionsOf(choice) : null,
  }
}

/** A token's safe-first tier (`safeFirstOrder`): flagged Maybe clear last, a battle past the team's
 *  safe depth (Likely clear) before it, everything else (safe clears, manual depths) first. */
export function safetyTier(
  depth: TeamClearDepth | undefined,
  token: Pick<PlannedToken, "battleIndex" | "maybe">
): SafetyTier {
  if (token.maybe) return 2
  return tokenClearBand(depth, token.battleIndex) === "likely" ? 1 : 0
}

/** The 1-click plan's tiers: each token against its team's sure depth on the run it is spent in,
 *  whose roster has the upgrades ready by then. */
function runSafetyTier(
  lanes: readonly TokenPlanLane[],
  sureDepthsByRun: NonNullable<TokenPlanViewInput["sureDepthsByRun"]>,
  sections: readonly RunTokenSection[]
): (token: PlannedToken, index: number) => SafetyTier {
  const clearedByTeam = new Map(
    lanes.flatMap((lane) =>
      lane.teams.map((team) => [team.id, clearedThrough(lane, team)] as const)
    )
  )
  return (token, index) => {
    if (token.maybe) return 2
    const run = sections.find(
      ({ start, count }) => index >= start && index < start + count
    )?.run
    const sure =
      run === undefined ? null : sureDepthsByRun.get(token.teamId)?.[run]
    if (sure == null) return 0
    const safeThrough = Math.max(sure, clearedByTeam.get(token.teamId) ?? 0)
    return token.battleIndex < safeThrough ? 0 : 1
  }
}

/** The battles of the lane the team's objectives already cleared in sync, from battle 1. */
const clearedThrough = (
  lane: TokenPlanLane,
  team: Pick<TokenPlanLane["teams"][number], "objectiveIndexes">
) =>
  teamClearedThrough(
    lane.model,
    lane.synced ? buildSyncedLaneProgress(lane.model, lane.synced) : undefined,
    team.objectiveIndexes
  )

const sameToken = (
  a: Pick<PlannedToken, "laneId" | "battleIndex" | "teamId">,
  b: Pick<PlannedToken, "laneId" | "battleIndex" | "teamId">
) =>
  a.laneId === b.laneId &&
  a.battleIndex === b.battleIndex &&
  a.teamId === b.teamId

/** A token's risk from its team's clear depth (`safestNextToken`): past the sure depth is a likely
 *  clear; headroom counts the battles cleared past this one. Null without a depth. */
export function tokenRisk(
  depth: TeamClearDepth | undefined,
  battleIndex: number
): TokenRisk | null {
  if (!depth || depth.depth === null) return null
  const band = tokenClearBand(depth, battleIndex)
  const reach =
    band === "sure" && depth.sureDepth !== null ? depth.sureDepth : depth.depth
  return { band: band === "likely" ? 1 : 0, headroom: reach - battleIndex - 1 }
}

/** The supply slots of each run that is not Done, in order. */
function supplySlots(supply: readonly RunSupply[]): RunSlots[] {
  const slots: RunSlots[] = []
  let start = 0
  for (const entry of supply) {
    if (entry.state === "done") continue
    slots.push({ run: entry.run, start, end: start + entry.total })
    start += entry.total
  }
  return slots
}

function emptyReason(
  plan: TokenPlan,
  lanes: readonly TokenPlanLane[]
): NextTokenEmpty {
  if (plan.lanes.every((lane) => lane.completeInSync)) {
    return { kind: "allCleared" }
  }
  const withPoints = plan.lanes.filter((lane) => lane.pointsLeftAfterPlan > 0)
  if (lanes.every((lane) => lane.teams.length === 0)) {
    return {
      kind: "noTeams",
      laneId: withPoints[0]?.laneId ?? LEGENDARY_EVENT_LANE_IDS[0],
    }
  }
  if (
    lanes.every((lane) => lane.teams.every((team) => (team.depth ?? 0) === 0))
  ) {
    for (const lane of lanes) {
      const team = lane.teams[0]
      if (team) {
        return {
          kind: "noDepth",
          laneId: lane.laneId,
          teamId: team.id,
          teamName: team.name,
        }
      }
    }
  }
  const most = withPoints.reduce<(typeof withPoints)[number] | undefined>(
    (best, lane) =>
      !best || lane.pointsLeftAfterPlan > best.pointsLeftAfterPlan
        ? lane
        : best,
    undefined
  )
  return {
    kind: "nothingLeft",
    laneId: most?.laneId ?? LEGENDARY_EVENT_LANE_IDS[0],
    points: most?.pointsLeftAfterPlan ?? 0,
  }
}

/** The Next token card's state for analytics (design D9); null while nothing settled renders. */
export type NextTokenCardState =
  "token" | "noTeams" | "noDepth" | "nothingLeft" | "allCleared" | "unavailable"

export function nextTokenCardState(
  view: TokenPlanView
): NextTokenCardState | null {
  if (view.kind === "unavailable") return "unavailable"
  if (view.kind !== "ready") return null
  return view.next ? "token" : (view.empty?.kind ?? null)
}

/** How many planned tokens the Next token card lists after the next one. */
const UP_NEXT_COUNT = 5

/** The planned tokens after the next one, in plan order with their plan indexes (the next token is
 *  not always the plan's first; the ones it skipped are not up next). */
export function upNextTokens<T>(
  plan: { tokens: readonly T[] },
  next: { index: number } | null,
  count = UP_NEXT_COUNT,
  /** The plan index the current run ends at (`TokenPlanReady.runEnd`): only the tokens the run
   *  still has are up next. */
  runEnd: number | null = null
): { token: T; index: number }[] {
  return (
    plan.tokens
      .map((token, index) => ({ token, index }))
      // After the next one: tokens before it were skipped (flagged or not playable yet).
      .filter((entry) => next === null || entry.index > next.index)
      .filter((entry) => runEnd === null || entry.index < runEnd)
      .slice(0, count)
  )
}

/** The Next token card in Missions order (spec: Next token card Points / Missions switch): the
 *  first token of the Missions order that could be played next (else its first), with the
 *  missions it moves; null without a Missions order or a token. */
export function missionsNextToken(view: Pick<TokenPlanReady, "missionOrder">): {
  token: PlannedToken
  index: number
  gains: MissionGain[]
} | null {
  const order = view.missionOrder
  if (!order || order.tokens.length === 0) return null
  const index = firstPlayableIndex(order.tokens)
  // The order's steps replay every token before this one; once earlier ones are skipped, only the
  // current missions say what this play adds.
  const gains =
    index === 0
      ? gainsFromSteps(order.steps[0] ?? [])
      : gainsFromProgress(order.nextProgress)
  return {
    token: required(order.tokens[index], "next token"),
    index,
    gains,
  }
}

/** The swapped lineups the Missions order may play (spec: Missions order swaps); none without
 *  ready estimates or a missions source. */
function missionVariants(
  source: TokenPlanMissionsSource | undefined,
  estimates: TokenPlanEstimates,
  event: TokenPlanViewInput["event"],
  teamById: ReadonlyMap<string, LegendaryEventTeam>,
  estimateByTeam: ReadonlyMap<string, ReturnType<LaneTeamEstimator["team"]>>
) {
  if (!source || estimates.kind !== "ready") return undefined
  return lineupVariants({
    source,
    event,
    estimates: estimates.byLane,
    teamById,
    sureDepthOf: (teamId) => estimateByTeam.get(teamId)?.sureDepth ?? null,
  })
}

/** What the Missions order's first playable token adds to the current missions, with the lineup it
 *  is played with. */
function nextOrderedProgress(
  tokens: readonly PlannedToken[],
  open: readonly LegendaryEventMissionRef[],
  membersOfToken: (token: PlannedToken) => readonly LegendaryEventUnit[],
  enemiesOf: TokenPlanMissionsSource["enemiesOf"]
): MissionProgress[] {
  const token = required(
    tokens[firstPlayableIndex(tokens)],
    "next playable token"
  )
  const members = membersOfToken(token)
  return tokenMissionProgress(
    { open, membersOf: () => members, enemiesOf },
    token
  )
}

/** The first token that could be played next, else the first. */
function firstPlayableIndex(tokens: readonly PlannedToken[]): number {
  const found = tokens.findIndex((_, index) => playableNext(tokens, index))
  return found === -1 ? 0 : found
}
