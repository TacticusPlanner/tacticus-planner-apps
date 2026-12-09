import {
  deriveLegendaryEventLifecycle,
  resolveLegendaryEventRunsAt,
} from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventProgress,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  ReadState,
} from "@/entities/legendary-event"
import { summarizeLegendaryEventProgress } from "@/widgets/legendary-event-progress"
import type { LegendaryEventProgressSummary } from "@/widgets/legendary-event-progress"

/** The account's synced progress for the event, summarised for Home. */
type HomeLegendaryEventSynced =
  /** The progress read failed. */
  { kind: "unavailable" } | ({ kind: "ready" } & LegendaryEventProgressSummary)

export type HomeLegendaryEventViewModel =
  | { kind: "loading" }
  | { kind: "error" }
  /** No live event and none with an announced start. */
  | { kind: "none" }
  | {
      kind: "event"
      /** The event id, also the event unit's snowprint id. */
      eventId: string
      live: boolean
      /** The live run's window, else the next run's. */
      startMs: number
      endMs: number
      /** The run in progress, else the next run; `null` when the schedule can't place it. */
      run: LegendaryEventRun | null
      synced: HomeLegendaryEventSynced
    }

/**
 * The event Home's Legendary Event card shows: the live one (earliest run start first), else the
 * one whose next run starts soonest. Archived events and events with no announced date are never
 * picked.
 */
export function pickHomeLegendaryEvent(
  events: readonly LegendaryEvent[],
  nowMs: number
): {
  event: LegendaryEvent
  live: boolean
  startMs: number
  endMs: number
} | null {
  let best: {
    event: LegendaryEvent
    live: boolean
    startMs: number
    endMs: number
  } | null = null
  for (const event of events) {
    const lifecycle = deriveLegendaryEventLifecycle(event, nowMs)
    if (lifecycle.runStartMs === undefined) continue
    const live = lifecycle.state === "active"
    const candidate = {
      event,
      live,
      startMs: lifecycle.runStartMs,
      endMs: lifecycle.runEndMs,
    }
    if (
      !best ||
      (live && !best.live) ||
      (live === best.live && candidate.startMs < best.startMs)
    ) {
      best = candidate
    }
  }
  return best
}

/**
 * Home's Legendary Event card (V1's Home LRE widget): the event, its run and dates, and from the
 * synced progress the unit's shards toward its next star and each lane's cleared objectives,
 * before a run as well as during it.
 */
export function buildHomeLegendaryEventViewModel({
  events,
  progress,
  roster,
  nowMs,
}: {
  events: ReadState<readonly LegendaryEvent[]>
  progress: ReadState<readonly LegendaryEventProgress[]>
  roster: ReadState<readonly LegendaryEventRosterUnit[] | undefined>
  nowMs: number
}): HomeLegendaryEventViewModel {
  if (events.status === "loading") return { kind: "loading" }
  if (events.status === "error") return { kind: "error" }
  const picked = pickHomeLegendaryEvent(events.data, nowMs)
  if (!picked) return { kind: "none" }
  if (progress.status === "loading") return { kind: "loading" }

  const { event, live, startMs, endMs } = picked
  const entry =
    progress.status === "ready"
      ? progress.data.find((record) => record.id === event.id)
      : undefined
  const resolution = resolveLegendaryEventRunsAt(event, entry, nowMs)

  return {
    kind: "event",
    eventId: event.id,
    live,
    startMs,
    endMs,
    run: resolution.currentRun ?? resolution.nextRun,
    synced:
      progress.status === "error"
        ? { kind: "unavailable" }
        : {
            kind: "ready",
            ...summarizeLegendaryEventProgress(event, entry, roster),
          },
  }
}
