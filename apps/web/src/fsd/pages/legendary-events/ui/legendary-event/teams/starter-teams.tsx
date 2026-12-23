import { useCallback, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import { toast } from "@workspace/ui/lib/toast"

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
  starterTeamDraft,
  starterTeams,
} from "../../../model/legendary-event/teams/starter-teams"
import type { StarterTeam } from "../../../model/legendary-event/teams/starter-teams"
import type { TeamsViewModel } from "./teams-section"

/**
 * The Next token card before the event has a team: the best team of each lane from the player's
 * roster, saved with one tap, and the plan wizard beside it. Without a suggestion (no synced roster,
 * nothing that scores) it leads to the plan wizard or an empty team instead. Mounted only then, so
 * the suggestions are not worked out for a player who has teams.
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
  const planLink = (
    <Link data-testid="starter-teams-plan" to={planHref}>
      {t("planWizard.open")}
    </Link>
  )
  if (starters.length === 0) {
    return (
      <EmptyState
        actions={
          <>
            <Button asChild>{planLink}</Button>
            <Button
              data-testid="starter-teams-create"
              onClick={() => onCreateTeam(LEGENDARY_EVENT_LANE_IDS[0])}
              type="button"
              variant="outline"
            >
              {t("teams.add")}
            </Button>
          </>
        }
        // Inside the card already: no second (dashed) box around it.
        className="border-0 py-6"
        description={t("planTab.empty.description")}
        testId="starter-teams-empty"
        title={t("tokenPlan.nextToken.emptyTitle.noTeams")}
      />
    )
  }
  const saveTeams = async () => {
    setSaving(true)
    const saved = await createStarterTeams(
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
    if (saved > 0) toast.success(t("starterTeams.created", { count: saved }))
  }
  return (
    <div className="flex flex-col gap-4" data-testid="starter-teams">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">{t("starterTeams.title")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("starterTeams.description")}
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
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          data-testid="starter-teams-use"
          disabled={saving}
          onClick={() => void saveTeams()}
          type="button"
        >
          {saving ? <Spinner /> : null}
          {t("starterTeams.use", { count: starters.length })}
        </Button>
        <Button asChild variant="outline">
          {planLink}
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
      {/* Five across, as the Next token shows its team. */}
      <ul className="grid min-w-0 grid-cols-5 gap-1 md:grid-cols-[repeat(5,minmax(0,7rem))]">
        {suggestion.memberUnitIds.map((unitId) => (
          <li className="flex min-w-0 flex-col" key={unitId}>
            <EventUnitChip card focusable unit={chipOf(unitId)} />
          </li>
        ))}
      </ul>
    </li>
  )
}
