import { useCallback, useEffect, useRef } from "react"

import type { AscensionStep } from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"

import type { PlanDraft } from "./use-plan-draft"
import { targetVerdict } from "./target-step.model"

/**
 * Reports the target the player chose with its final verdict: while the upgrade search runs every
 * step above the roster reads as out of reach, so the event waits until the search is over. Leaving
 * the wizard first sends it as still checking.
 */
export function useTargetChosenEvent(
  eventId: string,
  draft: Pick<PlanDraft, "options" | "recommendations" | "settling">
) {
  const { captureEvent } = useAnalyticsActions()
  // The choice not reported yet; choosing another step first replaces it.
  const pending = useRef<AscensionStep | null>(null)
  const report = useCallback(
    (verdict: ReturnType<typeof targetVerdict>) => {
      const step = pending.current
      if (step === null) return
      pending.current = null
      captureEvent({
        type: "legendary_event_plan_target_chosen",
        eventId,
        step,
        verdict: verdict === "checking" ? "stillChecking" : verdict,
      })
    },
    [captureEvent, eventId]
  )
  const { options, recommendations, settling } = draft
  // Not keyed on the choice: choosing re-renders the draft, which is when this runs.
  useEffect(() => {
    if (pending.current === null) return
    const verdict = targetVerdict(
      { options, recommendations, settling },
      pending.current
    )
    if (verdict !== "checking") report(verdict)
  })
  useEffect(() => () => report("checking"), [report])
  return useCallback((step: AscensionStep) => {
    pending.current = step
  }, [])
}
