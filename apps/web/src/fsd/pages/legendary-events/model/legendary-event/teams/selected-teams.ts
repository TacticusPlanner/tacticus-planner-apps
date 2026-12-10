import { MAX_TEAMS_PER_LANE } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { laneTeams } from "@/features/legendary-event-plan"
import type { TeamSuggestionsState } from "@/features/legendary-event-plan"

import { laneEstimateInputs } from "../legendary-event-page.view-model"
import type { ClearEstimatesViewModel } from "../legendary-event-page.view-model"
import { suggestionCount } from "./lane-suggestions"
import type { TeamsSectionState } from "./teams.view-model"

/** What the Selected teams heading can do on one shown lane (feedback Dec 10: the actions sit in
 *  the section's heading and ask for the lane when more than one is shown). */
export interface LaneTeamAction {
  laneId: LegendaryEventLaneId
  /** Teams saved on the lane. */
  teamCount: number
  /** Below MAX_TEAMS_PER_LANE: the API refuses one more. */
  canCreate: boolean
  /** Suggest teams needs the lane's clear estimates. */
  canSuggest: boolean
  /** The proposals Suggest teams opens with; null while they load. */
  suggestions: number | null
}

export function laneTeamActions(
  laneIds: readonly LegendaryEventLaneId[],
  state: TeamsSectionState,
  estimates: ClearEstimatesViewModel,
  suggestions: Partial<Record<LegendaryEventLaneId, TeamSuggestionsState>>
): LaneTeamAction[] {
  return laneIds.map((laneId) => {
    const teamCount =
      state.kind === "ready" ? laneTeams(state.plan, laneId).length : 0
    const laneSuggestions = suggestions[laneId]
    return {
      laneId,
      teamCount,
      canCreate: teamCount < MAX_TEAMS_PER_LANE,
      canSuggest: laneEstimateInputs(estimates, laneId) !== undefined,
      suggestions: laneSuggestions ? suggestionCount(laneSuggestions) : null,
    }
  })
}

/** The heading's Suggest teams count: every shown lane's proposals, null until one is known. */
export function totalSuggestions(
  lanes: readonly LaneTeamAction[]
): number | null {
  const known = lanes.flatMap((lane) =>
    lane.suggestions === null ? [] : [lane.suggestions]
  )
  return known.length === 0
    ? null
    : known.reduce((sum, count) => sum + count, 0)
}
