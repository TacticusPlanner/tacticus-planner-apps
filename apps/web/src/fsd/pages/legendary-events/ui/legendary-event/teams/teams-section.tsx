import { useId, useMemo, useState } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Plus } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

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
} from "@/features/legendary-event-plan"
import type {
  LegendaryEventPlanActions,
  PickerGoalsPreview,
  TeamSuggestionsSource,
} from "@/features/legendary-event-plan"
import { ConfirmationDialog, ErrorAlert } from "@/shared/ui"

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
  rosterMap,
} from "../../../model/legendary-event/teams/teams.view-model"
import {
  holdOrder,
  sortTeamCards,
} from "../../../model/legendary-event/teams/team-sort"
import type { TeamSort } from "../../../model/legendary-event/teams/team-sort"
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
  | "setDepth"
  | "restoreEstimate"
  | "pending"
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
 * One lane's card in the Selected teams section (design D5, D6; feedback Dec 10: its own card
 * under the board, the actions in the section's heading): one card per team in the section's sort
 * (Run order by default: the order the token plan plays them), Create team in the empty state, the
 * lane's Suggest teams dialog (opened from the heading) and delete confirmation. The stored order
 * stays as the ties' order; there is no manual reordering. Create team, Edit and Use this team
 * open the page's single editor through `editor` (design D4). A suggestion opens the editor as a
 * new team; cancelling it returns to the suggestions.
 */
export function TeamsSection({
  laneId,
  lane,
  teams,
  editor,
  runOrder,
  sort,
  sortVersion,
  suggestKey,
  onSuggestClose,
  className,
}: {
  laneId: LegendaryEventLaneId
  lane: LegendaryEventLane
  teams: TeamsViewModel
  /** The section's sort, for every lane. */
  sort: TeamSort
  /** Counts the sort's changes (picking a sort again included): a change releases a held order. */
  sortVersion: number
  /** The open Suggest teams dialog's mount key, null when closed: a fresh mount resets its
   *  toggles. Opened from the section's heading. */
  suggestKey: number | null
  onSuggestClose: () => void
  className?: string
  /** Each played team's first token in the token plan; undefined while the plan is not ready
   *  (Run order then keeps the stored order). */
  runOrder?: ReadonlyMap<string, number>
  /** The page's team editor. */
  editor: TeamEditorLauncher
}) {
  const { t } = useTranslation("legendaryEvents")
  const [deleting, setDeleting] = useState<LegendaryEventTeam | null>(null)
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

  // What Suggest teams reads (its default proposals are worked out once for the page, so the
  // board's "No team" marks and the heading's count agree with it).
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
  const unsorted = useMemo(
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
  const sorted = useMemo(
    () => sortTeamCards(unsorted, sort, runOrder, lane.battleIds.length),
    [unsorted, sort, runOrder, lane.battleIds.length]
  )
  // A depth edit changes what every sort reads (the depth, the points, the token plan), so the
  // lane holds its order from the first edit until the sort or its teams change: the card being
  // edited never jumps away under its stepper.
  const [held, setHeld] = useState<{
    sortVersion: number
    ids: readonly string[]
  } | null>(null)
  const holding = held?.sortVersion === sortVersion
  const cards = (holding ? holdOrder(sorted, held.ids) : null) ?? sorted
  const holdCurrentOrder = () => {
    if (holding && holdOrder(sorted, held.ids)) return
    setHeld({ sortVersion, ids: cards.map((card) => card.id) })
  }

  if (state.kind === "hidden") return null

  const openEditor = (team?: LegendaryEventTeam) =>
    editor.openTeamEditor({ laneId, team })
  const acceptSuggestion = (suggestion: TeamSuggestion, rank: number) =>
    editor.openTeamEditor({
      laneId,
      memberUnitIds: suggestion.memberUnitIds,
      reserveUnitId: suggestion.reserveUnitId,
      objectiveIndexes: suggestion.objectiveIndexes,
      suggestionRank: rank,
    })
  const lastRunOf = (teamId: string) =>
    teamLastRunClearedBattle(teams.lastRunClears, teamId, laneId)
  const cardActions = (card: TeamCardViewModel): TeamCardActions => ({
    onEdit: () => openEditor(card.team),
    onDelete: () => setDeleting(card.team),
    onDepthChange: (depth, shown) => {
      holdCurrentOrder()
      void actions.setDepth(card.team, depth, shown)
    },
    onUseEstimate: (estimate) => {
      holdCurrentOrder()
      void actions.restoreEstimate(card.team, estimate)
    },
  })

  return (
    <Card
      aria-labelledby={titleId}
      className={cn(
        "min-w-0 scroll-mt-[calc(var(--mobile-sticky-top)+var(--le-tabs-h,3.625rem)+var(--le-lanes-h,3rem)+0.5rem)] gap-3 py-3 md:scroll-mt-4",
        className
      )}
      data-lane={laneId}
      data-testid="legendary-event-teams"
      role="region"
    >
      <CardHeader className="flex min-w-0 flex-row flex-wrap items-center gap-x-2 gap-y-1 px-3">
        <CardTitle>
          <h3 id={titleId}>{t(`lanes.${laneId}`)}</h3>
        </CardTitle>
        {state.kind === "ready" && cards.length > 0 ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {t("teams.laneCount", { count: cards.length })}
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
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3 px-3">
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
              data-testid="legendary-event-add-team-empty"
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
            {cards.map((card) => (
              <TeamCard
                actions={cardActions(card)}
                card={card}
                key={card.id}
                lane={lane}
                lastRunClearedBattle={lastRunOf(card.id)}
              />
            ))}
          </ul>
        ) : null}

        {state.kind === "ready" && suggestKey !== null ? (
          <TeamSuggestionsDialog
            footer={
              <Link
                className="inline-flex min-h-11 items-center self-start text-sm text-primary underline-offset-4 hover:underline pointer-fine:min-h-0"
                data-testid="team-suggestions-plan-wizard"
                to={`/legendary-events/${teams.eventId}/plan/edit?from=suggestions`}
              >
                {t("planWizard.openFromSuggestions")}
              </Link>
            }
            goalLines={teams.goals.goalLines}
            key={suggestKey}
            onClose={onSuggestClose}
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
      </CardContent>
    </Card>
  )
}
