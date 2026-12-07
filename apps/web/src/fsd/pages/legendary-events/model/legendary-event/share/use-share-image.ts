import { useMemo } from "react"

import { useTeamDisplayName } from "@/entities/legendary-event"
import type { LegendaryEvent } from "@/entities/legendary-event"

import type { ProgressGridViewModel } from "../legendary-event-page.view-model"
import type { TeamsViewModel } from "../../../ui/legendary-event/teams/teams-section"
import { buildShareImage } from "./share-image.view-model"
import type { ShareImageViewModel } from "./share-image.view-model"

/** The share image's data from the event page's synced progress and Teams section. */
export function useShareImage({
  event,
  progressGrid,
  teams,
}: {
  event: LegendaryEvent
  progressGrid: ProgressGridViewModel
  teams: Pick<TeamsViewModel, "state" | "run" | "estimates">
}): ShareImageViewModel {
  const displayName = useTeamDisplayName()
  const { state, run, estimates } = teams
  return useMemo(
    () =>
      buildShareImage({
        progressByLane:
          progressGrid.kind === "ready" ? progressGrid.lanes : undefined,
        teams:
          state.kind === "ready"
            ? {
                plan: state.plan,
                roster: state.roster,
                run,
                estimateTeam:
                  estimates.kind === "ready"
                    ? (laneId, memberUnitIds) =>
                        estimates.byLane[laneId].team(memberUnitIds)
                    : undefined,
                nameOf: (team, laneTeams) =>
                  displayName(team, event[team.laneId], laneTeams),
              }
            : undefined,
      }),
    [progressGrid, state, run, estimates, displayName, event]
  )
}
