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

/** One lane: points earned of the lane's maximum, fully cleared battles, and how many battles
 *  have each objective cleared (catalog `index` order). */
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

/** The account's synced progress for the event, summarised for Home. */
type HomeLegendaryEventSynced =
  /** The progress read failed. */
  | { kind: "unavailable" }
  | {
      kind: "ready"
      /** `null` without the event's reward ladder or while the roster loads. */
      shards: HomeLegendaryEventShards | null
      /** Every lane, before and during a run (progress carries over between runs); all zero
       *  without a synced entry. */
      lanes: HomeLegendaryEventLane[]
    }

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

/** Each lane from the synced entry (no entry: nothing cleared), mapped onto its points model. */
function laneSummaries(
  event: LegendaryEvent,
  entry: LegendaryEventProgress | undefined
): HomeLegendaryEventLane[] {
  return LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
    const lane = event[laneId]
    const progress = buildSyncedLaneProgress(
      buildLanePointsModel(lane),
      entry?.[laneId]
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
 *  counts them (synced shards from the unit's next step; no entry: none yet). */
function shardsToward(
  rewards: LegendaryEventRewards | undefined,
  currentShards: number,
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
    currentShards,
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
            // A record cached before rewards were served lacks them until the next catalog sync.
            shards: shardsToward(
              event.rewards,
              entry?.currentShards ?? 0,
              roster,
              event.id
            ),
            lanes: laneSummaries(event, entry),
          },
  }
}
