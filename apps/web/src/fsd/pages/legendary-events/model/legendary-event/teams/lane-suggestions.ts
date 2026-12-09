import { useMemo } from "react"

import {
  buildLanePointsModel,
  LEGENDARY_EVENT_LANE_IDS,
} from "@/entities/legendary-event"
import type {
  LaneProgressView,
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventRun,
  LegendaryEventUnit,
} from "@/entities/legendary-event"
import {
  buildTeamSuggestionsState,
  DEFAULT_SUGGESTION_TOGGLES,
  laneTeams,
  MAX_SUGGESTIONS_SHOWN,
} from "@/features/legendary-event-plan"
import type { TeamSuggestionsState } from "@/features/legendary-event-plan"

import { laneEstimateInputs } from "../legendary-event-page.view-model"
import type { ClearEstimatesViewModel } from "../legendary-event-page.view-model"
import type { TeamsSectionState } from "./teams.view-model"

/** What every lane's default suggestions read: the page's Teams data. */
export interface LaneSuggestionsInput {
  eventId: string
  state: TeamsSectionState
  run: LegendaryEventRun
  estimates: ClearEstimatesViewModel
  progressByLane:
    Partial<Record<LegendaryEventLaneId, LaneProgressView>> | undefined
  goalUnitIds: ReadonlySet<string>
}

const NO_UNITS: readonly LegendaryEventUnit[] = []

const NOT_SHOWN: TeamSuggestionsState = { kind: "loading" }

/**
 * Each shown lane's Suggest teams proposals with the dialog's default toggles, worked out once for
 * the page: the Suggest teams button counts them and the board's "No team" mark only shows on an
 * objective a proposal covers (feedback Dec 9), so the two always agree. A lane that isn't shown
 * is not worked out (it reads as loading).
 */
export function useLaneSuggestionStates(
  event: LegendaryEvent,
  laneIds: readonly LegendaryEventLaneId[],
  input: LaneSuggestionsInput,
  nameOf: (unit: LegendaryEventUnit) => string
): Record<LegendaryEventLaneId, TeamSuggestionsState> {
  const { eventId, state, run, estimates, progressByLane, goalUnitIds } = input
  const shownKey = laneIds.join(",")
  return useMemo(
    () =>
      Object.fromEntries(
        LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
          if (!shownKey.split(",").includes(laneId)) return [laneId, NOT_SHOWN]
          const lane = event[laneId]
          const estimateInputs = laneEstimateInputs(estimates, laneId)
          return [
            laneId,
            buildTeamSuggestionsState(
              {
                eventId,
                laneId,
                lane,
                units: state.kind === "ready" ? state.units : NO_UNITS,
                teams:
                  state.kind === "ready" ? laneTeams(state.plan, laneId) : [],
                run,
                model: buildLanePointsModel(lane),
                progress: progressByLane?.[laneId],
                // Nothing to count until the section's data is ready.
                estimates: state.kind === "ready" ? estimateInputs : undefined,
                goalUnitIds,
              },
              DEFAULT_SUGGESTION_TOGGLES,
              nameOf
            ),
          ]
        })
      ) as Record<LegendaryEventLaneId, TeamSuggestionsState>,
    [
      event,
      shownKey,
      eventId,
      state,
      run,
      estimates,
      progressByLane,
      goalUnitIds,
      nameOf,
    ]
  )
}

/** How many proposals Suggest teams opens with, capped at what it lists; null while they load or
 *  when estimates are unavailable. */
export function suggestionCount(state: TeamSuggestionsState): number | null {
  return state.kind === "ready"
    ? Math.min(state.suggestions.length, MAX_SUGGESTIONS_SHOWN)
    : null
}

/** The objectives some default proposal covers: where the board may mark "No team". Empty while
 *  the proposals load or when estimates are unavailable, so no mark shows then. */
export function suggestedObjectives(
  state: TeamSuggestionsState
): ReadonlySet<number> {
  if (state.kind !== "ready") return new Set()
  return new Set(
    state.suggestions
      .slice(0, MAX_SUGGESTIONS_SHOWN)
      .flatMap((suggestion) => suggestion.coveredObjectiveIndexes)
  )
}
