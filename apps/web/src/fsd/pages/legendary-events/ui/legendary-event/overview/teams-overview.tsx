import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRight } from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Pressable } from "@workspace/ui/components/pressable"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { chipRankTone, useObjectiveLabel } from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLaneId,
  LegendaryEventObjective,
} from "@/entities/legendary-event"
import {
  EntityIcon,
  InfoPopover,
  ObjectiveIcon,
  PageSection,
} from "@/shared/ui"
import { numberFormat } from "@/shared/lib"
import { rankIcon } from "@workspace/game-catalog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"
import { buildTeamsOverview } from "../../../model/legendary-event/overview/teams-overview.view-model"
import type {
  LaneTeamsOverview,
  ObjectiveRoster,
} from "../../../model/legendary-event/overview/teams-overview.view-model"
import type { TeamsViewModel } from "../teams/teams-section"

/**
 * The Overview Teams overview (spec: the Overview tab summarises the event), shaped like the lane
 * summary: one activatable row per lane with its team count, how many battles those teams still
 * have points to earn in, how far the synced roster reaches and its weakest objective.
 * Activating a row opens Teams at that
 * lane's Teams section. Hidden while signed out.
 */
export function TeamsOverview({
  event,
  teams,
  potentials,
  onOpenTeams,
}: {
  event: LegendaryEvent
  teams: TeamsViewModel
  potentials?: LanePotentialsViewModel
  onOpenTeams: (lane: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const { state, run, estimates, progressByLane, unitPower } = teams
  const overview = useMemo(
    () =>
      buildTeamsOverview({
        event,
        state,
        run,
        estimates,
        progressByLane,
        potentials,
        unitPower,
      }),
    [event, state, run, estimates, progressByLane, potentials, unitPower]
  )
  if (overview.kind === "hidden") return null
  return (
    <PageSection
      hint={
        <InfoPopover className="shrink-0" label={t("teamsOverview.info.label")}>
          <p>{t("teamsOverview.info.teams")}</p>
          <p>{t("teamsOverview.info.reach")}</p>
          <p>{t("teamsOverview.info.weakest")}</p>
          <p>{t("teamsOverview.info.objectives")}</p>
        </InfoPopover>
      }
      testId="legendary-event-teams-overview"
      title={t("teamsOverview.title")}
    >
      {overview.kind === "loading" ? (
        <div data-testid="teams-overview-loading">
          <span className="sr-only">{t("hub.loading")}</span>
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : (
        <Card className="min-w-0 py-2">
          <CardContent className="flex min-w-0 flex-col divide-y px-2">
            {overview.lanes.map((lane) => (
              <TeamsOverviewRow
                key={lane.laneId}
                lane={lane}
                objectives={event[lane.laneId].unitsRestrictions}
                onOpenTeams={onOpenTeams}
              />
            ))}
          </CardContent>
        </Card>
      )}
    </PageSection>
  )
}

function TeamsOverviewRow({
  lane,
  objectives,
  onOpenTeams,
}: {
  lane: LaneTeamsOverview
  objectives: readonly LegendaryEventObjective[]
  onOpenTeams: (lane: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const weakest = lane.weakestObjective
  const weakestObjective =
    weakest === null
      ? undefined
      : objectives.find((objective) => objective.index === weakest.index)
  const weakestLabel = weakestObjective
    ? objectiveLabel(weakestObjective)
    : undefined
  const name = t(`lanes.${lane.laneId}`)
  const summary =
    lane.teamCount === 0
      ? t("teamsOverview.noTeams")
      : t("teamsOverview.counts", {
          teams: t("teamsOverview.teams", { count: lane.teamCount }),
          left: t("teamsOverview.battlesToClear", {
            count: lane.battlesToClear,
          }),
        })
  return (
    <Pressable
      aria-label={t("teamsOverview.open", { lane: name })}
      className="flex min-w-0 items-center gap-3 rounded-md px-2 py-2.5 text-left"
      data-lane={lane.laneId}
      data-testid="teams-overview-row"
      onClick={() => onOpenTeams(lane.laneId)}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{name}</span>
          <span
            className={
              lane.teamCount === 0
                ? "text-sm text-warning-foreground"
                : "text-sm tabular-nums"
            }
            data-testid="teams-overview-counts"
          >
            {summary}
          </span>
        </span>
        {lane.rosterReach === null ? null : (
          <span
            className="text-sm text-muted-foreground"
            data-testid="teams-overview-roster-reach"
          >
            {lane.rosterReach === 0
              ? t("laneOverview.potential.cantWin")
              : t("laneSummary.rosterReaches", { battle: lane.rosterReach })}
          </span>
        )}
        {weakest && weakestLabel ? (
          // Where the roster runs out first: the objective to build for (feedback Dec 9).
          <span
            className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground"
            data-testid="teams-overview-weakest"
          >
            <ObjectiveIcon icon={weakestLabel.icon} />
            <span className="min-w-0">
              {weakest.depth === 0
                ? t("teamsOverview.weakestNone", {
                    objective: weakestLabel.label,
                  })
                : t("teamsOverview.weakest", {
                    objective: weakestLabel.label,
                    battle: weakest.depth,
                  })}
            </span>
          </span>
        ) : null}
        {lane.objectiveRoster.length > 0 ? (
          <ObjectiveRosterLine
            objectives={objectives}
            roster={lane.objectiveRoster}
          />
        ) : null}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-icon-sm shrink-0 text-muted-foreground"
      />
    </Pressable>
  )
}

/** One column per lane objective (the lane summary's layout): the objective's icon over a chip
 *  with how many of the roster's characters fit it, shaded by and showing the average rank of the
 *  strongest seven (feedback Dec 9). */
function ObjectiveRosterLine({
  objectives,
  roster,
}: {
  objectives: readonly LegendaryEventObjective[]
  roster: readonly ObjectiveRoster[]
}) {
  const { t, i18n } = useTranslation(["legendaryEvents", "progression"])
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  return (
    <span
      aria-label={t("teamsOverview.objectiveRoster.label")}
      className="mt-1 grid max-w-2xl grid-cols-5 gap-x-2"
      data-testid="teams-overview-objectives"
      role="list"
    >
      {roster.map((entry) => {
        const objective = objectives.find((item) => item.index === entry.index)
        if (!objective) return null
        const { label, icon } = objectiveLabel(objective)
        const text =
          entry.averageRank === null
            ? t("teamsOverview.objectiveRoster.none", { objective: label })
            : t("teamsOverview.objectiveRoster.some", {
                objective: label,
                count: entry.ownedCount,
                rank: t(`progression:ranks.${entry.averageRank}`),
              })
        return (
          <Tooltip key={entry.index}>
            <TooltipTrigger asChild>
              <span
                className="flex min-w-0 flex-col items-start gap-1"
                data-objective={entry.index}
                data-rank={entry.averageRank ?? undefined}
                data-testid="teams-overview-objective"
                role="listitem"
              >
                <ObjectiveIcon icon={icon} />
                <span className="sr-only">{text}</span>
                <span
                  aria-hidden="true"
                  className="flex items-center gap-0.5 rounded-md border px-1 text-xs text-foreground tabular-nums"
                  style={chipRankTone(entry.averageRank ?? undefined)}
                >
                  {entry.averageRank === null ? null : (
                    <EntityIcon
                      alt=""
                      size="icon"
                      src={rankIcon(entry.averageRank)}
                    />
                  )}
                  {number.format(entry.ownedCount)}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent>{text}</TooltipContent>
          </Tooltip>
        )
      })}
    </span>
  )
}
