import { useCallback, useDeferredValue, useMemo, useState } from "react"

import type { LegendaryEventProgress } from "@/entities/legendary-event"
import {
  NO_WHAT_IF_CELLS,
  applyWhatIf,
  toggleWhatIfCell,
  useTokenPlan,
} from "@/features/legendary-event-tokens"
import type {
  TokenPlanView,
  WhatIfCells,
} from "@/features/legendary-event-tokens"

import { buildRunStatusViewModel } from "./legendary-event-page.view-model"
import type { RunStatusViewModel } from "./legendary-event-page.view-model"
import { buildWhatIfSummary } from "./what-if.view-model"
import { useWhatIfTokens } from "./what-if-covers"
import type { WhatIfCoverSource } from "./what-if-covers"
import type { WhatIfViewModel } from "./what-if.view-model"

/** A what-if read never retries: it is a copy of the synced entry. */
const noRetry = () => undefined

type TokenPlanArgs = Parameters<typeof useTokenPlan>[0]
type RunStatusArgs = Parameters<typeof buildRunStatusViewModel>[0]

/**
 * The run tab's what-if mode (spec: what-if on the run tab): ticked cells held for this event only
 * while the page is open, applied to a copy of the synced entry, and the token plan and Run status
 * recomputed from it. The second token plan is built only while a cell is ticked.
 */
export function useWhatIf({
  eventId,
  tokenPlan,
  runStatus,
  baseView,
  baseRunStatus,
  covers,
}: {
  eventId: string
  /** The page's token plan input, with the synced entry as `progress`. */
  tokenPlan: TokenPlanArgs
  runStatus: Omit<RunStatusArgs, "progress">
  baseView: TokenPlanView
  baseRunStatus: RunStatusViewModel
  /** The teams a ticked battle's token count reads (`useWhatIfTokens`). */
  covers: WhatIfCoverSource
}): WhatIfViewModel {
  const [state, setState] = useState<{ eventId: string; cells: WhatIfCells }>(
    () => ({ eventId, cells: NO_WHAT_IF_CELLS })
  )
  const cells = state.eventId === eventId ? state.cells : NO_WHAT_IF_CELLS
  const { event, progress } = tokenPlan
  const synced: LegendaryEventProgress | undefined =
    typeof progress === "object" ? progress : undefined
  // The ticks show at once; the re-plan behind the result follows in a deferred render, so a tap
  // paints before the event is planned again (feedback Dec 10: input delay on phones).
  const plannedCells = useDeferredValue(cells)
  const tokensFor = useWhatIfTokens(plannedCells, covers)
  const outcome = useMemo(
    () => (event ? applyWhatIf(event, synced, plannedCells, tokensFor) : null),
    [event, synced, plannedCells, tokensFor]
  )
  const view = useTokenPlan({
    ...tokenPlan,
    progress: outcome?.progress ?? tokenPlan.progress,
    plan: { ...tokenPlan.plan, enabled: tokenPlan.plan.enabled && !!outcome },
  })
  const { rewards, unit, progressObservedAtMs, nowMs } = runStatus
  const whatIfRunStatus = useMemo(
    () =>
      outcome
        ? buildRunStatusViewModel({
            progress: {
              status: "ready",
              data: outcome.progress,
              retry: noRetry,
            },
            rewards,
            unit,
            progressObservedAtMs,
            nowMs,
          })
        : null,
    [outcome, rewards, unit, progressObservedAtMs, nowMs]
  )
  const summary = useMemo(
    () =>
      outcome &&
      whatIfRunStatus?.kind === "synced" &&
      baseRunStatus.kind === "synced"
        ? buildWhatIfSummary({
            battles: outcome.battles,
            tokens: outcome.tokens,
            base: { runStatus: baseRunStatus, view: baseView },
            whatIf: { runStatus: whatIfRunStatus, view },
          })
        : null,
    [outcome, whatIfRunStatus, baseRunStatus, baseView, view]
  )
  const onToggle = useCallback<WhatIfViewModel["onToggle"]>(
    (laneId, battleIndex, objectiveId, wonInSync) =>
      setState((current) => ({
        eventId,
        cells: toggleWhatIfCell(
          current.eventId === eventId ? current.cells : NO_WHAT_IF_CELLS,
          laneId,
          battleIndex,
          objectiveId,
          wonInSync
        ),
      })),
    [eventId]
  )
  const onReset = useCallback(
    () => setState({ eventId, cells: NO_WHAT_IF_CELLS }),
    [eventId]
  )
  return useMemo(
    () => ({ cells, onToggle, onReset, summary }),
    [cells, onToggle, onReset, summary]
  )
}
