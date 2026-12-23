import { useCallback, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { toast } from "@workspace/ui/lib/toast"
import { cn } from "@workspace/ui/lib/utils"

import {
  EventUnitChip,
  LEGENDARY_EVENT_LANE_IDS,
  useObjectiveLabel,
} from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { EmptyState, ObjectiveIcon } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { useLaneSuggestionStates } from "../../../model/legendary-event/teams/lane-suggestions"
import {
  createStarterTeams,
  lanesWithoutStarter,
  starterTeamDraft,
  starterTeams,
} from "../../../model/legendary-event/teams/starter-teams"
import type { StarterTeam } from "../../../model/legendary-event/teams/starter-teams"
import { SyncAction } from "../../shared/sync-action"
import type { TeamsViewModel } from "./teams-section"

/**
 * The Next token card before the event has a team: the best team of each lane from the player's
 * roster, saved with one tap, and the plan wizard beside it. Without a synced roster it asks for a
 * sync; with one where nothing scores it offers an empty team (Plan this event is on the tab strip).
 * Mounted only then, so the suggestions are not worked out for a player who has teams.
 */
export function StarterTeams({
  event,
  teams,
  planHref,
  chipOf,
  onCreateTeam,
}: {
  event: LegendaryEvent
  teams: TeamsViewModel
  /** The plan wizard. */
  planHref: string
  chipOf: (unitId: string) => EventUnitChipData
  /** Opens a lane's Teams section, where a team is built by hand. */
  onCreateTeam: (laneId: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const unitName = useUnitName()
  const nameOfUnit = useCallback(
    (unit: { id: string }) => unitName("Character", unit.id),
    [unitName]
  )
  const [saving, setSaving] = useState(false)
  const states = useLaneSuggestionStates(
    event,
    LEGENDARY_EVENT_LANE_IDS,
    {
      eventId: teams.eventId,
      state: teams.state,
      run: teams.run,
      estimates: teams.estimates,
      progressByLane: teams.progressByLane,
      goalUnitIds: teams.goals.goalUnitIds,
    },
    nameOfUnit
  )
  const starters = starterTeams(states)
  if (teams.state.kind === "ready" && !teams.state.roster) {
    return (
      <EmptyState
        actions={<SyncAction />}
        // Inside the card already: no second (dashed) box around it.
        className="border-0 py-6"
        description={t("planWizard.states.notSyncedDescription")}
        testId="starter-teams-not-synced"
        title={t("planWizard.states.notSynced")}
      />
    )
  }
  if (starters.length === 0) {
    return (
      <EmptyState
        actions={
          <Button
            data-testid="starter-teams-create"
            onClick={() => onCreateTeam(LEGENDARY_EVENT_LANE_IDS[0])}
            type="button"
          >
            {t("teams.add")}
          </Button>
        }
        className="border-0 py-6"
        description={t("planTab.empty.description")}
        testId="starter-teams-empty"
        title={t("tokenPlan.nextToken.emptyTitle.noTeams")}
      />
    )
  }
  // The plan's write queue outlives this card (another tab, then back), so it guards a second tap.
  const busy = saving || teams.actions.pending
  const saveTeams = async () => {
    setSaving(true)
    const { saved, failed } = await createStarterTeams(
      starters,
      teams.actions.createTeam,
      (team) =>
        starterTeamDraft(
          team,
          event[team.laneId],
          (objective) => objectiveLabel(objective).label,
          t("teams.editor.defaultName", { number: 1 })
        )
    )
    setSaving(false)
    if (saved === 0) return
    if (failed.length === 0) {
      toast.success(t("starterTeams.created", { count: saved }))
      return
    }
    // The first saved team already replaced this card, so the toast says which lane has none.
    toast.error(
      t("starterTeams.partlyCreated", {
        count: saved,
        lanes: failed.map((laneId) => t(`lanes.${laneId}`)).join(", "),
      })
    )
  }
  return (
    <div className="flex flex-col gap-4" data-testid="starter-teams">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">{t("starterTeams.title")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("starterTeams.description", { count: starters.length })}
        </p>
      </div>
      <ul className="flex flex-col divide-y">
        {starters.map((team) => (
          <StarterTeamRow
            chipOf={chipOf}
            event={event}
            key={team.laneId}
            team={team}
          />
        ))}
        {lanesWithoutStarter(starters).map((laneId) => (
          <li
            className="flex flex-wrap gap-x-3 gap-y-1 py-3 text-sm last:pb-0"
            data-lane={laneId}
            data-testid="starter-team-none"
            key={laneId}
          >
            <span className="font-semibold">{t(`lanes.${laneId}`)}</span>
            <span className="text-muted-foreground">
              {t("starterTeams.noTeam")}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          data-testid="starter-teams-use"
          disabled={busy}
          onClick={() => void saveTeams()}
          type="button"
        >
          {busy ? <Spinner /> : null}
          {t("starterTeams.use", { count: starters.length })}
        </Button>
        <Button asChild variant="outline">
          <Link data-testid="starter-teams-plan" to={planHref}>
            {t("planWizard.open")}
          </Link>
        </Button>
      </div>
    </div>
  )
}

/** One lane's team: the lane, how far it clears and what it covers, then its units. */
function StarterTeamRow({
  team: { laneId, suggestion },
  event,
  chipOf,
}: {
  team: StarterTeam
  event: LegendaryEvent
  chipOf: (unitId: string) => EventUnitChipData
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const covered = event[laneId].unitsRestrictions.filter((objective) =>
    suggestion.coveredObjectiveIndexes.includes(objective.index)
  )
  return (
    <li
      className="flex min-w-0 flex-col gap-2 py-3 first:pt-0 last:pb-0"
      data-lane={laneId}
      data-testid="starter-team"
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold">{t(`lanes.${laneId}`)}</span>
        <span>{t("starterTeams.clears", { count: suggestion.depth })}</span>
        {covered.map((objective) => {
          const { label, icon } = objectiveLabel(objective)
          return (
            <span
              className="flex items-center gap-1 text-muted-foreground"
              key={objective.index}
            >
              <ObjectiveIcon icon={icon} />
              {label}
            </span>
          )
        })}
      </p>
      {/* Five across, as the Next token shows its team, and the reserve as a sixth. */}
      <ul
        className={cn(
          "grid min-w-0 items-start gap-1",
          suggestion.reserveUnitId
            ? "grid-cols-[repeat(6,minmax(0,7rem))]"
            : "grid-cols-[repeat(5,minmax(0,7rem))]"
        )}
      >
        {suggestion.memberUnitIds.map((unitId) => (
          <li className="flex min-w-0 flex-col" key={unitId}>
            <EventUnitChip card focusable unit={chipOf(unitId)} />
          </li>
        ))}
        {suggestion.reserveUnitId ? (
          <li
            className="col-start-6 flex min-w-0 flex-col items-center"
            data-testid="starter-team-reserve"
          >
            <EventUnitChip
              card
              className="border border-dashed border-muted-foreground/60"
              focusable
              unit={chipOf(suggestion.reserveUnitId)}
            />
            <span className="text-xs text-muted-foreground">
              {t("teams.reserve")}
            </span>
          </li>
        ) : null}
      </ul>
    </li>
  )
}
