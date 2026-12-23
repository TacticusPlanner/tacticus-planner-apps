import { firstRank, rankIndex, rankOrder } from "@workspace/game-domain"

import {
  nextUpgradeSteps,
  objectivesSatisfied,
  rankUpSteps,
  unitEffectivePower,
  unitLanePotential,
} from "@/entities/legendary-event"
import type {
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  UpgradeStep,
} from "@/entities/legendary-event"

import type { PlanEvaluation, PlanEvaluator } from "./plan-evaluator"
import { planRuns } from "./plan-inputs"
import type { ChosenUpgrade, PlanInputs } from "./plan-inputs"
import { upgradeHelp } from "./upgrade-help"
import type { UpgradeHelp } from "./upgrade-help"
import type { UpgradeSeed } from "./plan-seeds"
import type { ChainFarming } from "@/features/upgrade-farming"
import { DAY_MS, localToday, required } from "@/shared/lib"

/** When an upgrade done on the nth farming day counts as ready: the end of that day, today being day
 *  1, the rule the Goals page measures a goal against a run by (`deadlineFit`). One with nothing left
 *  to farm is ready now, so it adds nothing to a run that has started. */
export const readyMsOn = (days: number, nowMs: number) =>
  Math.max(nowMs, dayStartMs(days, nowMs))

const dayStartMs = (daysAhead: number, nowMs: number) =>
  localToday(new Date(nowMs)).getTime() + daysAhead * DAY_MS

/** The farming day a done-by date is, today being day 1. */
export const farmingDayOf = (date: string, nowMs: number) =>
  Math.round((Date.parse(date) - dayStartMs(0, nowMs)) / DAY_MS) + 1

/** The day an upgrade is done (ISO `yyyy-mm-dd`), today being farming day 1, as the Goals page's Done
 *  by counts it. */
export const doneByDate = (days: number, nowMs: number): string =>
  new Date(dayStartMs(Math.max(days, 1) - 1, nowMs)).toISOString().slice(0, 10)
/** The ready time Plan anyway evaluates a step at: before every run starts, so it counts in every
 *  run's roster (spec: Plan anyway counts every upgrade as done). */
const READY_FOR_EVERY_RUN = Number.NEGATIVE_INFINITY

/** Upgrade goals one plan recommends at most: a guard on the search's length, since the time before
 *  the horizon run is what normally ends the list. */
export const MAX_PLAN_UPGRADES = 40
/** Upgrade goals after which the list ends once every step on offer is within reach
 *  (`enoughPoints`); it only grows past this for a step still out of reach. */
export const ENOUGH_PLAN_UPGRADES = 12
/** Ranks one recommendation adds at most (one rank alone rarely moves a team a battle). */
const MAX_CHAIN_RANKS = 3
/** Ranks all of a unit's recommendations add at most. */
const MAX_RANKS_PER_UNIT = 6

const ranksIn = (steps: readonly UpgradeStep[]) =>
  steps.filter((step) => step.kind === "rank").length

/** A run's projected roster; empty when there is no run or no roster for it. */
function rosterAt(
  evaluation: PlanEvaluation,
  run: LegendaryEventRun | undefined
): ReadonlyMap<string, LegendaryEventRosterUnit> {
  return (
    (run === undefined ? undefined : evaluation.rosters.get(run)) ?? new Map()
  )
}

/** A chain's final step: chains always hold at least one. */
const lastStep = (steps: readonly UpgradeStep[]) =>
  required(steps.at(-1), "an upgrade chain's last step")
/** Owned and locked units per lane objective the candidates take beyond the team members. */
const OWNED_PER_OBJECTIVE = 4
const LOCKED_PER_OBJECTIVE = 2

/** One upgrade to farm: a unit's steps after any of its earlier ones in the same list. */
export type UpgradePart = Pick<UpgradeRecommendation, "unitId" | "steps">

/** Farms upgrades in order from one stock and one day's energy (spec: selected upgrades share one
 *  stock); null for one that cannot be farmed behind the earlier ones. */
export type FarmTogether = (
  parts: readonly UpgradePart[]
) => readonly (Pick<ChainFarming, "days" | "energy" | "scarcest"> | null)[]

export interface UpgradeRecommendation {
  unitId: string
  /** One to three consecutive steps; the last one's unit is the state reached. */
  steps: UpgradeStep[]
  /** Farming days these steps take on their own: what the search weighs the points against. */
  farmingDays: number
  /** The farming day it is ready on with every earlier recommendation farmed first; 0 when the stock
   *  covers it. */
  days: number
  /** When that is. */
  readyMs: number
  /** Energy it takes behind the earlier recommendations. */
  energy: number
  /** The resource most of that energy goes to. */
  scarcest: ChainFarming["scarcest"]
  /** The objectives it helps. */
  help: UpgradeHelp
  /** The first plan run that starts after it is ready; null when it is ready only after every
   *  plan run has started (Plan anyway). */
  firstRun: LegendaryEventRun | null
  /** Ceiling points it added when chosen. */
  gain: number
  /** The ceiling with it and every earlier recommendation. */
  ceilingAfter: number
  /** An Active goal already covers it: nothing is created for it. */
  alreadyPlanned: boolean
  /** The player added it: it stays whatever it gains, and leads the list while it is in time. */
  own: boolean
}

export interface RecommendUpgradesInput {
  inputs: PlanInputs
  evaluator: PlanEvaluator
  /** Stop once the ceiling reaches it (Infinity explores until nothing gains). */
  targetPoints: number
  /** The highest points any step on offer needs: once `ENOUGH_PLAN_UPGRADES` are chosen, the search
   *  also stops when the ceiling reaches it. Without it only the target, the cap or the time ends
   *  the search. */
  enoughPoints?: number
  /** Farming days of a unit's chain of steps from its synced state, or null when it cannot be
   *  estimated (the step is then never recommended). */
  farmingDays: (unitId: string, steps: readonly UpgradeStep[]) => number | null
  /** The chosen steps farmed together: their ready dates. */
  farmTogether: FarmTogether
  alreadyPlanned: (unitId: string, step: UpgradeStep) => boolean
  /** The unit's master table total across served events (tie-break). */
  masterTotal: (unitId: string) => number
  /** The unit's horde-mode multiplier (tie-break). */
  hordeMultiplier: (unitId: string) => number
  cap?: number
  /** Upgrades the list holds whatever they gain. Those in time lead it, in order, and the search adds
   *  its own behind them; those ready too late are farmed last, so they take no days from the rest. */
  seeds?: readonly UpgradeSeed[]
  /** Units the player asked to leave out: never suggested. */
  skipped?: ReadonlySet<string>
  /** The run the ceiling is measured at (the evaluator's horizon): steps ready after it starts
   *  gain nothing, so they are dropped as ready too late. Defaults to the last plan run. */
  horizon?: LegendaryEventRun
  /** Plan anyway (spec: Plan anyway past this event's runs): no step is dropped for being ready too
   *  late, and every chosen step counts as done for every run, so the ceiling is the fully upgraded
   *  roster's. Ready dates still queue. */
  anyway?: boolean
}

/** One step of the search: after each candidate chain (so a driver can slice the work), and after
 *  each round with the recommendations so far. A progress step carries how far the search is
 *  through its rounds (0..1, counting the cap): the current round's share grows as its candidate
 *  units are scored, so a search that stops early before the cap jumps to done. */
export type RecommendUpgradesStep =
  | { kind: "progress"; fraction: number; round: number; cap: number }
  | { kind: "round"; recommendations: UpgradeRecommendation[] }

/** Why the search stopped adding recommendations (spec: the list says why it stops short). */
export type RecommendUpgradesStop =
  | { kind: "target" }
  /** Every step on offer is within reach and the list is long enough. */
  | { kind: "enough" }
  | { kind: "cap"; cap: number }
  | { kind: "noCeiling" }
  | {
      /** No candidate chain scored in the last round. Each candidate unit is counted once, under
       *  the first reason that held for any of its chains, in this order. */
      kind: "exhausted"
      /** The last run a step could still be ready for. */
      lastRun: LegendaryEventRun | undefined
      /** Units with a step that would be ready only after the last run starts. */
      lateUnits: number
      /** Units whose steps' farming time cannot be estimated. */
      unestimatedUnits: number
      /** Units whose steps are ready in time but add no points. */
      noGainUnits: number
    }

export interface RecommendUpgradesResult {
  baseline: PlanEvaluation
  recommendations: UpgradeRecommendation[]
  final: PlanEvaluation
  stop: RecommendUpgradesStop
}

type DropReason = "late" | "unestimated" | "noGain"
const DROP_ORDER: readonly DropReason[] = ["late", "unestimated", "noGain"]

/** The units worth an upgrade: every generated team member, and per lane objective the strongest
 *  owned units and the locked ones scoring the most per battle. */
function candidateUnits(
  inputs: PlanInputs,
  evaluation: PlanEvaluation,
  roster: ReadonlyMap<string, LegendaryEventRosterUnit>
): string[] {
  const units = new Set(evaluation.teams.flatMap((team) => team.memberUnitIds))
  const byId = new Map(inputs.units.map((unit) => [unit.id as string, unit]))
  for (const planLane of inputs.lanes) {
    if (planLane.battlePowers.length === 0) continue
    const allowed = planLane.lane.availableUnitIds.flatMap((id) => {
      const unit = byId.get(id)
      return unit
        ? [
            {
              unit,
              satisfied: new Set(objectivesSatisfied(unit, planLane.lane)),
            },
          ]
        : []
    })
    for (const objective of planLane.lane.unitsRestrictions) {
      const matching = allowed.filter((entry) =>
        entry.satisfied.has(objective.index)
      )
      matching
        .filter((entry) => roster.has(entry.unit.id))
        .map((entry) => ({
          id: entry.unit.id,
          power: unitEffectivePower(entry.unit.id, roster, inputs.config) ?? 0,
        }))
        .toSorted((a, b) => b.power - a.power)
        .slice(0, OWNED_PER_OBJECTIVE)
        .forEach((entry) => units.add(entry.id))
      matching
        .filter((entry) => !roster.has(entry.unit.id))
        .map((entry) => ({
          id: entry.unit.id,
          perBattle: unitLanePotential(entry.unit, planLane.lane)
            .pointsPerBattle,
        }))
        .toSorted((a, b) => b.perBattle - a.perBattle)
        .slice(0, LOCKED_PER_OBJECTIVE)
        .forEach((entry) => units.add(entry.id))
    }
  }
  return [...units]
}

interface Scored {
  unitId: string
  steps: UpgradeStep[]
  farmingDays: number
  readyMs: number
  firstRun: LegendaryEventRun | null
  evaluation: PlanEvaluation
  gain: number
  score: number
}

/**
 * Upgrade recommendations (spec: upgrade recommendations close the shortfall; design D4), one
 * round per `next()`: each round scores every rank-up of one to three ranks of each candidate
 * unit (with the ascension the rank needs, `rankChains`), on top of the steps already chosen, by the ceiling it adds divided by its farming days, drops steps ready after the
 * horizon run starts, and takes the best (ties: master table total, horde multiplier, name).
 * Every candidate is scored as if it were farmed after the chosen ones on a full stock; only the
 * round's winner is timed with them on the one stock they share (`settle`), and gives way to the next
 * one when that makes it late. Stops at the target, once `enoughPoints` is reached by a long enough list, when nothing gains in time, or at the
 * cap, and says which (`stop`). The list starts with the `seeds` ready in time (the player's own upgrades
 * and, right after Create, the created plan's) and ends with the late ones. A generator that yields after every candidate chain and
 * every round, so the wizard can run it in time slices (spec: the search runs in slices).
 */
export function* recommendUpgrades(
  input: RecommendUpgradesInput
): Generator<RecommendUpgradesStep, RecommendUpgradesResult> {
  const { inputs, evaluator } = input
  const cap = input.cap ?? MAX_PLAN_UPGRADES
  const runs = planRuns(inputs.resolution).filter(
    (run) => input.horizon === undefined || run <= input.horizon
  )
  // Plan anyway places each step at the first of every plan run it is ready for, past the horizon.
  const runStarts = runStartsOf(input, runs)
  const baseline = evaluator.evaluate([])
  const recommendations: UpgradeRecommendation[] = []
  const chosen: ChosenUpgrade[] = []
  const stepsByUnit = new Map<string, UpgradeStep[]>()
  let current = baseline
  let queueDays = 0
  const lastRun = runs.at(-1)
  let stop: RecommendUpgradesStop

  const listed = (best: Settled, own: boolean): UpgradeRecommendation => ({
    unitId: best.unitId,
    steps: best.steps,
    farmingDays: best.farmingDays,
    days: best.days,
    readyMs: best.readyMs,
    energy: best.energy,
    scarcest: best.scarcest,
    help: upgradeHelp({
      lanes: inputs.lanes,
      before: current.teams,
      after: best.evaluation.teams,
      unitId: best.unitId,
      run: lastRun ?? 3,
    }),
    firstRun: best.firstRun,
    gain: best.gain,
    ceilingAfter: best.evaluation.ceiling ?? 0,
    alreadyPlanned: best.steps.every((step) =>
      input.alreadyPlanned(best.unitId, step)
    ),
    own,
  })
  const choose = (best: Settled, own: boolean) => {
    recommendations.push(listed(best, own))
    chosen.push({
      unitId: best.unitId,
      step: lastStep(best.steps),
      readyMs: evaluatedReadyMs(input, best.readyMs),
    })
    stepsByUnit.set(best.unitId, [
      ...(stepsByUnit.get(best.unitId) ?? []),
      ...best.steps,
    ])
    queueDays = Math.max(queueDays, best.days)
    current = best.evaluation
  }

  // A unit's later seed continues from its earlier one, so it is late with it.
  const lateSeeds: UpgradeSeed[] = []
  const isLate = (unitId: string) =>
    lateSeeds.some((seed) => seed.unitId === unitId)
  let late: UpgradeRecommendation[] = []
  function* timeLateSeeds(): Generator<RecommendUpgradesStep, void> {
    late = []
    for (const seed of lateSeeds) {
      const timed = timeSeed(seed, {
        input,
        parts: [...recommendations, ...late],
        chosen,
        current,
        runStarts,
      })
      if (timed) late.push(listed(timed, seed.own))
      yield {
        kind: "progress",
        fraction: Math.min(1, recommendations.length / cap),
        round: recommendations.length + 1,
        cap,
      }
    }
  }
  const withLate = (): UpgradeRecommendation[] => [
    ...recommendations,
    ...late.map((entry) => ({ ...entry, ceilingAfter: current.ceiling ?? 0 })),
  ]

  for (const seed of input.seeds ?? []) {
    if (isLate(seed.unitId)) {
      lateSeeds.push(seed)
      continue
    }
    const timed = timeSeed(seed, {
      input,
      parts: recommendations,
      chosen,
      current,
      runStarts,
    })
    if (!timed) continue
    if (timed.firstRun === null && !input.anyway) lateSeeds.push(seed)
    else choose(timed, seed.own)
  }
  yield* timeLateSeeds()
  if (recommendations.length + late.length > 0) {
    yield { kind: "round", recommendations: withLate() }
  }

  for (;;) {
    const reached = stopBeforeRound(current, input, recommendations.length, cap)
    if (reached) {
      stop = reached
      break
    }
    const lastRoster = rosterAt(current, lastRun)
    const unitState = (unitId: string) =>
      stepsByUnit.get(unitId)?.at(-1)?.unit ??
      inputs.roster.find((unit) => unit.unitId === unitId)
    const scored: Scored[] = []
    // Each unit's reasons its chains were dropped this round, read only when nothing scores.
    const dropped = new Map<string, Set<DropReason>>()
    const drop = (unitId: string, reason: DropReason) => {
      const reasons = dropped.get(unitId) ?? new Set<DropReason>()
      reasons.add(reason)
      dropped.set(unitId, reasons)
    }
    const candidates = candidateUnits(inputs, current, lastRoster).filter(
      (unitId) => !input.skipped?.has(unitId) && !isLate(unitId)
    )
    for (const [at, unitId] of candidates.entries()) {
      const progress: RecommendUpgradesStep = {
        kind: "progress",
        fraction: (recommendations.length + at / candidates.length) / cap,
        round: recommendations.length + 1,
        cap,
      }
      const earlier = stepsByUnit.get(unitId) ?? []
      const ranksLeft = MAX_RANKS_PER_UNIT - ranksIn(earlier)
      if (ranksLeft <= 0) continue
      const before =
        earlier.length === 0 ? 0 : input.farmingDays(unitId, earlier)
      if (before === null) {
        drop(unitId, "unestimated")
        continue
      }
      for (const steps of rankChains(
        unitState(unitId),
        unitId,
        inputs,
        ranksLeft
      )) {
        const candidate = scoreChain({
          input,
          unitId,
          steps,
          earlier,
          before,
          chosen,
          current,
          queueDays,
          runStarts,
        })
        if (typeof candidate === "string") drop(unitId, candidate)
        else scored.push(candidate)
        yield progress
      }
    }
    let best: Settled | null = null
    while (scored.length > 0 && !best) {
      const winner = takeBest(scored, input)
      const settled = settle(winner, {
        input,
        parts: recommendations,
        chosen,
        current,
        runStarts,
      })
      // Timing the whole list is the slowest step, and a late winner is followed by the next one.
      yield {
        kind: "progress",
        fraction: (recommendations.length + 1) / cap,
        round: recommendations.length + 1,
        cap,
      }
      if (typeof settled === "string") drop(winner.unitId, settled)
      // Worth less than it scored: it may no longer be the best.
      else if (
        settled.score < winner.score &&
        scored.some((other) => better(other, settled, input))
      ) {
        scored.push(settled)
      } else best = settled
    }
    if (!best) {
      stop = exhausted(dropped, lastRun)
      break
    }
    choose(best, false)
    yield { kind: "round", recommendations: withLate() }
  }
  // Behind the suggestions found since, they are ready later still.
  if (recommendations.length > 0) yield* timeLateSeeds()
  return { baseline, recommendations: withLate(), final: current, stop }
}

/** The planned starts of the runs a step can be ready for (every plan run in Plan anyway), leaving
 *  out runs without one. */
export function runStartsOf(
  { inputs, anyway }: Pick<RecommendUpgradesInput, "inputs" | "anyway">,
  horizonRuns: readonly LegendaryEventRun[]
): RunStart[] {
  const runs = anyway ? planRuns(inputs.resolution) : horizonRuns
  return runs.flatMap((run) => {
    const startMs =
      inputs.runStarts.find((start) => start.run === run)?.guessMs ?? null
    return startMs === null ? [] : [{ run, startMs }]
  })
}

export interface RunStart {
  run: LegendaryEventRun
  startMs: number
}

/** The first run that starts once an upgrade is ready; null when every one starts before. */
export const firstRunFor = (readyMs: number, runStarts: readonly RunStart[]) =>
  runStarts.find((entry) => entry.startMs >= readyMs)?.run ?? null

/** When the evaluator counts a step as ready: Plan anyway counts it done for every run. */
function evaluatedReadyMs(
  input: Pick<RecommendUpgradesInput, "anyway">,
  readyMs: number
): number {
  return input.anyway ? READY_FOR_EVERY_RUN : readyMs
}

/** Why the search stops before another round, or null to go on. */
function stopBeforeRound(
  current: PlanEvaluation,
  {
    targetPoints,
    enoughPoints = Number.POSITIVE_INFINITY,
  }: Pick<RecommendUpgradesInput, "targetPoints" | "enoughPoints">,
  found: number,
  cap: number
): RecommendUpgradesStop | null {
  if (current.ceiling === null) return { kind: "noCeiling" }
  if (current.ceiling >= targetPoints) return { kind: "target" }
  if (found >= ENOUGH_PLAN_UPGRADES && current.ceiling >= enoughPoints) {
    return { kind: "enough" }
  }
  if (found >= cap) return { kind: "cap", cap }
  return null
}

function exhausted(
  dropped: ReadonlyMap<string, ReadonlySet<DropReason>>,
  lastRun: LegendaryEventRun | undefined
): RecommendUpgradesStop {
  const counts: Record<DropReason, number> = {
    late: 0,
    unestimated: 0,
    noGain: 0,
  }
  for (const reasons of dropped.values()) {
    const reason = DROP_ORDER.find((entry) => reasons.has(entry))
    if (reason) counts[reason] += 1
  }
  return {
    kind: "exhausted",
    lastRun,
    lateUnits: counts.late,
    unestimatedUnits: counts.unestimated,
    noGainUnits: counts.noGain,
  }
}

/** One candidate chain scored on top of the chosen upgrades, or why it was dropped: its farming
 *  time cannot be estimated, it is ready after the last run starts (except in Plan anyway), or it
 *  gains nothing. */
function scoreChain({
  input,
  unitId,
  steps,
  earlier,
  before,
  chosen,
  current,
  queueDays,
  runStarts,
}: {
  input: RecommendUpgradesInput
  unitId: string
  steps: UpgradeStep[]
  earlier: readonly UpgradeStep[]
  before: number
  chosen: readonly ChosenUpgrade[]
  current: PlanEvaluation
  queueDays: number
  runStarts: readonly RunStart[]
}): Scored | DropReason {
  const total = input.farmingDays(unitId, [...earlier, ...steps])
  if (total === null) return "unestimated"
  const farmingDays = Math.max(0, total - before)
  const readyMs = readyMsOn(queueDays + farmingDays, input.inputs.nowMs)
  const firstRun = firstRunFor(readyMs, runStarts)
  if (firstRun === null && !input.anyway) return "late"
  const evaluation = input.evaluator.evaluate([
    ...chosen,
    {
      unitId,
      step: lastStep(steps),
      readyMs: evaluatedReadyMs(input, readyMs),
    },
  ])
  const gain = (evaluation.ceiling ?? 0) - (current.ceiling ?? 0)
  if (gain <= 0) return "noGain"
  return {
    unitId,
    steps,
    farmingDays,
    readyMs,
    firstRun,
    evaluation,
    gain,
    score: gain / Math.max(1, farmingDays),
  }
}

/** A round's winner timed together with the chosen upgrades. */
interface Settled extends Scored {
  /** The farming day it is ready on. */
  days: number
  energy: number
  scarcest: ChainFarming["scarcest"]
}

/** Times the winner behind the chosen upgrades on their shared stock and energy, and scores it again
 *  when that moves it to another run; or why it is dropped. The chosen ones keep their dates: they
 *  are farmed first. */
function settle(
  winner: Scored,
  {
    input,
    parts,
    chosen,
    current,
    runStarts,
  }: {
    input: RecommendUpgradesInput
    parts: readonly UpgradePart[]
    chosen: readonly ChosenUpgrade[]
    current: PlanEvaluation
    runStarts: readonly RunStart[]
  }
): Settled | DropReason {
  const farming = input.farmTogether([...parts, winner]).at(-1)
  if (!farming) return "unestimated"
  const { days, energy, scarcest } = farming
  const readyMs = readyMsOn(days, input.inputs.nowMs)
  const firstRun = firstRunFor(readyMs, runStarts)
  if (firstRun === null && !input.anyway) return "late"
  const settled = { ...winner, readyMs, firstRun, days, energy, scarcest }
  if (input.anyway || firstRun === winner.firstRun) return settled
  const evaluation = input.evaluator.evaluate([
    ...chosen,
    { unitId: winner.unitId, step: lastStep(winner.steps), readyMs },
  ])
  const gain = (evaluation.ceiling ?? 0) - (current.ceiling ?? 0)
  if (gain <= 0) return "noGain"
  return {
    ...settled,
    evaluation,
    gain,
    score: gain / Math.max(1, winner.farmingDays),
  }
}

/** A starting upgrade timed behind the chosen ones and what it adds to them: kept even when it is
 *  late or gains nothing; null when its farming cannot be estimated. */
function timeSeed(
  { unitId, steps }: UpgradePart,
  { input, parts, chosen, current, runStarts }: Parameters<typeof settle>[1]
): Settled | null {
  const farming = input.farmTogether([...parts, { unitId, steps }]).at(-1)
  if (!farming) return null
  const { days, energy, scarcest } = farming
  const readyMs = readyMsOn(days, input.inputs.nowMs)
  const earlier = parts
    .filter((part) => part.unitId === unitId)
    .flatMap((part) => part.steps)
  const evaluation = input.evaluator.evaluate([
    ...chosen,
    {
      unitId,
      step: lastStep(steps),
      readyMs: evaluatedReadyMs(input, readyMs),
    },
  ])
  const total = input.farmingDays(unitId, [...earlier, ...steps]) ?? days
  const before =
    earlier.length === 0 ? 0 : (input.farmingDays(unitId, earlier) ?? 0)
  const farmingDays = Math.max(0, total - before)
  const gain = Math.max(0, (evaluation.ceiling ?? 0) - (current.ceiling ?? 0))
  return {
    unitId,
    steps,
    farmingDays,
    readyMs,
    firstRun: firstRunFor(readyMs, runStarts),
    evaluation,
    gain,
    score: gain / Math.max(1, farmingDays),
    days,
    energy,
    scarcest,
  }
}

/** What one upgrade of the player's own would add, before it is in the plan. */
export type UpgradePreview = Pick<
  UpgradeRecommendation,
  | "steps"
  | "gain"
  | "farmingDays"
  | "days"
  | "readyMs"
  | "energy"
  | "scarcest"
  | "firstRun"
>

/** An upgrade the player considers, timed and scored behind the ones already added, which is how the
 *  list shows it once it is added; null when its farming cannot be estimated. */
export function previewUpgrade(
  input: RecommendUpgradesInput,
  added: readonly UpgradeRecommendation[],
  upgrade: UpgradePart
): UpgradePreview | null {
  const { inputs, evaluator, anyway, horizon } = input
  // The late ones are farmed after it, as the search does.
  const before = anyway
    ? added
    : added.filter((entry) => entry.firstRun !== null)
  const chosen = anyway ? chosenAsDone(before) : chosenFrom(before, before)
  const runs = planRuns(inputs.resolution).filter(
    (run) => horizon === undefined || run <= horizon
  )
  return timeSeed(upgrade, {
    input,
    parts: before,
    chosen,
    current: evaluator.evaluate(chosen),
    runStarts: runStartsOf(input, runs),
  })
}

/** Removes and returns the best candidate. */
function takeBest(scored: Scored[], input: RecommendUpgradesInput): Scored {
  let at = 0
  scored.forEach((candidate, index) => {
    if (better(candidate, required(scored[at], "the best so far"), input)) {
      at = index
    }
  })
  return required(scored.splice(at, 1)[0], "a round's best candidate")
}

/** A unit's candidate chains (spec: recommendations rank units up): one to `MAX_CHAIN_RANKS` ranks
 *  up from its state, each with the ascension that rank needs (`rankUpSteps`); a locked unit also
 *  has Unlock alone. Star promotions are never a candidate on their own: a rank adds far more power
 *  than a star, and the ascension a rank needs rides along with it. */
function rankChains(
  unit: LegendaryEventRosterUnit | undefined,
  unitId: string,
  inputs: Pick<PlanInputs, "initialRarityOf">,
  ranksLeft: number
): UpgradeStep[][] {
  const initialRarity = inputs.initialRarityOf(unitId)
  const chains: UpgradeStep[][] = unit
    ? []
    : nextUpgradeSteps(undefined, unitId, initialRarity).map((step) => [step])
  const from = rankIndex(unit?.rank ?? firstRank)
  for (const rank of rankOrder.slice(
    from + 1,
    from + 1 + Math.min(MAX_CHAIN_RANKS, ranksLeft)
  )) {
    const steps = rankUpSteps(unit, unitId, initialRarity, rank)
    if (steps) chains.push(steps)
  }
  return chains
}

const SCORE_EPSILON = 1e-9

function better(
  a: Scored,
  b: Scored,
  input: Pick<
    RecommendUpgradesInput,
    "masterTotal" | "hordeMultiplier" | "inputs"
  >
): boolean {
  if (Math.abs(a.score - b.score) > SCORE_EPSILON) return a.score > b.score
  const total = input.masterTotal(a.unitId) - input.masterTotal(b.unitId)
  if (total !== 0) return total > 0
  const horde =
    input.hordeMultiplier(a.unitId) - input.hordeMultiplier(b.unitId)
  if (horde !== 0) return horde > 0
  return (
    input.inputs.nameOf(a.unitId).localeCompare(input.inputs.nameOf(b.unitId)) <
    0
  )
}

/** Runs the generator to the end at once (tests and small events). */
export function recommendUpgradesNow(
  input: RecommendUpgradesInput
): RecommendUpgradesResult {
  const iterator = recommendUpgrades(input)
  for (;;) {
    const next = iterator.next()
    if (next.done) return next.value
  }
}

/** When an upgrade is ready and what it takes, behind the ones farmed before it. */
export type UpgradeFarming = Pick<
  UpgradeRecommendation,
  "days" | "readyMs" | "firstRun" | "energy" | "scarcest"
> & {
  /** Why its card shows no date: the Goals page's order is still being worked out, or it gives the
   *  goal no date. The other figures are then the upgrade's own estimate. */
  undated?: "pending" | "needsOrbs" | "blocked"
}

/** A subset of recommendations farmed together in order: without the others' needs, some are ready
 *  sooner, help an earlier run or take less than the search found. */
export function farmedTogether(
  recommendations: readonly UpgradeRecommendation[],
  farmTogether: FarmTogether | null,
  nowMs: number,
  runStarts: readonly RunStart[]
): UpgradeFarming[] {
  const farming = farmTogether?.(recommendations) ?? []
  return recommendations.map((recommendation, index) => {
    const own = farming[index]
    if (!own) return recommendation
    const readyMs = readyMsOn(own.days, nowMs)
    return {
      days: own.days,
      readyMs,
      firstRun: firstRunFor(readyMs, runStarts),
      energy: own.energy,
      scarcest: own.scarcest,
    }
  })
}

/** The chosen upgrades a subset of recommendations amounts to, ready as `farming` says. */
export function chosenFrom(
  recommendations: readonly UpgradeRecommendation[],
  farming: readonly Pick<UpgradeFarming, "readyMs">[]
): ChosenUpgrade[] {
  return recommendations.map((recommendation, index) => ({
    unitId: recommendation.unitId,
    step: lastStep(recommendation.steps),
    readyMs: (farming[index] ?? recommendation).readyMs,
  }))
}

/** The chosen upgrades a subset of recommendations amounts to, all done before every run (Plan
 *  anyway's ceiling). */
export function chosenAsDone(
  recommendations: readonly UpgradeRecommendation[]
): ChosenUpgrade[] {
  return recommendations.map((recommendation) => ({
    unitId: recommendation.unitId,
    step: lastStep(recommendation.steps),
    readyMs: READY_FOR_EVERY_RUN,
  }))
}

/** The farming day the last of the upgrades with a date is ready on, its date, and whether that is all
 *  of them; null while a date is worked out, or without any. */
export function allReady(
  farming: readonly Pick<UpgradeFarming, "days" | "undated">[],
  nowMs: number
): { date: string; days: number; all: boolean } | null {
  if (farming.some((entry) => entry.undated === "pending")) return null
  const dated = farming.filter((entry) => entry.undated === undefined)
  if (dated.length === 0) return null
  const days = Math.max(...dated.map((entry) => entry.days))
  return {
    date: doneByDate(days, nowMs),
    days,
    all: dated.length === farming.length,
  }
}
