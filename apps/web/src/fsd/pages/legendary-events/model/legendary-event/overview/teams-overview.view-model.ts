import {
  LEGENDARY_EVENT_LANE_IDS,
  buildLanePointsModel,
} from "@/entities/legendary-event"
import type {
  LaneProgressView,
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { laneTeams } from "@/features/legendary-event-plan"

import type { ClearEstimatesViewModel } from "../legendary-event-page.view-model"
import type { LanePotentialsViewModel } from "../lane-potential.view-model"
import { buildTeamCardViewModel, rosterMap } from "../teams/teams.view-model"
import type {
  TeamCardViewModel,
  TeamsSectionState,
} from "../teams/teams.view-model"

/** One lane's row of the Overview Teams overview. */
export interface LaneTeamsOverview {
  laneId: LegendaryEventLaneId
  /** Saved teams on the lane, incomplete ones included. */
  teamCount: number
  /** Teams still expected to clear: complete, with a depth (manual or estimated) and points left
   *  over battles 1..that depth. */
  stillToClear: number
  /** The roster's defeat-all potential depth; null while the potential is loading or
   *  unavailable. */
  rosterReach: number | null
}

export type TeamsOverviewViewModel =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "ready"; lanes: LaneTeamsOverview[] }

/** A team still has clears ahead of it this run. */
export function isStillToClear(
  card: Pick<TeamCardViewModel, "incomplete" | "displayedDepth" | "pointsLeft">
): boolean {
  return (
    !card.incomplete &&
    card.displayedDepth !== null &&
    card.displayedDepth > 0 &&
    (card.pointsLeft ?? 0) > 0
  )
}

/**
 * The Overview Teams overview (spec: the Overview tab summarises the event): per lane, how many
 * teams it has, how many of them are still expected to clear (the same depth and points-left the
 * team cards show) and how far the roster reaches. Hidden while signed out or when the plan
 * failed to load (the Teams tab shows that error); loading until the plan, the units and the
 * synced progress are in.
 */
export function buildTeamsOverview({
  event,
  state,
  run,
  estimates,
  progressByLane,
  potentials,
}: {
  event: LegendaryEvent
  state: TeamsSectionState
  run: LegendaryEventRun
  estimates: ClearEstimatesViewModel
  progressByLane:
    Partial<Record<LegendaryEventLaneId, LaneProgressView>> | undefined
  potentials: LanePotentialsViewModel | undefined
}): TeamsOverviewViewModel {
  if (state.kind === "hidden" || state.kind === "error")
    return { kind: "hidden" }
  if (state.kind === "loading") return { kind: "loading" }
  const rosterById = state.roster ? rosterMap(state.roster) : undefined
  return {
    kind: "ready",
    lanes: LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
      const lane = event[laneId]
      const model = buildLanePointsModel(lane)
      const teams = laneTeams(state.plan, laneId)
      const estimateTeam =
        estimates.kind === "ready" ? estimates.byLane[laneId].team : undefined
      const cards = teams.map((team) =>
        buildTeamCardViewModel(
          team,
          lane,
          state.units,
          state.roster,
          run,
          estimateTeam,
          null,
          rosterById,
          progressByLane?.[laneId],
          model
        )
      )
      const potential = potentials?.[laneId]
      return {
        laneId,
        teamCount: teams.length,
        stillToClear: cards.filter(isStillToClear).length,
        rosterReach:
          potential?.kind === "ready"
            ? potential.potential.defeatAllDepth
            : null,
      }
    }),
  }
}
