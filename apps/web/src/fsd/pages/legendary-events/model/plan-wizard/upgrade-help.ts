import type {
  LegendaryEventLaneId,
  LegendaryEventRun,
} from "@/entities/legendary-event"

import type { PlanInputs } from "./plan-inputs"
import type { DraftTeam } from "./plan-teams"

/** What one upgrade does for the lanes (REQ-342): which objectives its teams clear more battles
 *  for, and the largest of those gains. */
export interface UpgradeHelp {
  /** In event order, only lanes it helps; objective indexes in lane order. */
  lanes: { laneId: LegendaryEventLaneId; objectiveIndexes: number[] }[]
  /** Null when no objective reaches further: the points come from a battle's other scores or from
   *  spending fewer tokens. */
  most: {
    laneId: LegendaryEventLaneId
    objectiveIndex: number
    /** The last battle reached before (0: none) and after. */
    fromBattle: number
    toBattle: number
  } | null
}

/** The deepest battle any of the teams reaches with each objective. */
function reachByObjective(
  teams: readonly DraftTeam[],
  run: LegendaryEventRun
): Map<number, number> {
  const reach = new Map<number, number>()
  for (const team of teams) {
    const depth = team.depthOverride ?? team.depthByRun[run] ?? 0
    for (const index of team.objectiveIndexes) {
      reach.set(index, Math.max(reach.get(index) ?? 0, depth))
    }
  }
  return reach
}

/** Compares the plan's teams before and after one upgrade at the run the points are counted at. */
export function upgradeHelp({
  lanes,
  before,
  after,
  unitId,
  run,
}: {
  lanes: readonly Pick<PlanInputs["lanes"][number], "laneId" | "model">[]
  before: readonly DraftTeam[]
  after: readonly DraftTeam[]
  unitId: string
  run: LegendaryEventRun
}): UpgradeHelp {
  const gains = lanes.flatMap(({ laneId, model }) => {
    const inLane = (team: DraftTeam) => team.laneId === laneId
    const from = reachByObjective(before.filter(inLane), run)
    const to = reachByObjective(after.filter(inLane), run)
    return model.objectives.flatMap((objective) => {
      const fromBattle = from.get(objective.index) ?? 0
      const toBattle = to.get(objective.index) ?? 0
      return toBattle > fromBattle
        ? [
            {
              laneId,
              objectiveIndex: objective.index,
              fromBattle,
              toBattle,
              points: (toBattle - fromBattle) * objective.points,
            },
          ]
        : []
    })
  })
  const top = gains.toSorted((a, b) => b.points - a.points)[0]
  if (top) {
    return {
      lanes: lanes.flatMap(({ laneId }) => {
        const helped = gains.filter((gain) => gain.laneId === laneId)
        return helped.length > 0
          ? [
              {
                laneId,
                objectiveIndexes: helped.map((gain) => gain.objectiveIndex),
              },
            ]
          : []
      }),
      most: {
        laneId: top.laneId,
        objectiveIndex: top.objectiveIndex,
        fromBattle: top.fromBattle,
        toBattle: top.toBattle,
      },
    }
  }
  // No objective reaches further: name what its teams play.
  return {
    lanes: lanes.flatMap(({ laneId, model }) => {
      const played = new Set(
        after
          .filter(
            (team) =>
              team.laneId === laneId && team.memberUnitIds.includes(unitId)
          )
          .flatMap((team) => team.objectiveIndexes)
      )
      const objectiveIndexes = model.objectives
        .map((objective) => objective.index)
        .filter((index) => played.has(index))
      return objectiveIndexes.length > 0 ? [{ laneId, objectiveIndexes }] : []
    }),
    most: null,
  }
}
