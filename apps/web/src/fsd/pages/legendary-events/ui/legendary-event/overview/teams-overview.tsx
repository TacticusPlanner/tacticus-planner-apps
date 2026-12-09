import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRight } from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Pressable } from "@workspace/ui/components/pressable"
import { Skeleton } from "@workspace/ui/components/skeleton"

import type {
  LegendaryEvent,
  LegendaryEventLaneId,
} from "@/entities/legendary-event"
import { InfoPopover, PageSection } from "@/shared/ui"

import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"
import { buildTeamsOverview } from "../../../model/legendary-event/overview/teams-overview.view-model"
import type { LaneTeamsOverview } from "../../../model/legendary-event/overview/teams-overview.view-model"
import type { TeamsViewModel } from "../teams/teams-section"

/**
 * The Overview Teams overview (spec: the Overview tab summarises the event), shaped like the lane
 * summary: one activatable row per lane with its team count, how many of those teams are still
 * expected to clear and how far the synced roster reaches. Activating a row opens Teams at that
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
  const { state, run, estimates, progressByLane } = teams
  const overview = useMemo(
    () =>
      buildTeamsOverview({
        event,
        state,
        run,
        estimates,
        progressByLane,
        potentials,
      }),
    [event, state, run, estimates, progressByLane, potentials]
  )
  if (overview.kind === "hidden") return null
  return (
    <PageSection
      hint={
        <InfoPopover className="shrink-0" label={t("teamsOverview.info.label")}>
          <p>{t("teamsOverview.info.teams")}</p>
          <p>{t("teamsOverview.info.reach")}</p>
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
  onOpenTeams,
}: {
  lane: LaneTeamsOverview
  onOpenTeams: (lane: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const name = t(`lanes.${lane.laneId}`)
  const summary =
    lane.teamCount === 0
      ? t("teamsOverview.noTeams")
      : t("teamsOverview.counts", {
          teams: t("teamsOverview.teams", { count: lane.teamCount }),
          left: t("teamsOverview.stillToClear", { count: lane.stillToClear }),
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
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-icon-sm shrink-0 text-muted-foreground"
      />
    </Pressable>
  )
}
