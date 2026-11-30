import { useEffect, useState } from "react"

/** How long the list waits for the plan's first result before showing goals without it. */
export const FIRST_PLAN_MAX_WAIT_MS = 1500

/**
 * Whether the goals list keeps its loading state for the plan's first result. A goal card grows by
 * its estimate, resource chips, progress explanation and level row when the plan lands, which
 * moved every card under it (the Goals page's layout shift); holding the list until then lets the
 * cards render once, at their full size. Once the plan has landed, or `maxWaitMs` after it first
 * held (a filter that empties and refills the list doesn't restart the wait), it never holds again,
 * so a later recompute (a reorder, an inventory change) doesn't blank the list.
 */
export function useHoldForFirstPlan({
  goalsReady,
  planPending,
  maxWaitMs = FIRST_PLAN_MAX_WAIT_MS,
}: {
  /** The goal rows are known (the list would otherwise show them now). */
  goalsReady: boolean
  /** The plan has no result yet (and hasn't failed). */
  planPending: boolean
  maxWaitMs?: number
}): boolean {
  const [started, setStarted] = useState(false)
  const [released, setReleased] = useState(false)
  const holding = goalsReady && planPending && !released
  // State adjusted while rendering, not in an effect: the first hold starts the wait, and the plan
  // landing stops holding for good.
  if (holding && !started) setStarted(true)
  if (!released && goalsReady && !planPending) setReleased(true)
  useEffect(() => {
    if (!started || released) return
    const timer = setTimeout(() => setReleased(true), maxWaitMs)
    return () => clearTimeout(timer)
  }, [started, released, maxWaitMs])
  return holding
}
