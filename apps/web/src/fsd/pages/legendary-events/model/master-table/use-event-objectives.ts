import { useMemo } from "react"

import {
  LEGENDARY_EVENT_LANE_IDS,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  ObjectiveIconModel,
} from "@/entities/legendary-event"

/** One objective of a lane as a cell shows it; `index` is its catalog index. */
export interface EventObjective {
  index: number
  label: string
  icon: ObjectiveIconModel | undefined
}

export type EventObjectives = Record<LegendaryEventLaneId, EventObjective[]>

/** Each selected event's objectives by event id and lane, in catalog order. Resolved once here, so
 *  the hundreds of cells that show them don't each look up labels. */
export function useEventObjectives(
  events: readonly LegendaryEvent[]
): Readonly<Record<string, EventObjectives>> {
  const objectiveLabel = useObjectiveLabel()
  return useMemo(() => {
    const laneObjectives = (
      event: LegendaryEvent,
      laneId: LegendaryEventLaneId
    ): EventObjective[] =>
      event[laneId].unitsRestrictions
        .toSorted((a, b) => a.index - b.index)
        .map((objective) => ({
          index: objective.index,
          ...objectiveLabel(objective),
        }))
    return Object.fromEntries(
      events.map((event) => [
        event.id,
        Object.fromEntries(
          LEGENDARY_EVENT_LANE_IDS.map((laneId) => [
            laneId,
            laneObjectives(event, laneId),
          ])
        ) as EventObjectives,
      ])
    )
  }, [events, objectiveLabel])
}
