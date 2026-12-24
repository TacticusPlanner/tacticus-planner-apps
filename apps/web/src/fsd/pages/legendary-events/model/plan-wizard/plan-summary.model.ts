import type { AscensionStep } from "@/entities/legendary-event"

import type { StepVerdict } from "./plan-ceiling"
import { isTight, targetVerdict } from "./target-step.model"
import type { PlanDraft } from "./use-plan-draft"

export type PlanSummaryFacts = {
  step: AscensionStep
  verdict: StepVerdict["kind"]
  /** The verdict is still being rechecked. */
  checking: boolean
  /** Too ambitious once the search is over: the summary shows the warning. */
  tooAmbitious: boolean
} & (
  | { kind: "unreachable" }
  | {
      kind: "points"
      points: number
      /** The ceiling of the ticked upgrades. */
      ceiling: number
      /** What the ticked upgrades add to today's roster on the draft's teams together, next to how
       *  many of them it counts (`countedUpgrades`), so the figure names its basis (LE audit 2, W2). */
      fromUpgrades: number
      /** The next step the ticked upgrades go toward, for a target the roster already reaches, and
       *  how short they leave it (0: they reach it). */
      toward: { step: AscensionStep; short: number } | null
      /** One lost battle can cost the target. */
      tight: boolean
      countedUpgrades: number
    }
)

/** What the plan summary says about the chosen target, or null when nothing is offered. */
export function planSummaryFacts(
  draft: Pick<
    PlanDraft,
    | "chosenTarget"
    | "beyond"
    | "options"
    | "evaluation"
    | "recommendations"
    | "settling"
    | "withoutUpgradesCeiling"
    | "planAnyway"
    | "lostBattleCost"
    | "ticked"
    | "countedUpgrades"
  >
): PlanSummaryFacts | null {
  const { chosenTarget } = draft
  if (!chosenTarget) return null
  const option = draft.options.options.find(
    (entry) => entry.target.step === chosenTarget.step
  )
  const verdict = option?.verdict.kind ?? "tooAmbitious"
  const checking = targetVerdict(draft, chosenTarget.step) === "checking"
  const base = {
    step: chosenTarget.step,
    verdict,
    checking,
    tooAmbitious: !checking && verdict === "tooAmbitious",
  }
  // Plan anyway counts every ticked upgrade as done, like its cards and the Upgrades step's verdict.
  const ceiling =
    (draft.planAnyway.active
      ? draft.planAnyway.ceiling
      : draft.evaluation.ceiling) ?? 0
  return chosenTarget.kind === "points"
    ? {
        ...base,
        kind: "points",
        points: chosenTarget.points,
        ceiling,
        fromUpgrades: Math.max(
          0,
          ceiling - (draft.withoutUpgradesCeiling ?? 0)
        ),
        countedUpgrades: draft.countedUpgrades,
        toward:
          draft.beyond &&
          draft.ticked.size > 0 &&
          // Team changes can bring the plan below the target itself.
          ceiling >= chosenTarget.points
            ? {
                step: draft.beyond.step,
                short: Math.max(0, draft.beyond.points - ceiling),
              }
            : null,
        tight: isTight(
          ceiling - chosenTarget.points,
          draft.lostBattleCost.plan
        ),
      }
    : { ...base, kind: "unreachable" }
}

/** Whether the phone footer shows the plan summary: on every step but Review, which states the plan
 *  in its body (LE audit 3, W9); on Review too while the target is out of reach, since the summary
 *  is the only place a phone shows that warning and its Change target button. */
export function showsFooterSummary(
  lastStep: boolean,
  facts: Pick<PlanSummaryFacts, "tooAmbitious"> | null
): boolean {
  return !lastStep || facts?.tooAmbitious === true
}
