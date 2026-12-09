import { LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"

/** The Event board lanes whose unit lists are collapsed, in lane order (REQ-176: "minimize all the
 *  characters listed in an LRE track"). */
export type CollapsedLanes = readonly LegendaryEventLaneId[]

const NONE: CollapsedLanes = []

/** The stored collapsed lanes: the known lane ids it lists, in lane order; none for anything else
 *  (unset, or a value a different build wrote). */
export function parseCollapsedLanes(stored: unknown): CollapsedLanes {
  if (!Array.isArray(stored)) return NONE
  const lanes = LEGENDARY_EVENT_LANE_IDS.filter((laneId) =>
    stored.includes(laneId)
  )
  return lanes.length === 0 ? NONE : lanes
}

/** Collapses an expanded lane, or expands a collapsed one. */
export function toggleCollapsedLane(
  collapsed: CollapsedLanes,
  laneId: LegendaryEventLaneId
): CollapsedLanes {
  return collapsed.includes(laneId)
    ? collapsed.filter((entry) => entry !== laneId)
    : LEGENDARY_EVENT_LANE_IDS.filter(
        (entry) => entry === laneId || collapsed.includes(entry)
      )
}

/** Expands a lane (picking one of its objectives shows the units that fit). */
export function expandLane(
  collapsed: CollapsedLanes,
  laneId: LegendaryEventLaneId
): CollapsedLanes {
  return collapsed.includes(laneId)
    ? collapsed.filter((entry) => entry !== laneId)
    : collapsed
}

/** How many of a column's units the board leaves out: all of them while the lane is collapsed,
 *  those past the best `shown` until it is expanded, none once expanded. */
export function hiddenUnitCount(
  units: number,
  collapsed: boolean,
  showAll: boolean,
  shown: number
): number {
  if (collapsed) return units
  return showAll ? 0 : Math.max(0, units - shown)
}
