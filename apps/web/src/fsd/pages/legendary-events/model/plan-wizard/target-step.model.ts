import { eventMissions, runInputValues } from "@/entities/legendary-event"
import type {
  AscensionStep,
  LegendaryEvent,
  LegendaryEventRun,
} from "@/entities/legendary-event"

import type { StepTarget, StepVerdict } from "./plan-ceiling"
import { recommendationsFor } from "./plan-draft"
import type { PlanEconomy } from "./plan-inputs"
import { allReady } from "./plan-upgrades"
import type { UpgradeRecommendation } from "./plan-upgrades"
import type { PlanDraft } from "./use-plan-draft"

/** One plan run in the Assumptions header: missions planned of the catalog's, and the bundle. */
export interface RunAssumption {
  run: LegendaryEventRun
  missions: number
  of: number
  bundle: boolean
}

/** The Assumptions header's facts per plan run (spec: run inputs sit in a collapsed Assumptions
 *  panel summarised per run). Premium missions and the bundle count only with paid options on. */
export function runAssumptions(
  event: Pick<LegendaryEvent, "regularMissions" | "premiumMissions">,
  economy: PlanEconomy,
  runs: readonly LegendaryEventRun[]
): RunAssumption[] {
  const regular = eventMissions(event, "regular").length
  const premium = eventMissions(event, "premium").length
  const paid = economy.showPaidOptions
  return runs.map((run) => {
    const values = runInputValues(economy.runs, run)
    return {
      run,
      missions: values.regularMissions + (paid ? values.premiumMissions : 0),
      of: regular + (paid ? premium : 0),
      bundle: paid && values.bundlePurchased,
    }
  })
}

/** A target card's bar (spec: a bar of the synced and fully upgraded ceilings against the
 *  target): each segment's share of the target, capped at 100%. */
export function targetBar(
  target: StepTarget,
  syncedCeiling: number,
  upgradedCeiling: number,
  /** The synced points now: a "now" mark on the bar (LE audit 4, N7). */
  currentPoints?: number
): { synced: number; upgraded: number; now: number | null } | null {
  if (target.kind !== "points" || target.points <= 0) return null
  const share = (ceiling: number) =>
    Math.min(100, Math.max(0, (ceiling * 100) / target.points))
  const synced = share(syncedCeiling)
  return {
    synced,
    upgraded: Math.max(synced, share(upgradedCeiling)),
    now:
      currentPoints === undefined || currentPoints <= 0
        ? null
        : share(currentPoints),
  }
}

export interface TargetPrice {
  upgrades: number
  /** Days until the last of them is ready. */
  days: number
}

/** What a target costs (spec: target cards say what a step takes): how many of the recommended
 *  upgrades it needs (all of them when they still leave it short) and the days until the last is
 *  ready. */
export function targetPrice(
  recommendations: readonly UpgradeRecommendation[],
  target: StepTarget,
  syncedCeiling: number,
  nowMs: number
): TargetPrice {
  const needed = recommendations.slice(
    0,
    recommendationsFor(recommendations, target, syncedCeiling)
  )
  return {
    upgrades: needed.length,
    days: Math.ceil(allReady(needed, nowMs)?.days ?? 0),
  }
}

/** Whether a margin is tight (spec: tight margins): the target is reached, but one lost battle can
 *  cost it, since every depth is a 50% estimate. */
export function isTight(spare: number, lostBattle: number): boolean {
  return spare >= 0 && spare < lostBattle
}

/** A step's verdict, or `checking` while run inputs settle or the upgrade search runs. Upgrades only
 *  add points, so a step reachable now stays settled during the search. */
export function targetVerdict(
  draft: Pick<PlanDraft, "options" | "recommendations" | "settling">,
  step: AscensionStep
): StepVerdict["kind"] | "checking" {
  const kind =
    draft.options.options.find((entry) => entry.target.step === step)?.verdict
      .kind ?? "tooAmbitious"
  const searching =
    draft.recommendations.status === "running" ||
    draft.recommendations.status === "estimating"
  return draft.settling || (searching && kind !== "reachableNow")
    ? "checking"
    : kind
}
