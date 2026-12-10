import { useTranslation } from "react-i18next"
import { Target } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { cn } from "@workspace/ui/lib/utils"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import { UnitGoalBadge, useCreateGoalLauncher } from "@/entities/goal"
import { LANE_TONE } from "@/entities/legendary-event"
import type {
  LegendaryEventGoalTarget,
  LegendaryEventLaneId,
  UpgradeImpactRow,
} from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import { numberFormat } from "@/shared/lib"
import { EntityIcon, InfoPopover, PageSection } from "@/shared/ui"

import {
  prefillGoalType,
  stepInGoals,
  upgradeStepPrefill,
} from "../model/create-goal-prefill"
import type { UpgradeImpactState } from "../model/upgrade-impact-state"
import { useGoalLabels } from "../model/use-goal-labels"

/**
 * The Plan tab's Upgrade impact (spec: Upgrade impact section on the Plan tab): one headed section
 * with one card, a row per lane in lane order (its colour dot, name and a summary derived from the
 * rows or the empty-state reason), each lane's next steps that add points listed under it (unit,
 * step, team depth changes, gain) with Create goal, or "In goals" when an Active goal already
 * reaches the step (feedback Dec 10, Plan tab A: no collapsed section per lane).
 */
export function UpgradeImpactSection({
  eventId,
  lanes,
  layout,
  nameOf,
  teamName,
  goalTargets,
  onOpenTeams,
}: {
  eventId: string
  lanes: readonly { laneId: LegendaryEventLaneId; state: UpgradeImpactState }[]
  layout: "table" | "list"
  nameOf: (unitId: string) => string
  teamName: (teamId: string) => string
  /** The event's goal targets by unit; undefined while goals load or failed. */
  goalTargets: ReadonlyMap<string, LegendaryEventGoalTarget> | undefined
  /** Opens a lane's Teams section: a lane without teams offers it. */
  onOpenTeams?: (laneId: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  if (lanes.length === 0) return null
  return (
    <PageSection
      hint={
        <InfoPopover className="shrink-0" label={t("upgradeImpact.infoLabel")}>
          <p>{t("upgradeImpact.hint")}</p>
        </InfoPopover>
      }
      testId="legendary-event-upgrade-impact-section"
      title={t("upgradeImpact.title")}
    >
      <Card className="py-1">
        <CardContent className="flex min-w-0 flex-col divide-y px-3">
          {lanes.map(({ laneId, state }) => (
            <UpgradeImpactLane
              eventId={eventId}
              goalTargets={goalTargets}
              key={laneId}
              laneId={laneId}
              layout={layout}
              nameOf={nameOf}
              onOpenTeams={onOpenTeams}
              state={state}
              teamName={teamName}
            />
          ))}
        </CardContent>
      </Card>
    </PageSection>
  )
}

function UpgradeImpactLane({
  eventId,
  laneId,
  state,
  layout,
  nameOf,
  teamName,
  goalTargets,
  onOpenTeams,
}: {
  eventId: string
  laneId: LegendaryEventLaneId
  state: UpgradeImpactState
  layout: "table" | "list"
  nameOf: (unitId: string) => string
  teamName: (teamId: string) => string
  goalTargets: ReadonlyMap<string, LegendaryEventGoalTarget> | undefined
  onOpenTeams: ((laneId: LegendaryEventLaneId) => void) | undefined
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const labels = useGoalLabels()
  const launch = useCreateGoalLauncher()
  const { captureEvent } = useAnalyticsActions()
  const rows = state.kind === "ready" ? state.impact.rows : []
  const summary = (() => {
    switch (state.kind) {
      case "loading":
        return t("upgradeImpact.loading")
      case "noTeams":
        return t("upgradeImpact.noTeams")
      case "needsEstimates":
        return t("upgradeImpact.needsEstimates")
      case "ready": {
        const [best] = rows
        return best
          ? t("upgradeImpact.summary", {
              count: rows.length,
              best: number.format(best.gainPoints),
            })
          : t("upgradeImpact.noRows")
      }
    }
  })()
  const createGoal = (row: UpgradeImpactRow) => {
    const prefill = upgradeStepPrefill(row.unitId, row.step)
    captureEvent({
      type: "legendary_event_create_goal_opened",
      eventId,
      laneId,
      source: "upgradeImpact",
      goalType: prefillGoalType(prefill),
    })
    launch(prefill)
  }

  const teamChanges = (row: UpgradeImpactRow) =>
    row.teams.map((team) =>
      t("upgradeImpact.teamChange", {
        team: teamName(team.teamId),
        from: team.depthBefore,
        to: team.depthAfter,
      })
    )

  const action = (row: UpgradeImpactRow, compact: boolean) => {
    if (goalTargets && stepInGoals(row.step, goalTargets.get(row.unitId))) {
      return (
        <span
          className="text-xs text-muted-foreground"
          data-testid="upgrade-impact-in-goals"
        >
          {t("upgradeImpact.inGoals")}
        </span>
      )
    }
    const name = nameOf(row.unitId)
    return compact ? (
      <Button
        aria-label={t("upgradeImpact.createGoalFor", { name })}
        className="size-11"
        data-testid="upgrade-impact-create-goal"
        onClick={() => createGoal(row)}
        size="icon"
        variant="outline"
      >
        <Target />
      </Button>
    ) : (
      <Button
        aria-label={t("upgradeImpact.createGoalFor", { name })}
        data-testid="upgrade-impact-create-goal"
        onClick={() => createGoal(row)}
        size="sm"
        variant="outline"
      >
        <Target />
        {t("upgradeImpact.createGoal")}
      </Button>
    )
  }

  const unit = (row: UpgradeImpactRow) => (
    <span className="flex min-w-0 items-center gap-2">
      <EntityIcon
        size="portrait-sm"
        alt=""
        className="shrink-0 rounded-full"
        src={characterIcon(row.unitId as UnitId)}
      />
      <span className="truncate font-medium">{nameOf(row.unitId)}</span>
      <UnitGoalBadge
        label={t("goalBadge.label")}
        lines={labels.badgeLines(goalTargets?.get(row.unitId))}
      />
    </span>
  )

  let body = null
  if (state.kind === "loading") {
    body = <Skeleton className="h-24 w-full rounded-xl" />
  } else if (rows.length > 0) {
    body =
      layout === "table" ? (
        <div className="min-w-0 overflow-x-auto rounded-lg border">
          <Table data-testid="upgrade-impact-table">
            <TableHeader>
              <TableRow>
                <TableHead>{t("upgradeImpact.unit")}</TableHead>
                <TableHead>{t("upgradeImpact.step")}</TableHead>
                <TableHead>{t("upgradeImpact.teams")}</TableHead>
                <TableHead className="text-right">
                  {t("upgradeImpact.points")}
                </TableHead>
                <TableHead>
                  <span className="sr-only">
                    {t("upgradeImpact.createGoal")}
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  data-step={row.step.kind}
                  data-testid="upgrade-impact-row"
                  data-unit={row.unitId}
                  key={`${row.unitId}:${row.step.kind}`}
                >
                  <TableCell className="max-w-48">{unit(row)}</TableCell>
                  <TableCell data-testid="upgrade-impact-step">
                    {labels.step(row.step)}
                  </TableCell>
                  <TableCell
                    className="text-muted-foreground"
                    data-testid="upgrade-impact-teams"
                  >
                    {teamChanges(row).join(", ")}
                  </TableCell>
                  <TableCell
                    className="text-right font-semibold tabular-nums"
                    data-testid="upgrade-impact-gain"
                  >
                    {t("upgradeImpact.gain", {
                      points: number.format(row.gainPoints),
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    {action(row, false)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <ul
          className="flex min-w-0 flex-col gap-2"
          data-testid="upgrade-impact-list"
        >
          {rows.map((row) => (
            <li
              className="flex min-w-0 items-center gap-2 rounded-xl border p-2.5"
              data-step={row.step.kind}
              data-testid="upgrade-impact-row"
              data-unit={row.unitId}
              key={`${row.unitId}:${row.step.kind}`}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  {unit(row)}
                  <span
                    className="shrink-0 text-sm"
                    data-testid="upgrade-impact-step"
                  >
                    {labels.step(row.step)}
                  </span>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2 text-sm">
                  <span
                    className="truncate text-muted-foreground"
                    data-testid="upgrade-impact-teams"
                  >
                    {teamChanges(row).join(", ")}
                  </span>
                  <span
                    className="shrink-0 font-semibold tabular-nums"
                    data-testid="upgrade-impact-gain"
                  >
                    {t("upgradeImpact.gain", {
                      points: number.format(row.gainPoints),
                    })}
                  </span>
                </div>
              </div>
              {action(row, true)}
            </li>
          ))}
        </ul>
      )
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-2 py-3"
      data-lane={laneId}
      data-state={state.kind}
      data-testid="legendary-event-upgrade-impact"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="flex items-center gap-1.5 font-semibold">
            <span
              aria-hidden="true"
              className={cn("size-2 rounded-full", LANE_TONE[laneId].fill)}
            />
            {t(`lanes.${laneId}`)}
          </span>
          <span
            className="text-sm text-muted-foreground"
            data-testid="upgrade-impact-summary"
          >
            {summary}
          </span>
        </span>
        {state.kind === "noTeams" && onOpenTeams ? (
          <Button
            data-testid="upgrade-impact-open-teams"
            onClick={() => onOpenTeams(laneId)}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("upgradeImpact.openTeams")}
          </Button>
        ) : null}
      </div>
      {body}
    </div>
  )
}
