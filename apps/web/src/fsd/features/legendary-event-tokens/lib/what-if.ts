import {
  LEGENDARY_EVENT_LANE_IDS,
  buildLanePointsModel,
  buildSyncedLaneProgress,
} from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventLaneRecord,
  LegendaryEventProgress,
} from "@/entities/legendary-event"

// What-if (REQ-252): the battles and objectives the player expects to clear, ticked on the run
// tab's progress grid and never saved. They are applied to a copy of the synced entry as if played
// now, so the token plan, forecast and Run status recompute from it.

/** Ticked cells by `whatIfCellKey`. */
export type WhatIfCells = ReadonlySet<string>

export const NO_WHAT_IF_CELLS: WhatIfCells = new Set()

export const whatIfCellKey = (
  laneId: LegendaryEventLaneId,
  battleIndex: number,
  objectiveId: number
) => `${laneId}:${battleIndex}:${objectiveId}`

function parseKey(key: string) {
  const [laneId, battle, objective] = key.split(":", 3)
  return {
    laneId: laneId as LegendaryEventLaneId,
    battleIndex: Number(battle),
    objectiveId: Number(objective),
  }
}

/**
 * Ticks or unticks one not-cleared cell (`objectiveId` 0 is defeat-all). Objectives only count on a
 * won battle, so ticking an objective of a battle not won in sync also ticks its defeat-all, and
 * unticking defeat-all unticks the battle's ticked objectives.
 */
export function toggleWhatIfCell(
  cells: WhatIfCells,
  laneId: LegendaryEventLaneId,
  battleIndex: number,
  objectiveId: number,
  /** The battle is won in sync (its defeat-all is cleared). */
  wonInSync: boolean
): WhatIfCells {
  const next = new Set(cells)
  const key = whatIfCellKey(laneId, battleIndex, objectiveId)
  const winKey = whatIfCellKey(laneId, battleIndex, 0)
  if (next.has(key)) {
    next.delete(key)
    if (objectiveId === 0) {
      const prefix = `${laneId}:${battleIndex}:`
      for (const entry of cells)
        if (entry.startsWith(prefix)) next.delete(entry)
    }
  } else {
    next.add(key)
    if (objectiveId !== 0 && !wonInSync) next.add(winKey)
  }
  return next
}

export interface WhatIfOutcome {
  /** The synced entry with the ticked cells cleared, their points and milestone currency added,
   *  and one token spent per ticked battle. */
  progress: LegendaryEventProgress
  /** Ticked battles: one token each. */
  battles: number
  points: number
}

/** The ticked objective ids by lane and battle. */
function ticksByLane(cells: WhatIfCells) {
  const byLane = new Map<LegendaryEventLaneId, Map<number, number[]>>()
  for (const key of cells) {
    const { laneId, battleIndex, objectiveId } = parseKey(key)
    const battles = byLane.get(laneId) ?? new Map<number, number[]>()
    battles.set(battleIndex, [...(battles.get(battleIndex) ?? []), objectiveId])
    byLane.set(laneId, battles)
  }
  return byLane
}

const EMPTY_ENCOUNTER: LegendaryEventLaneRecord["encounters"][number] = {
  objectivesCleared: [],
  highScore: 0,
  encounterPoints: 0,
}

/** Plays one lane's ticked battles on a copy of its record: the points they add and how many
 *  were played (a battle whose ticks a sync already cleared is not). */
function playLane(
  laneData: LegendaryEvent[LegendaryEventLaneId],
  record: LegendaryEventLaneRecord,
  ticked: ReadonlyMap<number, readonly number[]>
): { record: LegendaryEventLaneRecord; points: number; battles: number } {
  const model = buildLanePointsModel(laneData)
  const encounters = [...record.encounters]
  let battles = 0
  for (const [battleIndex, ids] of ticked) {
    const battle = model.battles[battleIndex]
    if (!battle) continue
    const encounter = encounters[battleIndex] ?? EMPTY_ENCOUNTER
    const fresh = ids.filter((id) => !encounter.objectivesCleared.includes(id))
    if (fresh.length === 0) continue
    const cleared = [...encounter.objectivesCleared, ...new Set(fresh)]
    // A won battle earns its full kill and high scores, as the token plan scores it.
    encounters[battleIndex] = cleared.includes(0)
      ? {
          ...encounter,
          objectivesCleared: cleared,
          highScore: Math.max(encounter.highScore, battle.battlePoints),
          encounterPoints: Math.max(
            encounter.encounterPoints,
            battle.battlePoints
          ),
        }
      : { ...encounter, objectivesCleared: cleared }
    battles += 1
  }
  // Fill skipped battles so the encounters stay indexed by battle.
  const lane: LegendaryEventLaneRecord = {
    ...record,
    encounters: Array.from(
      { length: encounters.length },
      (_, index) => encounters[index] ?? EMPTY_ENCOUNTER
    ),
  }
  return {
    record: lane,
    battles,
    points:
      buildSyncedLaneProgress(model, lane).pointsEarned -
      buildSyncedLaneProgress(model, record).pointsEarned,
  }
}

/**
 * Applies the ticked cells to a copy of the synced entry: each ticked battle is played once now
 * (one token from the bucket), clears its ticked cells and, once won, earns its full kill and high
 * scores (as the token plan scores a won battle); the points it adds pay any milestone they cross
 * (with the synced per-payout bonus). Null without ticks or a synced entry.
 */
export function applyWhatIf(
  event: Pick<LegendaryEvent, LegendaryEventLaneId> &
    Partial<Pick<LegendaryEvent, "rewards">>,
  progress: LegendaryEventProgress | undefined,
  cells: WhatIfCells
): WhatIfOutcome | null {
  if (!progress || cells.size === 0) return null
  const byLane = ticksByLane(cells)
  let points = 0
  let battles = 0
  const next: LegendaryEventProgress = { ...progress }
  for (const laneId of LEGENDARY_EVENT_LANE_IDS) {
    const ticked = byLane.get(laneId)
    const record = progress[laneId]
    if (!ticked || !record) continue
    const played = playLane(event[laneId], record, ticked)
    points += played.points
    battles += played.battles
    next[laneId] = played.record
  }
  if (battles === 0) return null

  const before = progress.currentPoints
  const after = before + points
  const bonus = progress.extraCurrencyPerPayout ?? 0
  const payouts = (event.rewards?.pointsMilestones ?? [])
    .filter(
      (entry) =>
        entry.cumulativePoints > before && entry.cumulativePoints <= after
    )
    .reduce((sum, entry) => sum + entry.engramPayout + bonus, 0)
  next.currentPoints = after
  next.currentCurrency = progress.currentCurrency + payouts
  if (progress.currentEventTokens) {
    next.currentEventTokens = {
      ...progress.currentEventTokens,
      current: progress.currentEventTokens.current - battles,
    }
  }
  return { progress: next, battles, points }
}
