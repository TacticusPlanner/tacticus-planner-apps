import {
  LEGENDARY_EVENT_LANE_IDS,
  buildLanePointsModel,
  buildSyncedLaneProgress,
  deriveLegendaryEventLifecycle,
  nextAscensionStep,
  objectiveClearedCounts,
  resolveLegendaryEventRunsAt,
  unitNextAscensionStep,
} from "@/entities/legendary-event"
import type {
  AscensionStep,
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventObjective,
  LegendaryEventProgress,
  LegendaryEventRewards,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
  ReadState,
} from "@/entities/legendary-event"

import type { HomeEventRow } from "../select-home-events"

/** One lane of the live run: points earned of the lane's maximum, fully cleared battles, and how
 *  many battles have each objective cleared (catalog `index` order). */
export interface HomeLegendaryEventLane {
  laneId: LegendaryEventLaneId
  pointsEarned: number
  maxPoints: number
  completeBattles: number
  battleCount: number
  objectives: { objective: LegendaryEventObjective; cleared: number }[]
}

/** The event unit's shards toward its next ascension step (V1's "To 4★ · 120 / 250 shards"). */
export type HomeLegendaryEventShards =
  | { kind: "step"; step: AscensionStep; shards: number; stepSize: number }
  | { kind: "fullyAscended" }

/** The account's synced entry for the event, summarised for Home. */
export type HomeLegendaryEventSynced =
  /** The progress read failed. */
  | { kind: "unavailable" }
  /** No entry for the event (never played, or never synced). */
  | { kind: "none" }
  | {
      kind: "entry"
      /** The run's tokens; only while a run is live and the sync carries a bucket. */
      tokens: {
        current: number
        max: number
        /** When the next token arrives (at or before now: due since the sync); `null` when full
         *  or the timer is unknown. */
        nextMs: number | null
      } | null
      points: number
      /** `null` without the event's reward ladder or while the roster loads. */
      shards: HomeLegendaryEventShards | null
      /** The live run's lanes; `null` between runs (the game resets lanes each run). */
      lanes: HomeLegendaryEventLane[] | null
    }

export type HomeLegendaryEventViewModel =
  | { kind: "loading" }
  | { kind: "error" }
  /** No live event and none with an announced start. */
  | { kind: "none" }
  | {
      kind: "event"
      eventId: string
      live: boolean
      /** The live run's window, else the next run's. */
      startMs: number
      endMs: number
      /** The run in progress, else the next run; `null` when the schedule can't place it. */
      run: LegendaryEventRun | null
      synced: HomeLegendaryEventSynced
      /** The event as a Home event row, for the shared event tile (links to the event page). */
      row: Extract<HomeEventRow, { type: "legendaryEvent" }>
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

/** The live run's lanes from the synced entry, mapped onto each lane's points model. */
function liveLanes(
  event: LegendaryEvent,
  entry: LegendaryEventProgress
): HomeLegendaryEventLane[] {
  return LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
    const lane = event[laneId]
    const progress = buildSyncedLaneProgress(
      buildLanePointsModel(lane),
      entry[laneId]
    )
    const objectives = lane.unitsRestrictions.toSorted(
      (a, b) => a.index - b.index
    )
    const counts = objectiveClearedCounts(progress, objectives.length)
    return {
      laneId,
      pointsEarned: progress.pointsEarned,
      maxPoints: progress.maxPoints,
      completeBattles: progress.completeBattles,
      battleCount: progress.battles.length,
      objectives: objectives.map((objective, index) => ({
        objective,
        cleared: counts[index] ?? 0,
      })),
    }
  })
}

/** Shards toward the unit's next ascension step, counted the way the event page's Reward outlook
 *  counts them (synced shards from the unit's next step). */
function shardsToward(
  rewards: LegendaryEventRewards | undefined,
  entry: LegendaryEventProgress,
  roster: ReadState<readonly LegendaryEventRosterUnit[] | undefined>,
  eventId: string
): HomeLegendaryEventShards | null {
  if (!rewards || roster.status === "loading") return null
  // A roster that failed or never synced counts the unit as not owned (Unlock), as on the event page.
  const unit =
    roster.status === "ready"
      ? roster.data?.find((record) => record.unitId === eventId)
      : undefined
  const goal = nextAscensionStep(
    entry.currentShards,
    rewards.progression,
    unitNextAscensionStep(unit)
  )
  return goal.step === "fullyAscended"
    ? { kind: "fullyAscended" }
    : {
        kind: "step",
        step: goal.step,
        shards: goal.shardsTowardStep,
        stepSize: goal.stepSize,
      }
}

/**
 * Home's Legendary Event card (V1's Home LRE widget): the event, its run and dates, and from the
 * synced entry the run's tokens, points, the unit's shards toward its next star and, while a run
 * is live, each lane's cleared objectives. Tokens are read from the sync, never computed: the next
 * token is anchored to the instant the chunk was observed (`progressObservedAtMs`).
 */
export function buildHomeLegendaryEventViewModel({
  events,
  progress,
  roster,
  progressObservedAtMs,
  nowMs,
}: {
  events: ReadState<readonly LegendaryEvent[]>
  progress: ReadState<readonly LegendaryEventProgress[]>
  roster: ReadState<readonly LegendaryEventRosterUnit[] | undefined>
  progressObservedAtMs: number | null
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
  const run = resolution.currentRun ?? resolution.nextRun

  const synced = ((): HomeLegendaryEventSynced => {
    if (progress.status === "error") return { kind: "unavailable" }
    if (!entry) return { kind: "none" }
    const bucket = live ? entry.currentEventTokens : null
    const nextMs =
      bucket &&
      bucket.current < bucket.max &&
      progressObservedAtMs !== null &&
      bucket.nextTokenInSeconds >= 0
        ? progressObservedAtMs + bucket.nextTokenInSeconds * 1000
        : null
    return {
      kind: "entry",
      tokens: bucket
        ? { current: bucket.current, max: bucket.max, nextMs }
        : null,
      points: entry.currentPoints,
      // A record cached before rewards were served lacks them until the next catalog sync.
      shards: shardsToward(event.rewards, entry, roster, event.id),
      lanes: live ? liveLanes(event, entry) : null,
    }
  })()

  return {
    kind: "event",
    eventId: event.id,
    live,
    startMs,
    endMs,
    run,
    synced,
    row: {
      type: "legendaryEvent",
      key: `le:${event.id}:${startMs}`,
      unitId: event.id,
      live,
      startMs,
      endMs,
      destination: `/legendary-events/${event.id}`,
    },
  }
}
