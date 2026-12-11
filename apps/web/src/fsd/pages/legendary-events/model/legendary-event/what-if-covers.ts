import { useMemo } from "react"

import { LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import { coverTokens } from "@/features/legendary-event-tokens"
import type {
  WhatIfCells,
  WhatIfTokens,
} from "@/features/legendary-event-tokens"
import {
  laneTeams,
  MAX_SUGGESTIONS_SHOWN,
} from "@/features/legendary-event-plan"

import { useLaneSuggestionStates } from "./teams/lane-suggestions"
import type { LaneSuggestionsInput } from "./teams/lane-suggestions"

/** What the what-if token count reads: the page's Teams data, as Suggest teams reads it. */
export type WhatIfCoverSource = LaneSuggestionsInput & {
  event: LegendaryEvent | undefined
  nameOf: (unit: LegendaryEventUnit) => string
}

/** The lanes with a ticked cell. */
function tickedLanes(cells: WhatIfCells): LegendaryEventLaneId[] {
  return LEGENDARY_EVENT_LANE_IDS.filter((laneId) =>
    [...cells].some((key) => key.startsWith(`${laneId}:`))
  )
}

/** A stand-in while the event loads: no suggestions are worked out for it. */
const NO_EVENT = {} as LegendaryEvent

/**
 * The what-if token count (feedback Dec 10): each ticked battle takes the fewest teams that meet
 * its ticked objectives, from the lane's saved teams and then its default Suggest teams proposals
 * (built from the roster for the objectives no saved team covers), and one token for each ticked
 * objective none of them meets. Suggestions are worked out only for lanes with a tick.
 */
export function useWhatIfTokens(
  cells: WhatIfCells,
  source: WhatIfCoverSource
): WhatIfTokens {
  const { event, nameOf, ...input } = source
  const lanes = event ? tickedLanes(cells) : []
  const suggestions = useLaneSuggestionStates(
    event ?? NO_EVENT,
    lanes,
    input,
    nameOf
  )
  const { state } = input
  return useMemo(() => {
    // Worked out for every lane up front (three small lists), so the counter only reads them.
    const covers = new Map(
      LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
        const saved =
          state.kind === "ready"
            ? laneTeams(state.plan, laneId).map((team) => team.objectiveIndexes)
            : []
        const lane = suggestions[laneId]
        const suggested =
          lane.kind === "ready"
            ? lane.suggestions
                .slice(0, MAX_SUGGESTIONS_SHOWN)
                .map((suggestion) => suggestion.coveredObjectiveIndexes)
            : []
        // Objective indexes are 0-based; the cells count defeat-all as 0.
        const ids: ReadonlySet<number>[] = [...saved, ...suggested].map(
          (indexes) => new Set(indexes.map((index) => index + 1))
        )
        return [laneId, ids] as const
      })
    )
    const counter: WhatIfTokens = (laneId, _battleIndex, objectiveIds) =>
      coverTokens(objectiveIds, covers.get(laneId) ?? [])
    return counter
  }, [state, suggestions])
}
