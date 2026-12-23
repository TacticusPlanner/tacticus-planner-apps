import { useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router"

import { PLAN_WIZARD_STEPS } from "./plan-draft"
import type { PlanWizardStep } from "./plan-draft"
import { readPlanDraft, savePlanDraft } from "./plan-draft-storage"

/** Links and history from before the token plan moved into Review. */
const FORMER_RUNS_STEP = "runs"

/** The finish screen's `?step=`, in place of Review's. */
const FINISHED = "done"

const requestedStep = (value: string | null) =>
  value === FORMER_RUNS_STEP ? "review" : value

const [, ...LATER_STEPS] = PLAN_WIZARD_STEPS

const stepIndex = (value: string | null) =>
  PLAN_WIZARD_STEPS.indexOf(value as PlanWizardStep)

/**
 * The wizard's step, kept in the `?step=` parameter so the browser's Back and Forward move between
 * steps, and with the draft so a reload or coming back later opens where the user left (spec: wizard
 * step is kept in the URL). A step after the furthest one visited shows that one instead. A link's
 * `?target=` is taken out once the wizard has it: a reload must not undo a target chosen since. Once
 * `finished`, the finish screen takes Review's place in the history and nothing is kept any more; the
 * browser's Back then opens the event page, since the steps behind it are of a plan already written.
 */
export function usePlanSteps(eventId: string, finished: boolean) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [stored] = useState(() => readPlanDraft(eventId))
  const [visited, setVisited] = useState(stored?.visited ?? 0)
  const requested = requestedStep(params.get("step")) ?? stored?.step ?? null
  const index = Math.min(Math.max(stepIndex(requested), 0), visited)
  const step = PLAN_WIZARD_STEPS[index] ?? PLAN_WIZARD_STEPS[0]
  const atFinish = useRef(false)
  useEffect(() => {
    if (!finished) return
    if (params.get("step") === FINISHED) atFinish.current = true
    else if (atFinish.current) {
      void navigate(`/legendary-events/${eventId}`, { replace: true })
    } else {
      setParams({ step: FINISHED }, { replace: true })
    }
  }, [eventId, finished, navigate, params, setParams])
  useEffect(() => {
    if (finished) return
    if (params.get("step") === step && !params.has("target")) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set("step", step)
        next.delete("target")
        return next
      },
      { replace: true }
    )
  }, [finished, params, step, setParams])
  // A new step opens at the top, not at the previous step's scroll position.
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    window.scrollTo({ top: 0 })
  }, [step])
  useEffect(() => {
    if (!finished) savePlanDraft(eventId, { step, visited })
  }, [eventId, finished, step, visited])
  const setStep = (next: PlanWizardStep) => {
    setVisited((current) => Math.max(current, stepIndex(next)))
    setParams((current) => {
      const updated = new URLSearchParams(current)
      updated.set("step", next)
      return updated
    })
  }
  return {
    step,
    index,
    visited,
    setStep,
    previous: PLAN_WIZARD_STEPS[index - 1],
    next: LATER_STEPS[index],
  }
}
