import { useRef } from "react"

import { useTeamDisplayName } from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { TeamEditorDialog, laneTeams } from "@/features/legendary-event-plan"
import type { PickerEstimates } from "@/features/legendary-event-plan"

import { useOpenTeamEditor } from "../../../model/legendary-event/teams/team-editor-launcher"
import type { TeamEditorLauncher } from "../../../model/legendary-event/teams/team-editor-launcher"
import type { TeamsViewModel } from "./teams-section"
import { cappedClears } from "../../../model/legendary-event/teams/clears-cap"
import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"

/**
 * The event page's single team editor (design D4), mounted once beside the tabs so the Teams
 * section and the lane and Overview leaderboards open the same instance through `launcher`. It
 * renders only while the plan is ready; a suggestion's rank is reported with the first team saved
 * from it, and a team saved after that with Save and add another counts as a new one.
 */
export function TeamEditorHost({
  event,
  teams,
  launcher,
  onlyUnlocked,
  potentials,
}: {
  event: Pick<LegendaryEvent, LegendaryEventLaneId>
  /** Each lane's roster potential: a unit's Clears ~n never passes it (LE audit 4, N6). */
  potentials?: LanePotentialsViewModel
  teams: TeamsViewModel
  launcher: TeamEditorLauncher
  onlyUnlocked: boolean
}) {
  const editor = useOpenTeamEditor(launcher)
  // The editor (by mount key) whose suggestion was already saved once.
  const suggestionSavedFor = useRef<number | null>(null)
  const displayName = useTeamDisplayName()
  const { state, run, actions, estimates } = teams
  if (state.kind !== "ready" || !editor) return null
  const { laneId } = editor
  const estimator =
    estimates.kind === "ready" ? estimates.byLane[laneId] : undefined
  const estimateTeam = estimator?.team
  const potential = potentials?.[laneId]
  const cap =
    potential?.kind === "ready" ? potential.potential.defeatAllDepth : null
  const pickerEstimates: PickerEstimates | undefined =
    estimates.kind === "pending"
      ? "pending"
      : estimator && {
          clearsOf: (unitId) =>
            cappedClears(estimator.unit(unitId)?.depth ?? null, cap),
          config: estimator.inputs?.config,
        }
  const savedTeams = laneTeams(state.plan, laneId)

  return (
    <TeamEditorDialog
      estimateTeam={estimateTeam}
      estimates={pickerEstimates}
      goalLines={teams.goals.goalLines}
      goalsPreview={teams.goals.pickerPreview(laneId)}
      initialMemberUnitIds={editor.memberUnitIds}
      initialReserveUnitId={editor.reserveUnitId}
      initialObjectives={editor.objectiveIndexes}
      key={editor.key}
      lane={event[laneId]}
      laneId={laneId}
      onOpenChange={(open) => {
        if (!open) launcher.closeTeamEditor()
      }}
      onSubmit={async (draft, shown) => {
        if (editor.team) return actions.updateTeam(editor.team, draft, shown)
        const rank =
          suggestionSavedFor.current === editor.key
            ? undefined
            : editor.suggestionRank
        const outcome = await actions.createTeam(
          laneId,
          draft,
          shown,
          rank === undefined
            ? undefined
            : { source: "suggestion", suggestionRank: rank }
        )
        if (outcome === "saved") suggestionSavedFor.current = editor.key
        return outcome
      }}
      onlyUnlockedDefault={onlyUnlocked}
      open
      progress={teams.progressByLane?.[laneId]}
      roster={state.roster}
      run={run}
      team={editor.team}
      teamName={
        editor.team
          ? displayName(editor.team, event[laneId], savedTeams)
          : undefined
      }
      teamNumber={savedTeams.length + 1}
      units={state.units}
    />
  )
}
