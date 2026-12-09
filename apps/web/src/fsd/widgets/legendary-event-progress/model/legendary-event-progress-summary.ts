import {
  LEGENDARY_EVENT_LANE_IDS,
  buildLanePointsModel,
  buildSyncedLaneProgress,
  nextAscensionStep,
  objectiveClearedCounts,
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
  ReadState,
} from "@/entities/legendary-event"

/** One lane: points earned of the lane's maximum, fully cleared battles, and how many battles
 *  have each objective cleared (catalog `index` order). */
export interface LegendaryEventLaneSummary {
  laneId: LegendaryEventLaneId
  pointsEarned: number
  maxPoints: number
  completeBattles: number
  battleCount: number
  objectives: { objective: LegendaryEventObjective; cleared: number }[]
}

/** The event unit's shards toward its next ascension step (V1's "To 4★ · 120 / 250 shards"). */
export type LegendaryEventShardsSummary =
  | { kind: "step"; step: AscensionStep; shards: number; stepSize: number }
  | { kind: "fullyAscended" }

/** An event's synced progress at a glance: shards toward the next star and every lane. */
export interface LegendaryEventProgressSummary {
  /** `null` without the event's reward ladder or while the roster loads. */
  shards: LegendaryEventShardsSummary | null
  /** Every lane (progress carries over between runs); all zero without a synced entry. */
  lanes: LegendaryEventLaneSummary[]
}

/** Each lane from the synced entry (no entry: nothing cleared), mapped onto its points model. */
function laneSummaries(
  event: LegendaryEvent,
  entry: LegendaryEventProgress | undefined
): LegendaryEventLaneSummary[] {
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
): LegendaryEventShardsSummary | null {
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

/** The event's synced progress for Home's Legendary Event card and the All events cards. */
export function summarizeLegendaryEventProgress(
  event: LegendaryEvent,
  entry: LegendaryEventProgress | undefined,
  roster: ReadState<readonly LegendaryEventRosterUnit[] | undefined>
): LegendaryEventProgressSummary {
  return {
    // A record cached before rewards were served lacks them until the next catalog sync.
    shards: shardsToward(
      event.rewards,
      entry?.currentShards ?? 0,
      roster,
      event.id
    ),
    lanes: laneSummaries(event, entry),
  }
}
