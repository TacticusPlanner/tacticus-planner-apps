import { Suspense, useMemo } from "react"
import { Trans, useTranslation } from "react-i18next"
import { ChevronRight, Equal, TrendingDown, TrendingUp } from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Pressable } from "@workspace/ui/components/pressable"
import { Skeleton } from "@workspace/ui/components/skeleton"

import {
  EventUnitChip,
  chipRankTone,
  useObjectiveLabel,
} from "@/entities/legendary-event"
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
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"

import type { LanePotentialsViewModel } from "../../../model/legendary-event/lane-potential.view-model"
import { buildTeamsOverview } from "../../../model/legendary-event/overview/teams-overview.view-model"
import type {
  LaneTeamsOverview,
  ObjectiveDepth,
  ObjectiveRoster,
} from "../../../model/legendary-event/overview/teams-overview.view-model"
import type { TeamsViewModel } from "../teams/teams-section"

/**
 * The Overview Teams overview (spec: the Overview tab summarises the event), shaped like the lane
 * summary: one activatable row per lane with its team count, how many battles those teams still
 * have points to earn in, the objectives the synced roster reaches furthest and least far, and how
 * many characters fit each objective. Activating a row opens Teams at that lane's Teams section. Hidden while signed out.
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
          <p>{t("teamsOverview.info.strongestWeakest")}</p>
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
    // The whole row opens the lane's teams: the button is stretched behind the content (so the
    // objective chips, buttons of their own, aren't nested in it).
    <div
      className="relative flex min-w-0 items-center gap-3 px-2 py-2.5"
      data-lane={lane.laneId}
      data-testid="teams-overview-row"
    >
      <Pressable
        aria-label={t("teamsOverview.open", { lane: name })}
        className="absolute inset-0 rounded-md"
        data-testid="teams-overview-open"
        onClick={() => onOpenTeams(lane.laneId)}
      />
      <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-0.5">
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
        <ObjectiveReachLines
          objectives={objectives}
          strongest={lane.strongestObjective}
          weakest={lane.weakestObjective}
        />
        {lane.objectiveRoster.length > 0 ? (
          <ObjectiveRosterLine
            objectives={objectives}
            roster={lane.objectiveRoster}
          />
        ) : null}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="pointer-events-none relative size-icon-sm shrink-0 text-muted-foreground"
      />
    </div>
  )
}

/** The strongest and weakest objectives (roster potential depth), a trend icon standing in for
 *  the words (feedback Dec 9); one line when every objective reaches as far. */
function ObjectiveReachLines({
  objectives,
  strongest,
  weakest,
}: {
  objectives: readonly LegendaryEventObjective[]
  strongest: ObjectiveDepth | null
  weakest: ObjectiveDepth | null
}) {
  const { t } = useTranslation("legendaryEvents")
  if (!strongest || !weakest) return null
  if (strongest.depth === weakest.depth) {
    return (
      <span
        className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground"
        data-testid="teams-overview-even"
      >
        <Equal aria-hidden="true" className="size-icon-sm shrink-0" />
        <span className="min-w-0">
          {strongest.depth === 0
            ? t("teamsOverview.evenNone")
            : t("teamsOverview.even", { battle: strongest.depth })}
        </span>
      </span>
    )
  }
  return (
    <>
      <ObjectiveReachLine
        kind="strongest"
        objectives={objectives}
        reach={strongest}
      />
      <ObjectiveReachLine
        kind="weakest"
        objectives={objectives}
        reach={weakest}
      />
    </>
  )
}

function ObjectiveReachLine({
  kind,
  objectives,
  reach,
}: {
  kind: "strongest" | "weakest"
  objectives: readonly LegendaryEventObjective[]
  reach: ObjectiveDepth
}) {
  const { t } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const objective = objectives.find((item) => item.index === reach.index)
  if (!objective) return null
  const { label, icon } = objectiveLabel(objective)
  const Trend = kind === "strongest" ? TrendingUp : TrendingDown
  return (
    <span
      className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground"
      data-testid={`teams-overview-${kind}`}
    >
      <Trend
        aria-hidden="true"
        className={
          kind === "strongest"
            ? "size-icon-sm shrink-0 text-success-foreground"
            : "size-icon-sm shrink-0 text-warning-foreground"
        }
      />
      <span className="sr-only">{t(`teamsOverview.${kind}`)}</span>
      <ObjectiveIcon icon={icon} />
      <span className="min-w-0">
        {reach.depth === 0
          ? t("teamsOverview.reachNone", { objective: label })
          : t("teamsOverview.reach", {
              objective: label,
              battle: reach.depth,
            })}
      </span>
    </span>
  )
}

/** One column per lane objective, laid out as the lane summary's objectives line so the columns
 *  line up: the objective's icon, and in place of the bar a chip with how many of the roster's
 *  characters fit it,
 *  shaded by and showing the average rank of the strongest five. Each opens a popover that
 *  explains the chip and lists the strongest seven (feedback Dec 9). */
function ObjectiveRosterLine({
  objectives,
  roster,
}: {
  objectives: readonly LegendaryEventObjective[]
  roster: readonly ObjectiveRoster[]
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span
      aria-label={t("teamsOverview.objectiveRoster.label")}
      className="mt-1 grid max-w-2xl grid-cols-5 gap-x-2 gap-y-1"
      data-testid="teams-overview-objectives"
      role="list"
    >
      {roster.map((entry) => {
        const objective = objectives.find((item) => item.index === entry.index)
        if (!objective) return null
        return (
          <span className="flex min-w-0" key={entry.index} role="listitem">
            <ObjectiveRosterChip entry={entry} objective={objective} />
          </span>
        )
      })}
    </span>
  )
}

function ObjectiveRosterChip({
  entry,
  objective,
}: {
  entry: ObjectiveRoster
  objective: LegendaryEventObjective
}) {
  const { t, i18n } = useTranslation(["legendaryEvents", "progression"])
  const objectiveLabel = useObjectiveLabel()
  const number = numberFormat(i18n.language)
  const { label, icon } = objectiveLabel(objective)
  const rank =
    entry.averageRank === null
      ? undefined
      : t(`progression:ranks.${entry.averageRank}`)
  const text =
    rank === undefined
      ? t("teamsOverview.objectiveRoster.none", { objective: label })
      : t("teamsOverview.objectiveRoster.some", {
          objective: label,
          count: entry.ownedCount,
          top: entry.averagedCount,
          rank,
        })
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Pressable
          aria-label={text}
          className="pointer-events-auto flex w-full min-w-0 flex-col items-center gap-1 rounded-md text-sm"
          data-objective={entry.index}
          data-rank={entry.averageRank ?? undefined}
          data-testid="teams-overview-objective"
        >
          <ObjectiveIcon icon={icon} />
          <span
            aria-hidden="true"
            className="flex w-full min-w-0 items-center justify-center gap-1 rounded-md border px-1 py-0.5 font-medium text-foreground tabular-nums"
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
        </Pressable>
      </PopoverTrigger>
      <PopoverContent
        className="grid max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-2rem)] gap-2 overflow-y-auto text-sm"
        data-testid="teams-overview-objective-popover"
      >
        <PopoverTitle className="flex items-center gap-1">
          <ObjectiveIcon icon={icon} />
          {label}
        </PopoverTitle>
        <p className="text-muted-foreground">
          {entry.averageRank === null ? (
            t("teamsOverview.objectiveRoster.popoverNone")
          ) : (
            // The average rank as its icon beside its name (feedback Dec 9).
            <Trans
              components={{
                rank: (
                  <EntityIcon
                    alt=""
                    className="inline-block align-text-bottom"
                    size="icon"
                    src={rankIcon(entry.averageRank)}
                  />
                ),
              }}
              count={entry.ownedCount}
              i18nKey="teamsOverview.objectiveRoster.popover"
              ns="legendaryEvents"
              values={{ top: entry.averagedCount, rank }}
            />
          )}
        </p>
        {entry.topUnits.length > 0 ? (
          // The Teams table's unit chips, one per row (feedback Dec 9).
          <ul
            aria-label={t("teamsOverview.objectiveRoster.top", {
              count: entry.topUnits.length,
            })}
            className="@container grid gap-1"
            data-testid="teams-overview-objective-top"
          >
            {/* The chips read unit names from a namespace the Overview hasn't loaded: suspend here,
                not the whole page (feedback Dec 9: the first open reloaded the page). */}
            <Suspense
              fallback={entry.topUnits.map((unit) => (
                <li key={unit.unitId}>
                  <Skeleton className="h-11 w-full rounded-md" />
                </li>
              ))}
            >
              {entry.topUnits.map((unit) => (
                <li key={unit.unitId}>
                  <EventUnitChip fill unit={unit} />
                </li>
              ))}
            </Suspense>
          </ul>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
