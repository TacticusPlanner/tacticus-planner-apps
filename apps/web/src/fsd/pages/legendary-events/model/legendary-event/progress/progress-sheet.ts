import type {
  BattleProgressView,
  LegendaryEventAnnotationStatus,
} from "@/entities/legendary-event"

/**
 * The phone's What if and Edit marks sheets (feedback Dec 10): a tap on a cell or on a battle's
 * number acts at once, with no menu.
 */

/** Edit marks: a tap cycles a cell (or a battle) through no mark → Maybe clear → Stop here → no
 *  mark. */
export function nextMark(
  status: LegendaryEventAnnotationStatus | null
): LegendaryEventAnnotationStatus | null {
  if (status === null) return "maybeClear"
  if (status === "maybeClear") return "stopHere"
  return null
}

/** The objectives of a battle sync has not cleared (0 is defeat-all). */
export function openObjectives(
  battle: Pick<BattleProgressView, "cleared">
): number[] {
  return battle.cleared.flatMap((cleared, objectiveId) =>
    cleared ? [] : [objectiveId]
  )
}

/** Edit marks: a battle number's tap moves every open cell on from the first one's mark, so mixed
 *  marks line up. */
export function nextBattleMark(
  battle: Pick<BattleProgressView, "cleared">,
  statusAt: (objectiveId: number) => LegendaryEventAnnotationStatus | null
): LegendaryEventAnnotationStatus | null {
  const [first] = openObjectives(battle)
  return nextMark(first === undefined ? null : statusAt(first))
}

/**
 * What if: the cells to toggle, in order, so a battle number's tap ticks the whole battle, or
 * clears it when every open cell is already ticked. Defeat-all goes first: ticking it first keeps
 * the objectives' own ticks; unticking it clears the battle's ticks on its own.
 */
export function battleWhatIfToggles(
  battle: Pick<BattleProgressView, "cleared">,
  isTicked: (objectiveId: number) => boolean
): number[] {
  const open = openObjectives(battle)
  const allTicked = open.length > 0 && open.every(isTicked)
  if (!allTicked) return open.filter((objectiveId) => !isTicked(objectiveId))
  return open.includes(0) ? [0] : open
}

/** Edit marks: the shown lane's Maybe clear cells and its battles with a Stop here, for the
 *  counts beside the legend. */
export function marksCounts(
  battles: readonly Pick<BattleProgressView, "index" | "cleared">[],
  statusAt: (
    battleIndex: number,
    objectiveId: number
  ) => LegendaryEventAnnotationStatus | null
): { maybe: number; stoppedBattles: number } {
  let maybe = 0
  let stoppedBattles = 0
  for (const battle of battles) {
    const statuses = openObjectives(battle).map((objectiveId) =>
      statusAt(battle.index, objectiveId)
    )
    maybe += statuses.filter((status) => status === "maybeClear").length
    if (statuses.includes("stopHere")) stoppedBattles += 1
  }
  return { maybe, stoppedBattles }
}
