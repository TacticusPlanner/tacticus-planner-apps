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
      /** The event after this one (the phone Home's "Next" row); `null` when none is dated. */
      next: HomeLegendaryEventNext | null
    }

/** The Legendary Event that comes after the one Home shows. */
export interface HomeLegendaryEventNext {
  eventId: string
  startMs: number
  run: LegendaryEventRun | null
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
 * The event after `currentId`: of the other events not running now, the one whose next run starts
 * soonest. Archived events and events with no announced date are never picked.
 */
export function pickFollowingLegendaryEvent(
  events: readonly LegendaryEvent[],
  currentId: string,
  nowMs: number
): { event: LegendaryEvent; startMs: number } | null {
  let best: { event: LegendaryEvent; startMs: number } | null = null
  for (const event of events) {
    if (event.id === currentId) continue
    const lifecycle = deriveLegendaryEventLifecycle(event, nowMs)
    if (lifecycle.runStartMs === undefined || lifecycle.state === "active") {
      continue
    }
    if (!best || lifecycle.runStartMs < best.startMs) {
      best = { event, startMs: lifecycle.runStartMs }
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
  const following = pickFollowingLegendaryEvent(events.data, event.id, nowMs)
  const followingEntry =
    following && progress.status === "ready"
      ? progress.data.find((record) => record.id === following.event.id)
      : undefined
  const followingRuns = following
    ? resolveLegendaryEventRunsAt(following.event, followingEntry, nowMs)
    : undefined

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
    next: following
      ? {
          eventId: following.event.id,
          startMs: following.startMs,
          run: followingRuns?.nextRun ?? followingRuns?.currentRun ?? null,
        }
      : null,
  }
}
