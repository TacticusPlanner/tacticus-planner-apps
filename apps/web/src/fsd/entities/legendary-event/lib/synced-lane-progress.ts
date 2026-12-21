import type { LegendaryEventLaneRecord } from "../model/types"
import type { LanePointsModel } from "./lane-points-model"

export interface BattleProgressView {
  /** 0-based battle index. */
  index: number
  /** Defeat-all first, then one flag per objective in catalog `index` order. */
  cleared: boolean[]
  /** How many of `cleared` are true (defeat-all included). */
  clearedCount: number
  /**
   * `killScore` + `highScore` + the defeat-all score when cleared + Σ cleared objective scores: a
   * fully cleared battle at full scores equals `maxPoints`.
   */
  pointsEarned: number
  maxPoints: number
  /** The kill score award: synced `encounterPoints`, at most `battlePoints`; 0 without an
   *  encounter. */
  killScore: number
  /** The high score award: synced `highScore`, at most `battlePoints`; 0 without an encounter. */
  highScore: number
  /** Every expected objective id (0 through the objective count) is cleared. */
  complete: boolean
}

export interface LaneProgressView {
  /**
   * `synced`: the lane has a record; `noLane`: the event's entry has this lane as `null`;
   * `noEvent`: the synced `lre-progress` has no entry for the event.
   */
  status: "synced" | "noLane" | "noEvent"
  battles: BattleProgressView[]
  /** Σ battle earned points. */
  pointsEarned: number
  maxPoints: number
  /** How many battles are complete. */
  completeBattles: number
}

/**
 * Maps a synced lane record onto the lane's points model (spec: synced lane data maps onto battles
 * and objectives): `encounters[i]` is battle `i`; in `objectivesCleared` id 0 is defeat-all and id
 * `k` is the objective with catalog `index` `k − 1`. A battle awards its kill score
 * (`encounterPoints`) and its high score (`highScore`) separately, each capped at `battlesPoints[i]`.
 * `laneRecord` is `null` for a null lane and `undefined` when the event has no synced entry.
 */
export function buildSyncedLaneProgress(
  model: LanePointsModel,
  laneRecord: LegendaryEventLaneRecord | null | undefined
): LaneProgressView {
  const columns = model.objectives.length + 1
  const encounters = laneRecord?.encounters ?? []

  const battles = model.battles.map((battle): BattleProgressView => {
    const encounter = encounters[battle.index]
    const clearedIds = new Set(encounter?.objectivesCleared ?? [])
    const cleared = Array.from({ length: columns }, (_, id) =>
      clearedIds.has(id)
    )
    const cap = (score: number | undefined) =>
      Math.min(Math.max(0, score ?? 0), battle.battlePoints)
    const killScore = cap(encounter?.encounterPoints)
    const highScore = cap(encounter?.highScore)
    const clearedScores = cleared.reduce(
      (sum, isCleared, id) =>
        isCleared
          ? sum +
            (id === 0
              ? battle.defeatAllPoints
              : (battle.objectiveScores[id - 1] ?? 0))
          : sum,
      0
    )
    return {
      index: battle.index,
      cleared,
      clearedCount: cleared.filter(Boolean).length,
      pointsEarned: killScore + highScore + clearedScores,
      maxPoints: battle.maxPoints,
      killScore,
      highScore,
      complete: cleared.every(Boolean),
    }
  })

  return {
    status:
      laneRecord === undefined
        ? "noEvent"
        : laneRecord === null
          ? "noLane"
          : "synced",
    battles,
    pointsEarned: battles.reduce((sum, battle) => sum + battle.pointsEarned, 0),
    maxPoints: model.maxPoints,
    completeBattles: battles.filter((battle) => battle.complete).length,
  }
}

/**
 * How many of the lane's battles have each objective cleared, in catalog `index` order (spec: the
 * Overview lane summary objectives line and the objective chips' counts). `objectiveCount` is the
 * lane's objective count; a `noLane` or `noEvent` lane yields zeros.
 */
export function objectiveClearedCounts(
  progress: Pick<LaneProgressView, "battles">,
  objectiveCount: number
): number[] {
  return Array.from({ length: objectiveCount }, (_, objective) =>
    progress.battles.reduce(
      (count, battle) => count + (battle.cleared[objective + 1] ? 1 : 0),
      0
    )
  )
}

/**
 * Whether the objective with catalog `index` `objectiveIndex` is cleared in every battle 1..`depth`
 * (spec: covered objectives already cleared through the depth are marked). False for a depth below
 * 1, an objective the lane lacks, or no progress (loading or failed: nothing counts as cleared).
 */
export function objectiveClearedThrough(
  model: Pick<LanePointsModel, "objectives">,
  progress: Pick<LaneProgressView, "battles"> | undefined,
  objectiveIndex: number,
  depth: number
): boolean {
  const column =
    model.objectives.findIndex(
      (objective) => objective.index === objectiveIndex
    ) + 1
  if (!progress || column === 0 || depth < 1) return false
  const battles = progress.battles.slice(0, depth)
  return (
    battles.length === depth &&
    battles.every((battle) => battle.cleared[column] === true)
  )
}

/**
 * The deepest battle `depth` such that every objective in `objectiveIndexes` (catalog `index`) is
 * cleared in each battle 1..depth: what a team covering those objectives has shown it can beat. 0
 * with no covered objectives or no progress. The Next token's safe depth never sits below it (LE
 * audit 4, R8): a battle the team already beat is never "above its safe depth".
 */
export function teamClearedThrough(
  model: Pick<LanePointsModel, "objectives">,
  progress: Pick<LaneProgressView, "battles"> | undefined,
  objectiveIndexes: readonly number[]
): number {
  if (!progress || objectiveIndexes.length === 0) return 0
  let depth = 0
  while (
    depth < progress.battles.length &&
    objectiveIndexes.every((index) =>
      objectiveClearedThrough(model, progress, index, depth + 1)
    )
  )
    depth += 1
  return depth
}

/**
 * Every battle (1-based, ascending) in which each objective in `objectiveIndexes` (catalog
 * `index`) is cleared, wherever it sits: unlike `teamClearedThrough`, a battle past a skipped one
 * still counts (REQ-300: battles 1–3 and 5–11 cleared leave only 4 to play). Empty with no covered
 * objectives, an objective the lane lacks, or no progress.
 */
export function teamClearedBattles(
  model: Pick<LanePointsModel, "objectives">,
  progress: Pick<LaneProgressView, "battles"> | undefined,
  objectiveIndexes: readonly number[]
): number[] {
  if (!progress || objectiveIndexes.length === 0) return []
  const columns = objectiveIndexes.map(
    (index) =>
      model.objectives.findIndex((objective) => objective.index === index) + 1
  )
  if (columns.includes(0)) return []
  return progress.battles.flatMap((battle, position) =>
    columns.every((column) => battle.cleared[column] === true)
      ? [position + 1]
      : []
  )
}
