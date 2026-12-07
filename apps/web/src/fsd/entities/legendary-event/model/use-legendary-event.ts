import { useCallback, useMemo } from "react"
import {
  getDatasetRecords,
  hasLegendaryEventsSynced,
} from "@workspace/game-catalog/queries"

import { combineReadStates } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"

import {
  deriveLegendaryEventLifecycle,
  legendaryEventLifecycleSignature,
} from "../lib/lifecycle"
import type { LegendaryEvent, LegendaryEventLifecycle } from "./types"
import { readMinuteNow, useMinuteNow } from "./use-minute-now"
import { useReadState } from "./use-read-state"
import type { ReadState } from "./use-read-state"

export type LegendaryEventState = ReadState<LegendaryEvent | undefined> & {
  /** The instant `lifecycle` is evaluated at: the minute clock as of this render. */
  nowMs: number
  /** The event's lifecycle at `nowMs`, once the event is known. */
  lifecycle: LegendaryEventLifecycle | undefined
  /** Whether `lres` has synced and holds no event with this id: the id is unknown. Read apart from
   *  `data`, in one read of the synced flag and the stored events, so it stays false while `data`
   *  still holds a read from before the first sync (the two reads refresh separately after it). */
  missing: boolean
}

/** Whether the synced `lres` dataset has no event with this id (false before its first sync). A sync
 *  stores the events and their synced flag in one transaction, so once the flag reads true the
 *  events read after it are that sync's. */
async function isLegendaryEventMissing(eventId: string): Promise<boolean> {
  if (!(await hasLegendaryEventsSynced())) return false
  const events = await getDatasetRecords("lres")
  return events.every((event) => event.id !== eventId)
}

/** One catalog Legendary Event by id (`data` is `undefined` for an unknown id). The host
 *  re-renders on a minute tick only when the event's lifecycle flips; a countdown reads its own
 *  `useMinuteNow()`. */
export function useLegendaryEvent(eventId: string): LegendaryEventState {
  // `readMinuteNow()` reads the shared ticker, which React Compiler can't track: it would keep the
  // first instant and the lifecycle would never flip.
  "use no memo"
  const select = useCallback(
    (events: LegendaryEvent[]) => events.find((event) => event.id === eventId),
    [eventId]
  )
  const state = combineReadStates(
    useCatalogDataset("lres", select),
    useReadState("lre-missing", () => isLegendaryEventMissing(eventId), [
      eventId,
    ])
  )
  const event = state.status === "ready" ? state.data[0] : undefined
  const signatureAt = useCallback(
    (nowMs: number) =>
      event ? legendaryEventLifecycleSignature(event, nowMs) : "",
    [event]
  )
  useMinuteNow(signatureAt)
  const nowMs = readMinuteNow()

  const lifecycle = useMemo(
    () => (event ? deriveLegendaryEventLifecycle(event, nowMs) : undefined),
    [event, nowMs]
  )

  if (state.status !== "ready") {
    return { ...state, nowMs, lifecycle: undefined, missing: false }
  }
  const [data, missing] = state.data
  return {
    status: "ready",
    data,
    retry: state.retry,
    nowMs,
    lifecycle,
    missing,
  }
}
