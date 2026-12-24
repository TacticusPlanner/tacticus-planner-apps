import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { runInputValues, useTeamDisplayName } from "@/entities/legendary-event"
import type {
  AscensionStep,
  LegendaryEventLaneId,
  LegendaryEventRun,
  LegendaryEventRunInputValues,
  UpgradeStep,
} from "@/entities/legendary-event"
import { stepGoal, stepInGoals } from "@/features/legendary-event-goals"

import {
  draftTokenView,
  highestTargetPoints,
  stepBeyond,
  stepTargets,
} from "./plan-ceiling"
import type { StepTarget } from "./plan-ceiling"
import { lostBattleCost } from "./plan-closers"
import {
  chainRequest,
  goalChains,
  newSuggestionKeys,
  partRequests,
  recommendationKey,
  tickMode,
  recommendationsFor,
  targetOptions,
  toggleRecommendation,
} from "./plan-draft"
import {
  NO_TEAM_ADJUSTMENTS,
  createPlanEvaluator,
  storedTeamsCeiling,
  withoutSavedAdditions,
} from "./plan-evaluator"
import type {
  PlanEvaluation,
  PlanEvaluator,
  TeamAdjustments,
} from "./plan-evaluator"
import { PLAN_LANE_IDS, defaultPlanRun, planRuns } from "./plan-inputs"
import type { PlanEconomy, PlanInputs } from "./plan-inputs"
import { readCreatedPlan } from "./created-plan-storage"
import type { CreatedPlanRecord } from "./created-plan-storage"
import { readPlanDraft, savePlanDraft } from "./plan-draft-storage"
import type { RemovedTeam } from "./plan-draft-storage"
import { seedOf, upgradeSeeds } from "./plan-seeds"
import type { SeedUpgrade, UpgradeSeed } from "./plan-seeds"
import type { DraftTeam } from "./plan-teams"
import { placedFarming } from "./placed-farming"
import type { GoalPlacement } from "./plan-placement"
import {
  allReady,
  chosenAsDone,
  chosenFrom,
  farmedTogether,
  runStartsOf,
  previewUpgrade,
  recommendUpgrades,
} from "./plan-upgrades"
import type {
  FarmTogether,
  RecommendUpgradesInput,
  RecommendUpgradesStop,
  UpgradeFarming,
  UpgradePreview,
  UpgradeRecommendation,
} from "./plan-upgrades"
import { browserSliceClock, runSliced } from "./run-sliced"
import type { SlicedRun } from "./run-sliced"
import { createSearchProgressTracker } from "./search-progress"
import type { SearchProgressStore } from "./search-progress"
import type { PlanSource } from "./use-plan-source"
import { useDebouncedValue } from "./use-debounced-value"
import { usePlacedGoals } from "./use-placed-goals"
import { useUpgradeFarmingDays } from "@/features/upgrade-farming"
import type { ChainShardSources } from "@/features/upgrade-farming"
import { compareCodeUnits } from "@/shared/lib"

type ReadySource = Extract<PlanSource, { status: "ready" }>

/** What the team editor sets on a draft team. */
export type TeamValues = Pick<
  DraftTeam,
  | "name"
  | "memberUnitIds"
  | "reserveUnitId"
  | "objectiveIndexes"
  | "depthOverride"
>

export type RecommendationsState =
  | { status: "estimating" }
  | { status: "unavailable" }
  | {
      status: "running"
      recommendations: UpgradeRecommendation[]
      /** The ceiling with every recommendation so far. */
      upgradedCeiling: number
    }
  | {
      status: "done"
      recommendations: UpgradeRecommendation[]
      /** The final ceiling with every recommendation. */
      upgradedCeiling: number
      /** Why the list ends where it does. */
      stop: RecommendUpgradesStop
    }

const NO_ALLIANCES: readonly string[] = []

/** How long run-input edits wait before they reach the verdicts and the search (spec: run-input
 *  edits settle before they are planned). */
export const ECONOMY_SETTLE_MS = 400

/** What one upgrade search looks for: every step's verdict (explores until the highest step is
 *  within reach or the time runs out), or Plan anyway for one target (stops once it is reached). */
type SearchMode =
  | { anyway: false; enoughPoints: number }
  | { anyway: true; targetPoints: number }

/** Upgrade recommendations explored on the settled economy, in time slices so the page stays
 *  responsive (spec: the search runs in slices). Only rounds re-render; `lowerPriority` moves the
 *  rest of the search to idle time. A null mode runs nothing. */
function useRecommendations(
  source: ReadySource,
  evaluator: PlanEvaluator,
  syncedCeiling: number | null,
  horizon: LegendaryEventRun,
  mode: SearchMode | null,
  seeds: readonly UpgradeSeed[],
  skipped: ReadonlySet<string>
): {
  state: RecommendationsState
  /** Alliances with ascensions Onslaught would farm, but no saved Onslaught sector. */
  missingOnslaughtAlliances: readonly string[]
  /** How many units' upgrades the search left out because of "Raidable only". */
  leftOutUnits: number
  /** The shard sources a unit's farming estimate counted, for the goals Create makes. */
  shardSources: ((unitId: string) => ChainShardSources | undefined) | undefined
  /** Times upgrades farmed together; null until the farming inputs load. */
  farmTogether: FarmTogether | null
  /** What an upgrade of the player's own would add; undefined until the farming inputs load. */
  preview:
    | ((
        added: readonly UpgradeRecommendation[],
        upgrade: UpgradeSeed
      ) => UpgradePreview | null)
    | undefined
  lowerPriority: () => void
  progress: SearchProgressStore
} {
  const farming = useUpgradeFarmingDays()
  const { inputs, goalTargets, masterTotal, hordeMultiplier } = source
  const estimate = farming.status === "ready" ? farming.estimate : null
  const rosterById = useMemo(
    () => new Map(inputs.roster.map((unit) => [unit.unitId as string, unit])),
    [inputs.roster]
  )
  const farmTogether = useMemo(
    (): FarmTogether | null =>
      estimate &&
      ((parts) => estimate.together(partRequests(parts, rosterById))),
    [estimate, rosterById]
  )
  const job = useMemo(() => {
    if (!estimate || !farmTogether || syncedCeiling === null || !mode) {
      return null
    }
    const input: RecommendUpgradesInput = {
      inputs,
      evaluator,
      targetPoints: mode.anyway ? mode.targetPoints : Number.POSITIVE_INFINITY,
      enoughPoints: mode.anyway ? undefined : mode.enoughPoints,
      farmingDays: (unitId, steps) =>
        estimate(chainRequest(unitId, rosterById.get(unitId), steps))?.days ??
        null,
      farmTogether,
      alreadyPlanned: (unitId: string, step: UpgradeStep) =>
        stepInGoals(step, goalTargets.get(unitId)),
      masterTotal,
      hordeMultiplier,
      horizon,
      anyway: mode.anyway,
      seeds,
      skipped,
    }
    return {
      syncedCeiling,
      missingOnslaught: estimate.missingOnslaughtAlliances,
      leftOut: estimate.leftOutUnitIds,
      start: () => recommendUpgrades(input),
      preview: (
        added: readonly UpgradeRecommendation[],
        upgrade: UpgradeSeed
      ) => previewUpgrade(input, added, upgrade),
    }
  }, [
    mode,
    estimate,
    farmTogether,
    rosterById,
    inputs,
    evaluator,
    horizon,
    syncedCeiling,
    goalTargets,
    masterTotal,
    hordeMultiplier,
    seeds,
    skipped,
  ])
  const [progress, setProgress] = useState<{
    job: object
    state: RecommendationsState
    missingOnslaughtAlliances: readonly string[]
    leftOutUnits: number
  } | null>(null)
  const run = useRef<SlicedRun | null>(null)
  const [tracker] = useState(() => createSearchProgressTracker())
  useEffect(() => {
    if (!job) return undefined
    const clock = browserSliceClock()
    tracker.start(clock.now())
    const sliced = runSliced(job.start(), {
      clock,
      onYield: (step) => {
        tracker.report(step, clock.now())
        if (step.kind !== "round") return
        setProgress({
          job,
          missingOnslaughtAlliances: [...job.missingOnslaught].toSorted(
            compareCodeUnits
          ),
          leftOutUnits: job.leftOut.size,
          state: {
            status: "running",
            recommendations: step.recommendations,
            upgradedCeiling:
              step.recommendations.at(-1)?.ceilingAfter ?? job.syncedCeiling,
          },
        })
      },
      onDone: (result) => {
        tracker.stop()
        setProgress({
          job,
          missingOnslaughtAlliances: [...job.missingOnslaught].toSorted(
            compareCodeUnits
          ),
          leftOutUnits: job.leftOut.size,
          state: {
            status: "done",
            recommendations: result.recommendations,
            upgradedCeiling: result.final.ceiling ?? job.syncedCeiling,
            stop: result.stop,
          },
        })
      },
    })
    run.current = sliced
    return () => {
      sliced.cancel()
      tracker.stop()
      if (run.current === sliced) run.current = null
    }
  }, [job, tracker])
  const lowerPriority = useCallback(() => run.current?.lowerPriority(), [])

  const farmingStatus = farming.status
  // Memoised so the draft's derived values only recompute when the exploration advances.
  const state = useMemo((): RecommendationsState => {
    if (!job) {
      return {
        status: farmingStatus === "loading" ? "estimating" : "unavailable",
      }
    }
    if (progress?.job === job) return progress.state
    return {
      status: "running",
      recommendations: [],
      upgradedCeiling: job.syncedCeiling,
    }
  }, [job, progress, farmingStatus])
  const missingOnslaughtAlliances =
    progress?.job === job ? progress.missingOnslaughtAlliances : NO_ALLIANCES
  const leftOutUnits = progress?.job === job ? progress.leftOutUnits : 0
  return {
    state,
    missingOnslaughtAlliances,
    leftOutUnits,
    shardSources: estimate?.shardSources,
    farmTogether,
    preview: job?.preview,
    lowerPriority,
    progress: tracker,
  }
}

/** Whether the chosen target's recommendations are final (spec: a step's recommendations are final
 *  once they reach it): never while run inputs settle or the upgrades it starts with are still being
 *  timed; otherwise once it is reachable now, once a found recommendation reaches it, or once the
 *  search is over. */
export function isTargetSettled({
  settling,
  recommendations,
  target,
  syncedCeiling,
  awaitsSeeds,
}: {
  settling: boolean
  recommendations: RecommendationsState
  target:
    { kind: "points"; points: number } | { kind: "unreachable" } | undefined
  syncedCeiling: number | null
  /** The list has upgrades to start with (the player's own, the created plan's), which even a target
   *  within reach waits for: Create would leave them out. */
  awaitsSeeds: boolean
}): boolean {
  if (settling) return false
  if (
    recommendations.status === "done" ||
    recommendations.status === "unavailable"
  ) {
    return true
  }
  if (
    awaitsSeeds &&
    (!("recommendations" in recommendations) ||
      recommendations.recommendations.length === 0)
  ) {
    return false
  }
  if (target?.kind !== "points") return false
  if (syncedCeiling !== null && target.points <= syncedCeiling) return true
  return (
    "recommendations" in recommendations &&
    recommendations.recommendations.some(
      (recommendation) => recommendation.ceilingAfter >= target.points
    )
  )
}

/** Whether to offer Plan anyway (spec: Plan anyway past this event's runs): the exploring search
 *  is over and even every recommendation leaves the chosen points target out of reach. */
export function offersPlanAnyway(
  recommendations: RecommendationsState,
  target: StepTarget | undefined,
  syncedCeiling: number | null
): boolean {
  return (
    recommendations.status === "done" &&
    target?.kind === "points" &&
    target.points > (syncedCeiling ?? 0) &&
    recommendations.upgradedCeiling < target.points
  )
}

/** The points Plan anyway searches for, or null while it is off: the user turned it on, the chosen
 *  target needs upgrades, and the exploring search hasn't found it within reach (it may be
 *  re-exploring after a run-input edit). */
export function planAnywayTarget({
  on,
  recommendations,
  target,
  syncedCeiling,
}: {
  on: boolean
  recommendations: RecommendationsState
  target: StepTarget | undefined
  syncedCeiling: number | null
}): number | null {
  if (!on || target?.kind !== "points") return null
  if (target.points <= (syncedCeiling ?? 0)) return null
  if (
    recommendations.status === "done" &&
    recommendations.upgradedCeiling >= target.points
  ) {
    return null
  }
  return target.points
}

/** Each draft team's display name by draft key (spec: a team shows a readable name): its stored
 *  name, else its objectives, else "Team N" by its place in the lane. */
function useDraftTeamNames(
  inputs: PlanInputs,
  teams: readonly DraftTeam[]
): (key: string) => string {
  const displayName = useTeamDisplayName()
  return useMemo(() => {
    const names = new Map<string, string>()
    for (const laneId of PLAN_LANE_IDS) {
      const laneTeams = teams.filter((team) => team.laneId === laneId)
      const order = laneTeams.map((_, sortOrder) => ({ laneId, sortOrder }))
      laneTeams.forEach((team, sortOrder) =>
        names.set(
          team.key,
          displayName({ ...team, sortOrder }, inputs.event[laneId], order)
        )
      )
    }
    return (key: string) => names.get(key) ?? ""
  }, [displayName, inputs.event, teams])
}

/** `lostBattleCost` of one evaluation, recomputed only when it changes. */
const useLostBattleCost = (
  inputs: PlanInputs,
  economy: PlanEconomy,
  horizon: LegendaryEventRun,
  evaluation: PlanEvaluation
) =>
  useMemo(
    () => lostBattleCost({ inputs, economy, horizon, evaluation }),
    [inputs, economy, horizon, evaluation]
  )

function initialEconomy(source: ReadySource): PlanEconomy {
  return {
    runs: source.inputs.plan.runs,
    showPaidOptions: source.inputs.plan.showPaidOptions,
  }
}

/** The number in an added team's key ("added:3"), so a restored draft never reuses one. */
const addedNumber = (team: DraftTeam) => {
  const number = Number(team.key.slice(team.key.indexOf(":") + 1))
  return Number.isFinite(number) ? number : 0
}

/**
 * The wizard's draft (spec: five steps with a preview before anything is written): the target,
 * the ticked upgrades, the team adjustments and the edited run inputs, and everything derived from
 * them. Nothing here writes.
 */
export function usePlanDraft(
  source: ReadySource,
  initialTarget: AscensionStep | null,
  /** The account's live Show paid options; the draft follows it once it is known. */
  showPaidOptions?: boolean,
  /** Create has run: the goals it makes no longer move the dates. */
  frozen = false,
  /** The existing project the goals go into, whose raid order moves their dates; null for a new one. */
  destinationProjectId: string | null = null
) {
  const { inputs } = source
  // The draft a reload, an app switch or leaving the wizard would otherwise drop.
  const [stored] = useState(() => readPlanDraft(inputs.event.id))
  // A link that names another target starts from that target's own recommendations.
  const keptTarget =
    stored !== null &&
    (initialTarget === null || initialTarget === stored.target)
  // Right after Create, the wizard opens on the plan it just wrote, not on a new search from its
  // teams, which would find other upgrades and more teams. Update plan checks it on the new roster.
  const created = useMemo(
    () => readCreatedPlan(inputs.event.id, inputs.roster),
    [inputs.event.id, inputs.roster]
  )
  const [leftCreated, setLeftCreated] = useState(stored?.leftCreated ?? false)
  const [economy, setEconomy] = useState(() =>
    stored?.economy
      ? { ...initialEconomy(source), runs: stored.economy.runs }
      : initialEconomy(source)
  )
  if (
    showPaidOptions !== undefined &&
    showPaidOptions !== economy.showPaidOptions
  ) {
    setEconomy({ ...economy, showPaidOptions })
  }
  const runs = useMemo(() => planRuns(inputs.resolution), [inputs.resolution])
  // The run the target is reached by (spec: targets are per run): the next run to start until the
  // user picks another, since upgrades can no longer help a run in progress.
  const [chosenHorizon, setHorizon] = useState<LegendaryEventRun | null>(
    stored?.horizon ?? created?.horizon ?? null
  )
  const horizon =
    runs.find((run) => run === chosenHorizon) ??
    defaultPlanRun(inputs.resolution) ??
    (3 as const)
  const horizonRuns = useMemo(
    () => runs.filter((run) => run <= horizon),
    [runs, horizon]
  )
  const [target, setTarget] = useState<AscensionStep | null>(
    initialTarget ?? stored?.target ?? created?.target ?? null
  )
  // The upgrades the player added, by unit, and the units they asked to leave out.
  const [own, setOwn] = useState<readonly SeedUpgrade[]>(
    () =>
      stored?.ownUpgrades ??
      created?.upgrades.filter((upgrade) => upgrade.own) ??
      []
  )
  const [skippedUnits, setSkippedUnits] = useState<readonly string[]>(
    () => stored?.skippedUnits ?? []
  )
  const skipped = useMemo(() => new Set(skippedUnits), [skippedUnits])
  const seeds = useMemo(
    () => upgradeSeeds(inputs, own, created?.upgrades ?? [], skipped),
    [inputs, own, created, skipped]
  )
  // The user's ticks by recommendation key, so they survive a re-exploration that finds the same
  // recommendations; null until they tick something.
  const [userTicks, setTicked] = useState<ReadonlySet<string> | null>(() =>
    keptTarget && stored.ticks ? new Set(stored.ticks) : null
  )
  // The recommendations the user had seen at their last manual tick: later finds are "new".
  const [seenKeys, setSeenKeys] = useState<ReadonlySet<string>>(
    () => stored?.seen ?? new Set()
  )
  // The target the draft moved to once the search ended, while the user had not chosen one.
  const [defaultStep, setDefaultStep] = useState<AscensionStep | null>(null)
  // Removed teams by draft key, with the name they had, so each can be undone.
  const [removedTeams, setRemovedTeams] = useState<
    ReadonlyMap<string, RemovedTeam>
  >(() => stored?.removedTeams ?? new Map())
  const [adjustments, setAdjustments] = useState<TeamAdjustments>(() =>
    stored
      ? withoutSavedAdditions(stored.adjustments, inputs.plan.teams)
      : created && created.removedTeams.length > 0
        ? { ...NO_TEAM_ADJUSTMENTS, removed: new Set(created.removedTeams) }
        : NO_TEAM_ADJUSTMENTS
  )
  const addedCount = useRef(Math.max(0, ...adjustments.added.map(addedNumber)))
  const [dirty, setDirty] = useState(stored?.dirty ?? false)
  // Kept teams whose swap offer the user declined (Keep).
  const [skippedSwaps, setSkippedSwaps] = useState<ReadonlySet<string>>(
    () => stored?.skippedSwaps ?? new Set()
  )
  // Plan anyway for the chosen target (spec: Plan anyway past this event's runs); off again when the
  // target or the horizon changes.
  const [planAnyway, setPlanAnyway] = useState(keptTarget && stored.planAnyway)
  useEffect(() => {
    savePlanDraft(inputs.event.id, {
      dirty,
      target,
      horizon: chosenHorizon,
      ticks: userTicks ? [...userTicks] : null,
      seen: seenKeys,
      economy,
      planAnyway,
      adjustments,
      removedTeams,
      skippedSwaps,
      ownUpgrades: own,
      skippedUnits,
      leftCreated,
    })
  }, [
    inputs.event.id,
    dirty,
    target,
    chosenHorizon,
    userTicks,
    seenKeys,
    economy,
    planAnyway,
    adjustments,
    removedTeams,
    skippedSwaps,
    own,
    skippedUnits,
    leftCreated,
  ])

  // The verdicts and the search plan on the run inputs once they settle; the form shows them live.
  const planEconomy = useDebouncedValue(economy, ECONOMY_SETTLE_MS)
  const settling = planEconomy !== economy
  // One evaluator (and its lane cache) per settled economy, shared by the synced ceiling, the search
  // and the draft's evaluations on the default team adjustments.
  const evaluator = useMemo(
    () =>
      createPlanEvaluator(inputs, planEconomy, NO_TEAM_ADJUSTMENTS, horizon),
    [inputs, planEconomy, horizon]
  )
  const draftEvaluator = useMemo(
    () =>
      adjustments === NO_TEAM_ADJUSTMENTS
        ? evaluator
        : createPlanEvaluator(inputs, planEconomy, adjustments, horizon),
    [evaluator, inputs, planEconomy, adjustments, horizon]
  )
  const synced = useMemo(() => evaluator.evaluate([]), [evaluator])
  const syncedCeiling = synced.ceiling
  const targets = useMemo(
    () => stepTargets(inputs, planEconomy, horizon),
    [inputs, planEconomy, horizon]
  )
  // With no step to reach there is nothing to go on for past a full list.
  const enoughPoints = highestTargetPoints(targets) ?? 0
  const explore = useMemo(
    (): SearchMode => ({ anyway: false, enoughPoints }),
    [enoughPoints]
  )
  const {
    state: recommendations,
    missingOnslaughtAlliances,
    leftOutUnits,
    shardSources,
    farmTogether,
    preview: previewInTime,
    lowerPriority,
    progress: searchProgress,
  } = useRecommendations(
    source,
    evaluator,
    syncedCeiling,
    horizon,
    explore,
    seeds,
    skipped
  )
  const upgradedCeiling =
    "upgradedCeiling" in recommendations
      ? recommendations.upgradedCeiling
      : (syncedCeiling ?? 0)
  const options = useMemo(
    () => targetOptions(targets, syncedCeiling ?? 0, upgradedCeiling),
    [targets, syncedCeiling, upgradedCeiling]
  )
  // Until the user chooses, the next step while upgrades are explored, then the highest step within
  // reach, once (spec: default target is the highest step within reach).
  const searchOver =
    recommendations.status === "done" ||
    recommendations.status === "unavailable"
  const firstTarget = targets[0]
  if (
    target === null &&
    defaultStep === null &&
    searchOver &&
    !settling &&
    firstTarget
  ) {
    setDefaultStep(options.best ?? firstTarget.step)
  }
  // A step no longer offered falls back to the next step.
  const chosenTarget =
    targets.find((entry) => entry.step === (target ?? defaultStep)) ??
    targets[0]
  // A target the roster already reaches: its upgrades go toward the next step (a plan with
  // weeks left before the run still gives the player something to farm).
  const beyond = useMemo(
    () => stepBeyond(targets, chosenTarget, syncedCeiling ?? 0),
    [targets, chosenTarget, syncedCeiling]
  )
  const movedToBest =
    target === null &&
    defaultStep !== null &&
    chosenTarget !== undefined &&
    chosenTarget.step === defaultStep &&
    defaultStep !== targets[0]?.step
  const anywayTargetPoints = planAnywayTarget({
    on: planAnyway,
    recommendations,
    target: chosenTarget,
    syncedCeiling,
  })
  const anywayMode = useMemo(
    (): SearchMode | null =>
      anywayTargetPoints === null
        ? null
        : { anyway: true, targetPoints: anywayTargetPoints },
    [anywayTargetPoints]
  )
  const anyway = useRecommendations(
    source,
    evaluator,
    syncedCeiling,
    horizon,
    anywayMode,
    seeds,
    skipped
  )
  const anywayActive = anywayMode !== null
  // The list the Upgrades step shows and ticks: Plan anyway's while it is on.
  const shown = anywayActive ? anyway.state : recommendations
  const list = useMemo(
    () => ("recommendations" in shown ? shown.recommendations : []),
    [shown]
  )
  const keys = useMemo(() => list.map(recommendationKey), [list])
  const keysAt = (indexes: ReadonlySet<number>) =>
    new Set(
      [...indexes].flatMap((index) => {
        const key = keys[index]
        return key === undefined ? [] : [key]
      })
    )
  // Until the user ticks something, the target's prefix is ticked, always with the listed upgrades the
  // player added; for the plan created last, exactly its upgrades, until the user asks for Just enough
  // or Plan anyway.
  const followsCreated =
    created !== null &&
    !leftCreated &&
    created.horizon === horizon &&
    created.target === chosenTarget?.step
  const enough = recommendationsFor(
    list,
    beyond ?? chosenTarget,
    syncedCeiling ?? 0
  )
  const tickedSet = useMemo(() => {
    const seedKeys = new Set(seeds.map(recommendationKey))
    const isTicked = (key: string, index: number) => {
      if (userTicks) return userTicks.has(key)
      if (followsCreated) return seedKeys.has(key)
      return index < enough || list[index]?.own === true
    }
    return new Set(
      keys.flatMap((key, index) => (isTicked(key, index) ? [index] : []))
    )
  }, [userTicks, keys, list, seeds, followsCreated, enough])
  const tickedRecommendations = useMemo(
    () => list.filter((_, index) => tickedSet.has(index)),
    [list, tickedSet]
  )
  const chains = useMemo(
    () =>
      goalChains(
        list,
        tickedSet,
        inputs.roster,
        (unitId, step) => stepGoal(step, source.goalTargets.get(unitId))?.goalId
      ).map((chain) => ({
        ...chain,
        shardSources: shardSources?.(chain.unitId),
      })),
    [list, tickedSet, inputs.roster, source.goalTargets, shardSources]
  )

  const targetSettled = isTargetSettled({
    settling,
    recommendations: shown,
    target: beyond ?? chosenTarget,
    syncedCeiling,
    awaitsSeeds: seeds.length > 0,
  })
  // The plan's goals among the player's others, as the Goals page dates them. Worked out once the
  // list is final (goals that all exist already don't depend on it).
  const goals = usePlacedGoals({
    chains,
    projectId: destinationProjectId,
    horizon,
    inputs,
    enabled: targetSettled || chains.every((chain) => chain.alreadyPlanned),
    frozen,
  })
  const farmingBy = useMemo(() => {
    const runStarts = runStartsOf({ inputs, anyway: anywayActive }, horizonRuns)
    const own = farmedTogether(
      tickedRecommendations,
      farmTogether,
      inputs.nowMs,
      runStarts
    )
    const placedIn = (placement: GoalPlacement) =>
      // Without the other goals' dates each upgrade keeps its own.
      goals.status === "failed"
        ? own
        : placedFarming({
            upgrades: tickedRecommendations,
            farming: own,
            chains,
            placed: goals.shown && {
              estimates: goals.shown[placement],
              goalIds: goals.shown.goalIds,
            },
            nowMs: inputs.nowMs,
            runStarts,
          })
    return { first: placedIn("first"), after: placedIn("after") }
  }, [
    tickedRecommendations,
    farmTogether,
    inputs,
    anywayActive,
    horizonRuns,
    goals.status,
    goals.shown,
    chains,
  ])
  const tickedFarming = farmingBy[goals.placement]
  const evaluation = useMemo(
    () =>
      draftEvaluator.evaluate(chosenFrom(tickedRecommendations, tickedFarming)),
    [draftEvaluator, tickedRecommendations, tickedFarming]
  )
  // The points without upgrades on the draft's own teams, so what the upgrades add is measured on the
  // same team changes as the points with them.
  const withoutUpgradesCeiling = useMemo(
    () => draftEvaluator.evaluate([]).ceiling,
    [draftEvaluator]
  )
  // The points without the upgrades on the teams Create stores, which is what the event page reads
  // (LE audit 4, N1). With nothing ticked these are the generated teams, so it equals the search's
  // synced ceiling.
  const baseCeiling = useMemo(
    () =>
      tickedRecommendations.length === 0
        ? syncedCeiling
        : storedTeamsCeiling(inputs, planEconomy, evaluation.teams, horizon),
    [
      tickedRecommendations.length,
      syncedCeiling,
      inputs,
      planEconomy,
      evaluation.teams,
      horizon,
    ]
  )
  // Plan anyway counts the ticked upgrades as done, whenever they are ready.
  const anywayEvaluation = useMemo(
    () =>
      anywayActive
        ? draftEvaluator.evaluate(chosenAsDone(tickedRecommendations))
        : null,
    [anywayActive, draftEvaluator, tickedRecommendations]
  )
  const upgraded = useMemo(
    () =>
      recommendations.status === "done"
        ? evaluator.evaluate(
            chosenFrom(
              recommendations.recommendations,
              recommendations.recommendations
            )
          )
        : synced,
    [recommendations, evaluator, synced]
  )
  // What one lost battle can cost, on the teams each margin comes from: an upgraded team can go deeper
  // in the last run than in the earlier ones, where today's never does.
  const lostNow = useLostBattleCost(inputs, planEconomy, horizon, synced)
  const lostUpgraded = useLostBattleCost(inputs, planEconomy, horizon, upgraded)
  const lostInPlan = useLostBattleCost(
    inputs,
    planEconomy,
    horizon,
    anywayEvaluation ?? evaluation
  )
  // The rest of the search only settles the other steps' verdicts: it runs in idle time.
  useEffect(() => {
    if (targetSettled) lowerPriority()
  }, [targetSettled, lowerPriority, recommendations])
  // Each step's verdict from the last search that ended on settled inputs, shown dimmed while
  // the verdicts are rechecked (spec: verdicts being rechecked keep their last value).
  const [lastSettled, setLastSettled] = useState(options)
  if (
    recommendations.status !== "running" &&
    recommendations.status !== "estimating" &&
    !settling &&
    lastSettled !== options
  ) {
    setLastSettled(options)
  }
  const teamName = useDraftTeamNames(inputs, evaluation.teams)
  const tokenView = useMemo(
    () =>
      draftTokenView(inputs, evaluation.teams, planEconomy, {
        teamName: (team) => teamName(team.id),
        missions: source.missions,
      }),
    [inputs, evaluation, planEconomy, teamName, source.missions]
  )
  const markDirty = useCallback(() => setDirty(true), [])
  const newKeys = newSuggestionKeys(keys, seenKeys, userTicks)
  const tickManually = (next: ReadonlySet<string>) => {
    setTicked(next)
    setSeenKeys(new Set(keys))
    markDirty()
  }
  /** The ticks without the upgrade the player added for a unit, which a suggestion may repeat. */
  const withoutOwn = (ticks: ReadonlySet<string>, unitId: string) => {
    const seed = seeds.find((entry) => entry.own && entry.unitId === unitId)
    const next = new Set(ticks)
    if (seed) next.delete(recommendationKey(seed))
    return next
  }
  const removeKeys = (current: TeamAdjustments, drop: Iterable<string>) => {
    const removed = new Set(current.removed)
    for (const key of drop) removed.delete(key)
    return { ...current, removed }
  }

  return {
    inputs,
    runs,
    /** The run the target is reached by: verdicts, ceilings and upgrades count up to its end. */
    horizon,
    /** The plan runs through the horizon. */
    horizonRuns,
    chooseHorizon: (run: LegendaryEventRun) => {
      if (run === horizon) return
      setHorizon(run)
      setTicked(null)
      setPlanAnyway(false)
      // The default target follows the new horizon's highest step within reach.
      setDefaultStep(null)
      markDirty()
    },
    /** The run inputs as edited (the form and the writes). */
    economy,
    /** The run inputs the verdicts and the search use: `economy` once it has settled. */
    planEconomy,
    /** Run-input edits have not reached the verdicts yet. */
    settling,
    /** The chosen target's recommendations are final: Create may run. */
    targetSettled,
    target: chosenTarget?.step ?? null,
    /** The default target moved to the highest step within reach (announced in the summary). */
    movedToBest,
    targets,
    options,
    /** The verdicts as of the last search that ended on settled inputs. */
    lastSettledOptions: lastSettled,
    chosenTarget,
    /** The next step the upgrades go toward when the roster already reaches the chosen one. */
    beyond,
    /** The most points one lost battle can cost, today, with every recommended upgrade and with the
     *  ticked ones: a margin below it is tight. */
    lostBattleCost: {
      now: lostNow,
      upgraded: lostUpgraded,
      plan: lostInPlan,
    },
    /** The points without upgrades on teams generated for today's roster. Tick-independent, so
     *  the Target step's cards read it for both their badge and their "short"/"spare" line. */
    syncedCeiling,
    /** The same with the user's team changes: what the ticked upgrades' points are compared with. */
    withoutUpgradesCeiling,
    /** The plan's points without its upgrades, on the teams Create stores: what the event page reads
     *  after Create (LE audit 4, N1). The Upgrades and Review steps' "now", "short" and "+N" use it;
     *  it follows the ticks, since ticked upgrades change the teams Create stores. */
    baseCeiling,
    /** The exploring search's recommendations: every step's verdict reads them. */
    recommendations,
    /** The recommendations the Upgrades step lists and ticks: Plan anyway's while it is on. */
    shownRecommendations: shown,
    /** Plan anyway (spec: Plan anyway past this event's runs): offered once the search is over and
     *  the chosen target stays out of reach; while active, the ticked upgrades' ceiling with all of
     *  them done and when the last one is ready. */
    planAnyway: {
      offered: offersPlanAnyway(recommendations, chosenTarget, syncedCeiling),
      active: anywayActive,
      ceiling: anywayEvaluation?.ceiling ?? null,
      ready: anywayActive ? allReady(tickedFarming, inputs.nowMs) : null,
    },
    setPlanAnyway: (on: boolean) => {
      setPlanAnyway(on)
      setTicked(null)
      setLeftCreated(true)
      markDirty()
    },
    /** Alliances to ask the player to set an Onslaught sector for (their star upgrades are left
     *  out or look slower without it). */
    missingOnslaughtAlliances,
    /** Units whose upgrades were left out by "Raidable only" (spec: the Upgrades step says so). */
    leftOutUnits,
    /** The upgrade search's progress while it runs (spec: the search shows its progress). */
    searchProgress,
    ticked: tickedSet,
    /** How many ticked upgrades the plan's points count: those ready for one of its runs, or every
     *  one with Plan anyway. */
    countedUpgrades: anywayActive
      ? tickedFarming.length
      : tickedFarming.filter((entry) => entry.firstRun !== null).length,
    /** What a unit taken to a rank would add behind the upgrades the player already added, and the
     *  best suggestion to compare it with; null when its farming cannot be estimated, undefined
     *  while the farming inputs load. */
    previewOwn: (upgrade: SeedUpgrade): UpgradePreview | null | undefined => {
      const preview = anywayActive ? anyway.preview : previewInTime
      const seed = upgradeSeeds(inputs, [upgrade], [], skipped)[0]
      if (!preview) return undefined
      if (!seed) return null
      return preview(
        list.filter((entry) => entry.own && entry.unitId !== upgrade.unitId),
        seed
      )
    },
    ownUpgrades: own,
    addOwn: (upgrade: SeedUpgrade) => {
      const { unitId } = upgrade
      const seed = upgradeSeeds(inputs, [upgrade], [], skipped)[0]
      if (!seed) return
      setOwn((current) => [
        ...current.filter((entry) => entry.unitId !== unitId),
        upgrade,
      ])
      setSkippedUnits((current) => current.filter((entry) => entry !== unitId))
      // Ticks set by hand stay; the new upgrade joins them.
      setTicked(
        (current) =>
          current && withoutOwn(current, unitId).add(recommendationKey(seed))
      )
      markDirty()
    },
    removeOwn: (unitId: string) => {
      setOwn((current) => current.filter((entry) => entry.unitId !== unitId))
      setTicked((current) => current && withoutOwn(current, unitId))
      markDirty()
    },
    /** The units the player asked to leave out, in that order. */
    skippedUnits,
    skipUnit: (unitId: string) => {
      setSkippedUnits((current) => [...current, unitId])
      markDirty()
    },
    unskipUnit: (unitId: string) => {
      setSkippedUnits((current) => current.filter((entry) => entry !== unitId))
      markDirty()
    },
    /** What to remember of this plan once it is created. */
    createdRecord: (): CreatedPlanRecord | null =>
      chosenTarget
        ? {
            target: chosenTarget.step,
            horizon,
            upgrades: tickedRecommendations.map((entry) => ({
              ...seedOf(entry),
              own: entry.own,
            })),
            removedTeams: [...adjustments.removed].filter((key) =>
              inputs.plan.teams.every((team) => !(team.id === key))
            ),
          }
        : null,
    /** Which quick action the ticks still match; null once the user ticked by hand, and while they are
     *  those of the plan created last. */
    tickMode: followsCreated && !userTicks ? null : tickMode(userTicks, keys),
    /** When a listed upgrade is ready and what it takes: a ticked one as its goals are on the Goals
     *  page, an unticked one as the search found it, after every upgrade above it. */
    farmingOf: (index: number): UpgradeFarming | undefined => {
      const recommendation = list[index]
      if (!recommendation) return undefined
      const at = tickedRecommendations.indexOf(recommendation)
      return tickedFarming[at] ?? recommendation
    },
    chains,
    /** When the plan's goals are farmed among the player's others, which the ticked upgrades' dates
     *  follow. */
    goals,
    /** The ticked upgrades ready too late in the player's order of goals that First has in time. */
    readySoonerFirst:
      goals.placement === "after"
        ? farmingBy.after.filter(
            (entry, index) =>
              entry.undated === undefined &&
              entry.firstRun === null &&
              farmingBy.first[index]?.undated === undefined &&
              farmingBy.first[index]?.firstRun !== null
          ).length
        : 0,
    adjustments,
    evaluation,
    tokenView,
    teamName,
    /** The plan was started before this visit (a reload, an app switch, coming back or Create). */
    restored: (stored?.dirty ?? false) || created !== null,
    chooseTarget: (step: AscensionStep) => {
      setTarget(step)
      setTicked(null)
      setPlanAnyway(false)
      markDirty()
    },
    toggle: (index: number) => {
      tickManually(keysAt(toggleRecommendation(list, tickedSet, index)))
    },
    /** Just enough: back to the target's prefix, which follows new finds. */
    tickJustEnough: () => {
      setTicked(null)
      setLeftCreated(true)
      markDirty()
    },
    tickAll: () => tickManually(new Set(keys)),
    tickNone: () => tickManually(new Set()),
    /** Recommendations found after the user's last manual tick that are not ticked. */
    newSuggestions: newKeys.length,
    tickNew: () => {
      let next: ReadonlySet<number> = tickedSet
      keys.forEach((key, index) => {
        if (newKeys.includes(key) && !next.has(index)) {
          next = toggleRecommendation(list, next, index)
        }
      })
      tickManually(keysAt(next))
    },
    skippedSwaps,
    skipSwap: (key: string) =>
      setSkippedSwaps((current) => new Set([...current, key])),
    adjustTeams: (change: (current: TeamAdjustments) => TeamAdjustments) => {
      setAdjustments(change)
      markDirty()
    },
    /** Removed teams in removal order, each with its own Undo. */
    removedTeams,
    removeTeam: (team: DraftTeam) => {
      setRemovedTeams((current) =>
        new Map(current).set(team.key, { team, name: teamName(team.key) })
      )
      setAdjustments((current) => ({
        ...current,
        removed: new Set([...current.removed, team.key]),
      }))
      markDirty()
    },
    undoRemove: (key: string) => {
      setRemovedTeams((current) => {
        const next = new Map(current)
        next.delete(key)
        return next
      })
      setAdjustments((current) => removeKeys(current, [key]))
    },
    restoreAll: () => {
      setAdjustments((current) => removeKeys(current, removedTeams.keys()))
      setRemovedTeams(new Map())
    },
    /** Applies the editor's values: a stored or added team is edited in place; a generated team
     *  becomes an added team with them, and the generated one is not proposed again. */
    editTeam: (team: DraftTeam, values: TeamValues) => {
      setAdjustments((current) => {
        if (team.storedId !== null) {
          return {
            ...current,
            edited: new Map(current.edited).set(team.key, {
              ...team,
              ...values,
              edited: true,
            }),
          }
        }
        if (current.added.some((entry) => entry.key === team.key)) {
          return {
            ...current,
            added: current.added.map((entry) =>
              entry.key === team.key ? { ...entry, ...values } : entry
            ),
          }
        }
        addedCount.current += 1
        return {
          ...current,
          removed: new Set([...current.removed, team.key]),
          added: [
            ...current.added,
            { ...team, ...values, key: `added:${addedCount.current}` },
          ],
        }
      })
      markDirty()
    },
    addTeam: (laneId: LegendaryEventLaneId, values: TeamValues) => {
      addedCount.current += 1
      const team: DraftTeam = {
        key: `added:${addedCount.current}`,
        laneId,
        storedId: null,
        depthByRun: {},
        edited: false,
        ...values,
      }
      setAdjustments((current) => ({
        ...current,
        added: [...current.added, team],
      }))
      markDirty()
    },
    runValues: (run: LegendaryEventRun): LegendaryEventRunInputValues =>
      runInputValues(economy.runs, run),
    changeRun: (
      run: LegendaryEventRun,
      patch: Partial<LegendaryEventRunInputValues>
    ) => {
      setEconomy((current) => {
        const values = { ...runInputValues(current.runs, run), ...patch }
        return {
          ...current,
          runs: [
            ...current.runs.filter((entry) => entry.run !== run),
            { run, ...values, updatedAt: "" },
          ].toSorted((a, b) => a.run - b.run),
        }
      })
      markDirty()
    },
  }
}

export type PlanDraft = ReturnType<typeof usePlanDraft>
