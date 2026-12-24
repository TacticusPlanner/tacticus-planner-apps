import { useDeferredValue, useMemo } from "react"

import type { AscensionStep } from "@/entities/legendary-event"

import { planClosers } from "./plan-closers"
import type { PlanCloser } from "./plan-closers"
import { targetVerdict } from "./target-step.model"
import type { PlanDraft } from "./use-plan-draft"

/** The chosen target when every upgrade leaves it only a little short, with the ways to finish it. */
export interface CloseTargetWays {
  step: AscensionStep
  short: number
  closers: PlanCloser[]
}

/** Null unless the chosen target's verdict is Close and something can finish it. Replans the run once
 *  per team, so it follows the ticks at deferred priority. */
export function useCloseTarget(draft: PlanDraft): CloseTargetWays | null {
  const { inputs, planEconomy, horizon, horizonRuns, chosenTarget } = draft
  const evaluation = useDeferredValue(draft.evaluation)
  const target =
    chosenTarget?.kind === "points" &&
    targetVerdict(draft, chosenTarget.step) === "close"
      ? chosenTarget
      : null
  return useMemo(() => {
    if (!target) return null
    const closers = planClosers({
      inputs,
      economy: planEconomy,
      horizon,
      horizonRuns,
      evaluation,
      target,
    })
    const short = target.points - (evaluation.ceiling ?? 0)
    return closers.length > 0 && short > 0
      ? { step: target.step, short, closers }
      : null
  }, [inputs, planEconomy, horizon, horizonRuns, evaluation, target])
}
