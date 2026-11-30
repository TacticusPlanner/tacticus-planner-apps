import { useCallback, useMemo } from "react"

import { LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import {
  readPreference,
  storedPreference,
  usePersistedSelection,
} from "@/shared/lib"

import {
  isVisibleLanesValue,
  parseVisibleLanes,
  serializeVisibleLanes,
} from "./event-board.view-model"

const LEADERBOARD_LANES_KEY = storedPreference(
  "legendaryEvents",
  "leaderboardLanes"
)
const ALL_LANES = serializeVisibleLanes(LEGENDARY_EVENT_LANE_IDS)

/** The Eligibility leaderboard's own lane selection (every lane by default), apart from the page's
 *  lane switches and remembered per browser. The last lane cannot be turned off. */
export function useLeaderboardLanes(): {
  laneIds: readonly LegendaryEventLaneId[]
  onToggle: (laneId: LegendaryEventLaneId, shown: boolean) => void
} {
  const [raw, setRaw] = usePersistedSelection(
    LEADERBOARD_LANES_KEY,
    isVisibleLanesValue,
    ALL_LANES
  )
  const laneIds = useMemo(() => parseVisibleLanes(raw), [raw])
  const onToggle = useCallback(
    (laneId: LegendaryEventLaneId, shown: boolean) => {
      // From what is stored, not the rendered lanes: a toggle runs in a transition, so a second
      // toggle can come before the first one's render.
      const stored = readPreference(LEADERBOARD_LANES_KEY)
      const current = parseVisibleLanes(
        isVisibleLanesValue(stored) ? stored : ALL_LANES
      )
      const next = LEGENDARY_EVENT_LANE_IDS.filter((id) =>
        id === laneId ? shown : current.includes(id)
      )
      if (next.length > 0) setRaw(serializeVisibleLanes(next))
    },
    [setRaw]
  )
  return { laneIds, onToggle }
}
