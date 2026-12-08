import { useCallback, useId, useMemo, useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Plus, Sparkles } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import {
  buildLanePointsModel,
  MAX_TEAMS_PER_LANE,
  useTeamDisplayName,
} from "@/entities/legendary-event"
import type {
  LaneProgressView,
  LegendaryEventLane,
  LegendaryEventLaneId,
  LegendaryEventRun,
  LegendaryEventTeam,
  LegendaryEventUnit,
  TeamSuggestion,
} from "@/entities/legendary-event"
import {
  TeamSuggestionsDialog,
  laneTeams,
  useTeamSuggestionCount,
} from "@/features/legendary-event-plan"
import type {
  LegendaryEventPlanActions,
  PickerGoalsPreview,
  TeamSuggestionsSource,
} from "@/features/legendary-event-plan"
import { ConfirmationDialog, ErrorAlert, SortableList } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { laneEstimateInputs } from "../../../model/legendary-event/legendary-event-page.view-model"
import type { ClearEstimatesViewModel } from "../../../model/legendary-event/legendary-event-page.view-model"
import { teamLastRunClearedBattle } from "../../../model/legendary-event/overview/last-run.view-model"
import type { LastRunClears } from "../../../model/legendary-event/overview/last-run.view-model"

import { TeamCard } from "./team-card"
import type { TeamCardActions } from "./team-card"
import { useTeamEditorSuggestionOpen } from "../../../model/legendary-event/teams/team-editor-launcher"
import type { TeamEditorLauncher } from "../../../model/legendary-event/teams/team-editor-launcher"
import { TeamsEmptyState } from "./teams-empty-state"
import {
  buildTeamCardViewModel,
  moveTargets,
  rosterMap,
} from "../../../model/legendary-event/teams/teams.view-model"
import type {
  TeamCardViewModel,
  TeamPowerSource,
  TeamsSectionState,
} from "../../../model/legendary-event/teams/teams.view-model"

const NO_UNITS: readonly LegendaryEventUnit[] = []

type TeamsActions = Pick<
  LegendaryEventPlanActions,
  | "createTeam"
  | "updateTeam"
  | "deleteTeam"
  | "reorderLane"
  | "setDepth"
  | "restoreEstimate"
>

/** The Teams section's goal integration (Stage 6): badges, Prefer units with goals and the
 *  picker's Goals Preview. */
interface TeamsGoalsViewModel {
  goalLines: (unitId: string) => readonly string[]
  goalUnitIds: ReadonlySet<string>
  pickerPreview: (laneId: LegendaryEventLaneId) => PickerGoalsPreview
}

/** The page's Teams data (design D2): the section state, the current run, the plan actions and
 *  the clear estimates, plus what Suggest teams reads (Stage 6). */
export interface TeamsViewModel {
  eventId: string
  state: TeamsSectionState
  run: LegendaryEventRun
  actions: TeamsActions
  estimates: ClearEstimatesViewModel
  /** The power data the cards' Team power reads. */
  unitPower: TeamPowerSource
  /** Synced progress per lane; undefined while it loads or failed (nothing counts as cleared). */
  progressByLane:
    Partial<Record<LegendaryEventLaneId, LaneProgressView>> | undefined
  goals: TeamsGoalsViewModel
  /** Each previous-run team's cleared battle (the card's last-run line); undefined while the run
   *  records load or when their read failed (no line). */
  lastRunClears: LastRunClears
}

/**
 * A lane's Teams section (design D5, D6), under its Event board column's unit table: one
 * card per team in stored order, an explicit Add team button, Suggest teams (also in the empty
 * state), delete confirmation, and reorder — drag on desktop, Move up / Move down in the card
 * menu on mobile. Add team, Edit and Use this team open the page's single editor through
 * `editor` (design D4). A suggestion opens the editor as a new team; cancelling it returns to the
 * suggestions.
 */
export function TeamsSection({
  laneId,
  lane,
  teams,
  isMobile,
  editor,
}: {
  laneId: LegendaryEventLaneId
  lane: LegendaryEventLane
  teams: TeamsViewModel
  isMobile: boolean
  /** The page's team editor. */
  editor: TeamEditorLauncher
}) {
  const { t } = useTranslation("legendaryEvents")
  const [suggestCount, setSuggestCount] = useState(0)
  const [deleting, setDeleting] = useState<LegendaryEventTeam | null>(null)
  // The open Suggest teams dialog's mount key (null when closed): a fresh mount resets its toggles.
  const [suggesting, setSuggesting] = useState<number | null>(null)
  const suggestReasonId = useId()
  // The suggestions dialog steps aside while a suggestion is open in the editor.
  const suggestionEditorOpen = useTeamEditorSuggestionOpen(editor)
  const titleId = useId()
  const { state, run, actions, estimates, unitPower } = teams
  const estimateTeam =
    estimates.kind === "ready" ? estimates.byLane[laneId].team : undefined
  const estimateInputs = laneEstimateInputs(estimates, laneId)
  const model = useMemo(() => buildLanePointsModel(lane), [lane])
  const savedTeams = useMemo(
    () => (state.kind === "ready" ? laneTeams(state.plan, laneId) : []),
    [state, laneId]
  )

  // A lane holds at most MAX_TEAMS_PER_LANE teams (the API refuses one more).
  const laneFull = savedTeams.length >= MAX_TEAMS_PER_LANE

  // What Suggest teams reads; the button shows how many proposals the dialog opens with.
  const unitName = useUnitName()
  const nameOfUnit = useCallback(
    (unit: { id: string }) => unitName("Character", unit.id),
    [unitName]
  )
  const suggestionsSource: TeamSuggestionsSource = useMemo(
    () => ({
      eventId: teams.eventId,
      laneId,
      lane,
      units: state.kind === "ready" ? state.units : NO_UNITS,
      teams: savedTeams,
      run,
      model,
      progress: teams.progressByLane?.[laneId],
      // Nothing to count until the section's data is ready.
      estimates: state.kind === "ready" ? estimateInputs : undefined,
      goalUnitIds: teams.goals.goalUnitIds,
    }),
    [
      teams.eventId,
      laneId,
      lane,
      state,
      savedTeams,
      run,
      model,
      teams.progressByLane,
      estimateInputs,
      teams.goals.goalUnitIds,
    ]
  )
  const suggestionCount = useTeamSuggestionCount(suggestionsSource, nameOfUnit)

  const displayName = useTeamDisplayName()
  const nameOf = (team: LegendaryEventTeam) =>
    displayName(team, lane, savedTeams)
  const rosterById = useMemo(
    () =>
      state.kind === "ready" && state.roster
        ? rosterMap(state.roster)
        : undefined,
    [state]
  )
  const cards = useMemo(
    () =>
      state.kind === "ready"
        ? savedTeams.map((team) => ({
            ...buildTeamCardViewModel(
              team,
              lane,
              state.units,
              state.roster,
              run,
              estimateTeam,
              unitPower,
              rosterById,
              teams.progressByLane?.[laneId],
              model
            ),
            // Display only (spec: a team shows a readable name): the stored name stays as is.
            name: displayName(team, lane, savedTeams),
          }))
        : [],
    [
      state,
      savedTeams,
      lane,
      run,
      estimateTeam,
      unitPower,
      rosterById,
      teams.progressByLane,
      laneId,
      model,
      displayName,
    ]
  )

  if (state.kind === "hidden") return null

  const openEditor = (team?: LegendaryEventTeam) =>
    editor.openTeamEditor({ laneId, team })
  const openSuggestions = () => {
    setSuggesting(suggestCount)
    setSuggestCount((count) => count + 1)
  }
  const acceptSuggestion = (suggestion: TeamSuggestion, rank: number) =>
    editor.openTeamEditor({
      laneId,
      memberUnitIds: suggestion.memberUnitIds,
      reserveUnitId: suggestion.reserveUnitId,
      objectiveIndexes: suggestion.objectiveIndexes,
      suggestionRank: rank,
    })
  const suggestButton = (testId: string) => (
    <Button
      aria-describedby={
        estimateInputs === undefined ? suggestReasonId : undefined
      }
      aria-label={
        suggestionCount === null
          ? undefined
          : t("suggestions.buttonWithCount", { count: suggestionCount })
      }
      data-testid={testId}
      disabled={estimateInputs === undefined}
      onClick={openSuggestions}
      variant="outline"
    >
      <Sparkles />
      {t("suggestions.button")}
      {/* No badge at 0: a "0" reads as an error (audit T5); the label still says it. */}
      {suggestionCount === null || suggestionCount === 0 ? null : (
        <Badge
          aria-hidden
          className="min-w-5 px-1.5 tabular-nums"
          data-testid="legendary-event-suggest-teams-count"
        >
          {suggestionCount}
        </Badge>
      )}
    </Button>
  )
  const ids = cards.map((card) => card.id)
  const lastRunOf = (teamId: string) =>
    teamLastRunClearedBattle(teams.lastRunClears, teamId, laneId)
  const cardActions = (card: TeamCardViewModel): TeamCardActions => {
    const { up, down } = moveTargets(ids, card.id)
    return {
      onEdit: () => openEditor(card.team),
      onDelete: () => setDeleting(card.team),
      onDepthChange: (depth, shown) =>
        void actions.setDepth(card.team, depth, shown),
      onUseEstimate: (estimate) =>
        void actions.restoreEstimate(card.team, estimate),
      onMoveUp:
        isMobile && up ? () => void actions.reorderLane(laneId, up) : null,
      onMoveDown:
        isMobile && down ? () => void actions.reorderLane(laneId, down) : null,
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-w-0 scroll-mt-[calc(var(--mobile-header-height)+6.25rem)] flex-col gap-3 md:scroll-mt-4"
      data-lane={laneId}
      data-testid="legendary-event-teams"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold" id={titleId}>
          {t("teams.title")}
        </h4>
        {state.kind === "ready" ? (
          <div className="flex flex-wrap items-center gap-2">
            {estimateInputs === undefined ? (
              <span
                className="text-xs text-muted-foreground"
                id={suggestReasonId}
              >
                {t("suggestions.needsEstimates")}
              </span>
            ) : null}
            {laneFull ? (
              <span
                className="text-xs text-muted-foreground"
                data-testid="legendary-event-lane-full"
              >
                {t("teams.laneFull", { max: MAX_TEAMS_PER_LANE })}
              </span>
            ) : null}
            {suggestButton("legendary-event-suggest-teams")}
            {/* An empty lane offers Create team in its empty state instead (audit E9). */}
            {cards.length > 0 ? (
              <Button
                data-testid="legendary-event-add-team"
                disabled={laneFull}
                onClick={() => openEditor()}
              >
                <Plus />
                {t("teams.add")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {state.kind === "loading" ? (
        <div data-testid="legendary-event-teams-loading">
          <span className="sr-only">{t("teams.loading")}</span>
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : null}

      {state.kind === "error" ? (
        <ErrorAlert
          onRetry={state.retry}
          retryLabel={t("teams.retry")}
          testId="legendary-event-teams-error"
        >
          {t("teams.loadError")}
        </ErrorAlert>
      ) : null}

      {state.kind === "ready" && cards.length === 0 ? (
        <TeamsEmptyState laneId={laneId}>
          <Button
            data-testid="legendary-event-add-team"
            onClick={() => openEditor()}
            variant="outline"
          >
            <Plus />
            {t("teams.add")}
          </Button>
        </TeamsEmptyState>
      ) : null}

      {state.kind === "ready" && cards.length > 0 ? (
        <ul className="flex min-w-0 flex-col gap-3" data-testid="team-list">
          {isMobile ? (
            cards.map((card) => (
              <TeamCard
                actions={cardActions(card)}
                card={card}
                key={card.id}
                lane={lane}
                lastRunClearedBattle={lastRunOf(card.id)}
              />
            ))
          ) : (
            <SortableList
              getId={(card) => card.id}
              getLabel={(id) =>
                cards.find((card) => card.id === id)?.name ?? ""
              }
              items={cards}
              onReorder={(orderedIds) =>
                void actions.reorderLane(laneId, orderedIds)
              }
              renderItem={(card, sortable) => (
                <TeamCard
                  actions={cardActions(card)}
                  card={card}
                  lane={lane}
                  lastRunClearedBattle={lastRunOf(card.id)}
                  sortable={sortable}
                />
              )}
            />
          )}
        </ul>
      ) : null}

      {state.kind === "ready" && suggesting !== null ? (
        <TeamSuggestionsDialog
          footer={
            <Link
              className="self-start text-sm text-primary underline-offset-4 hover:underline"
              data-testid="team-suggestions-plan-wizard"
              to={`/legendary-events/${teams.eventId}/plan/edit?from=suggestions`}
            >
              {t("planWizard.openFromSuggestions")}
            </Link>
          }
          goalLines={teams.goals.goalLines}
          key={suggesting}
          onClose={() => setSuggesting(null)}
          onUseSuggestion={acceptSuggestion}
          open={!suggestionEditorOpen}
          source={suggestionsSource}
        />
      ) : null}

      <ConfirmationDialog
        cancelLabel={t("teams.deleteConfirm.cancel")}
        confirmLabel={t("teams.deleteConfirm.confirm")}
        description={t("teams.deleteConfirm.description")}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void actions.deleteTeam(deleting, nameOf(deleting))
          setDeleting(null)
        }}
        open={deleting !== null}
        title={t("teams.deleteConfirm.title", {
          name: deleting ? nameOf(deleting) : "",
        })}
      />
    </section>
  )
}
