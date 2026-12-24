import { Button } from "@workspace/ui/components/button"
import { useMemo, useState } from "react"
import { BatteryLow, CalendarClock, CalendarDays } from "lucide-react"
import { raidTicketIcon } from "@workspace/game-catalog"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"

import {
  buildPlanDayCells,
  buildPlanUnitRanges,
  PLAN_DAY_LIMIT,
  PlanBlockers,
  MaterialDetailsProvider,
  PlanDayStrip,
  PlanUnitFilter,
  RaidState,
  useDailyRaids,
  planChipsOn,
  quickFilterCopy,
  useTodayQuickFilters,
} from "@/features/daily-raids"
import type { DailyRaidsReadyViewModel } from "@/features/daily-raids"
import { LockedNodesOf } from "@/features/goal-planning"
import { PlanningSettingsDialog } from "@/entities/planning-setting"
import {
  ProjectSelect,
  useProjects,
  useSelectedProjectId,
} from "@/entities/project"
import {
  energyIconUrl,
  EntityIcon,
  PageHeaderSettings,
  PageSettingsButton,
  PageToolbar,
} from "@/shared/ui"
import { formatEstimateDate, useDateLocale } from "@/shared/lib"
import { useScheduleTutorial } from "./schedule-page.tutorial"

/**
 * Plan > Schedule: the day-by-day continuation of Today's raid plan (formerly Dailies > Raids >
 * Raids Plan). Its project selection (default: all goals) is the shared, remembered one Dailies and
 * Insights use, in the page toolbar's Find slot. It plans with the account's raid settings and
 * the options picked in Dailies > Raids for this visit, so both pages plan and count the same (a note
 * says so while goals are combined, all or a project's, or an option is on). The page carries its own
 * Planning Settings (the page header's Settings button) since every total here depends on daily
 * energy. The dailies namespace is kept for its copy - it is
 * preloaded app-wide (see nav-items.ts) and the keys did not change meaning by moving sections.
 */
export function SchedulePage() {
  const { t } = useTranslation("dailies")
  const projects = useProjects()
  const [projectId, setProjectId] = useSelectedProjectId(projects)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const quickFilters = useTodayQuickFilters()
  const { account, options } = quickFilters
  const visitOptions = planChipsOn(account, options)
  const raids = useDailyRaids(projectId, { quickFilters: options })
  const blocks = raids.status === "ready" ? combinedBlocks(raids) : []
  const allCombined =
    raids.status === "ready" ? raids.combineGoals : options.combineGoals
  useScheduleTutorial()

  return (
    <div className="space-y-5" data-testid="schedule-page">
      <PageHeaderSettings>
        <PageSettingsButton
          onClick={() => setSettingsOpen(true)}
          testId="schedule-planning-settings"
        />
      </PageHeaderSettings>
      {/* The page toolbar (ui-style-guide rule 2): the project selector is the Find slot's scope,
          labelled at every width (no icon-only toolbar control). */}
      <PageToolbar
        find={
          <ProjectSelect
            allowAll
            onProjectIdChange={setProjectId}
            placeholder={t("project.placeholder")}
            projectId={projectId}
            projects={projects.projects}
            testId="schedule-project-select"
          />
        }
        testId="schedule-toolbar"
      />
      {blocks.length > 0 ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="schedule-combined-note"
        >
          {t("plan.combinedPartNote", {
            names: blocks
              .map(
                ({ project }) => project?.name ?? t("plan.combinedFollowers")
              )
              .join(", "),
          })}
        </p>
      ) : null}
      {allCombined ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="schedule-combined-note"
        >
          {t("plan.combinedNote")}
          {account.combineGoals ? (
            <>
              {" "}
              <Button
                className="h-auto p-0 text-xs"
                onClick={() => setSettingsOpen(true)}
                variant="link"
              >
                {t("plan.combinedChange")}
              </Button>
            </>
          ) : null}
        </p>
      ) : null}
      {visitOptions.length > 0 ? (
        <p
          className="text-xs text-muted-foreground"
          data-testid="schedule-visit-note"
        >
          {t("plan.visitNote", {
            options: visitOptions
              .map((chip) =>
                t(`quickFilters.chip.${quickFilterCopy(chip, account)}`)
              )
              .join(", "),
          })}{" "}
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            to="/dailies/raids"
          >
            {t("plan.visitChange")}
          </Link>
        </p>
      ) : null}
      {raids.status === "ready" ? (
        <SchedulePlan raids={raids} />
      ) : (
        <RaidState
          noGoalsMessage={t("schedule.noGoals")}
          state={raids.status}
        />
      )}
      {settingsOpen ? (
        <PlanningSettingsDialog
          onOpenChange={setSettingsOpen}
          open={settingsOpen}
        />
      ) : null}
    </div>
  )
}

function SchedulePlan({ raids }: { raids: DailyRaidsReadyViewModel }) {
  const { t } = useTranslation("dailies")
  const dateLocale = useDateLocale()
  const [selectedUnitId, setSelectedUnitId] = useState<string>()
  const [showAllDays, setShowAllDays] = useState(false)
  const [jumpTo, setJumpTo] = useState<{ day: number }>()
  const cellsByDay = useMemo(
    () => raids.planDays.map((day) => buildPlanDayCells(day, raids)),
    [raids]
  )
  const unitRanges = useMemo(
    () => buildPlanUnitRanges(cellsByDay),
    [cellsByDay]
  )

  return (
    <MaterialDetailsProvider LockedNodes={LockedNodesOf} raids={raids}>
      <div className="space-y-5" data-testid="raids-plan-page">
        <section data-testid="plan-summary">
          <div
            className="grid grid-cols-2 overflow-hidden rounded-[min(var(--radius-4xl),24px)] bg-card shadow-sm ring-1 ring-foreground/5 md:grid-cols-5 dark:ring-foreground/10"
            data-testid="plan-summary-stats"
          >
            {(
              [
                [
                  "plan.summary.days",
                  raids.planSummary.totalDays,
                  <CalendarDays key="days" />,
                ],
                [
                  "plan.summary.energy",
                  raids.planSummary.totalEnergy,
                  <EntityIcon
                    size="icon"
                    key="energy"
                    alt=""

                    src={energyIconUrl}
                  />,
                ],
                [
                  "plan.summary.raids",
                  raids.planSummary.totalRaids,
                  <EntityIcon
                    size="icon"
                    key="raids"
                    alt=""

                    src={raidTicketIcon()}
                  />,
                ],
                [
                  "plan.summary.unusedDays",
                  raids.planSummary.daysWithUnusedEnergy,
                  <BatteryLow key="unused" />,
                ],
                [
                  "plan.summary.completion",
                  formatEstimateDate(
                    raids.planSummary.completionDate,
                    dateLocale
                  ) ?? t("plan.summary.noCompletion"),
                  <CalendarClock key="completion" />,
                ],
              ] as const
            ).map(([key, value, icon]) => (
              <div
                key={key}
                className="flex min-w-0 items-center gap-2 border-r border-b p-3 last:col-span-2 md:border-b-0 md:last:col-span-1 md:last:border-r-0"
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&>svg]:size-icon"
                >
                  {icon}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs text-muted-foreground">
                    {t(key)}
                  </div>
                  <div className="truncate text-base font-semibold tabular-nums md:text-lg">
                    {value}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {raids.planSummary.excludedGoalIds.length > 0 ? (
            <p
              className="mt-2 text-xs text-muted-foreground"
              data-testid="plan-summary-excluded"
            >
              {t("plan.summary.excludedShopOnly", {
                count: raids.planSummary.excludedGoalIds.length,
                units: raids.planSummary.excludedGoalIds
                  .map((goalId) => raids.goalsById.get(goalId)?.unitLabel)
                  .filter(Boolean)
                  .join(", "),
              })}
            </p>
          ) : null}
        </section>
        <PlanBlockers raids={raids} />
        <PlanUnitFilter
          onJump={(day) => {
            if (day > PLAN_DAY_LIMIT) setShowAllDays(true)
            setJumpTo({ day })
          }}
          onSelect={(unitId) => {
            setSelectedUnitId(unitId)
            if (!unitId) return
            // Filtering is only useful across the whole plan: reveal every day and go to the
            // unit's first one.
            setShowAllDays(true)
            const firstDay = unitRanges.find(
              ({ unit }) => unit.unitId === unitId
            )?.firstDay
            if (firstDay !== undefined) setJumpTo({ day: firstDay })
          }}
          ranges={unitRanges}
          selectedUnitId={selectedUnitId}
        />
        <PlanDayStrip
          cellsByDay={cellsByDay}
          jumpTo={jumpTo}
          onShowAll={() => setShowAllDays(true)}
          raids={raids}
          selectedUnitId={selectedUnitId}
          showAllDays={showAllDays}
        />
      </div>
    </MaterialDetailsProvider>
  )
}

/** The blocks of a plan that combines only some of its goals, one entry each. */
function combinedBlocks({ poolsByGoalId }: DailyRaidsReadyViewModel) {
  return [...new Set(poolsByGoalId?.values())]
}
