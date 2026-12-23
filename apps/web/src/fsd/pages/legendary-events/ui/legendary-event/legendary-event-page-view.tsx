import { useCallback, useContext, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { UpgradeImpactSection } from "@/features/legendary-event-goals"
import { useEventProjects } from "@/features/project-management"
import {
  PlanNotesCard,
  RunInputsInline,
  RunMissionsQuickInput,
} from "@/features/legendary-event-plan"
import {
  BattleInfoContext,
  NextTokenCard,
  RunForecastSection,
  TokenPlanList,
} from "@/features/legendary-event-tokens"
import type { OpenTeamHandler } from "@/features/legendary-event-tokens"
import {
  LEGENDARY_EVENT_LANE_IDS,
  eventUnitChipData,
} from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { storedPreference } from "@/shared/lib"
import { EmptyState } from "@/shared/ui"
import { Button } from "@workspace/ui/components/button"
import { Link } from "react-router"
import { ArrowRight } from "lucide-react"
import { useUnitName } from "@/shared/unit-name"

import { BattleInfoHost } from "./battles/battle-info-host"
import { firstOpenBattleIndex } from "../../model/legendary-event/battles/battle-info-target"
import { LaneBattlesLink, LaneOverviewFigures } from "./lane-overview"
import { LeaderboardSection } from "./leaderboard/leaderboard-section"
import type {
  LegendaryEventPageViewModel,
  LegendaryEventTab,
} from "../../model/legendary-event/legendary-event-page.view-model"
import { LegendaryEventPlanEntry } from "./legendary-event-plan-entry"
import { LaneSelector, LegendaryEventTabs } from "./legendary-event-tabs"
import { CrossLaneLeaderboard } from "./overview/cross-lane-leaderboard"
import { EventBoard } from "./overview/event-board"
import { LaneSummary } from "./overview/lane-summary"
import { TeamsOverview } from "./overview/teams-overview"
import { LastRunCard } from "./overview/last-run-card"
import { RunResultsCard } from "./overview/run-results-card"
import {
  rosterProgression,
  runResults,
} from "../../model/legendary-event/overview/run-results.view-model"
import { ProgressSection } from "./progress/progress-section"
import { CurrentRunStatus } from "./current-run-status"
import { planGoalsNote } from "../../model/legendary-event/current-run-status.view-model"
import { useEventCurrencyIcon } from "../../model/legendary-event/use-event-currency-icon"
import type { PlanWizardEntry } from "../plan-wizard/plan-wizard"
import { OtherEventLiveNotice } from "../shared/other-event-live-notice"
import { RewardOutlook } from "./reward-outlook"
import { RunStatusCard } from "./run-status-card"
import { RunSyncLine } from "./run-sync-line"
import { hasShareImageContent } from "../../model/legendary-event/share/share-image.view-model"
import { TeamEditorHost } from "./teams/team-editor-host"
import { SelectedTeams } from "./teams/selected-teams"
import { StarterTeams } from "./teams/starter-teams"
import { rosterMap } from "../../model/legendary-event/teams/teams.view-model"
import {
  suggestedObjectives,
  useLaneSuggestionStates,
} from "../../model/legendary-event/teams/lane-suggestions"
import { teamRunOrder } from "../../model/legendary-event/teams/team-sort"

/** Plan's Token plan opens by default and remembers its own open state. */
const PLAN_TOKEN_PLAN_OPEN = storedPreference(
  "legendaryEvents",
  "planTabTokenPlanOpen"
)

/**
 * The event page on both forms (design D3): header (with the linked projects and the plan wizard
 * button), the tab strip, then one tab: Overview (teams overview, lane summary, notes, run
 * status), Teams (the Event board,
 * each shown lane's column with its figures, unit table and team cards, then one eligibility
 * leaderboard over the shown lanes, one lane's own when only one is shown), Plan (Run forecast,
 * Token plan, every lane's Upgrade impact, then one lane's Battles picked in its battle row) or the
 * run tab (Next token with the next few, Run status, the synced progress grid of the shown lanes,
 * Last run). Every other lane
 * block follows one lane selection: one lane at a time on mobile, one to three on desktop. A
 * token's battle opens the battle info dialog. The team editor is mounted once here (design D4),
 * so the board, the team cards and the leaderboards open the same instance.
 */
export function LegendaryEventPageView(
  props: LegendaryEventPageViewModel & { isMobile: boolean }
) {
  return (
    <BattleInfoHost
      battlesRead={props.battlesRead}
      event={props.event}
      isMobile={props.isMobile}
      progressGrid={props.progressGrid}
    >
      <LegendaryEventPageBody {...props} />
    </BattleInfoHost>
  )
}

function LegendaryEventPageBody({
  isMobile,
  ...props
}: LegendaryEventPageViewModel & { isMobile: boolean }) {
  const { selectedTab, lanes, tokens } = props
  const { t } = useTranslation("legendaryEvents")
  const shown = lanes.shown
  const unitName = useUnitName()
  const openBattleInfo = useContext(BattleInfoContext)
  const teamsState = props.teams.state
  const openTeamEditor = props.teamEditor.openTeamEditor
  const openTeam = useCallback<OpenTeamHandler>(
    (laneId, teamId) => {
      if (teamsState.kind !== "ready") return
      const team = teamsState.plan.teams.find((entry) => entry.id === teamId)
      if (team) openTeamEditor({ laneId, team })
    },
    [teamsState, openTeamEditor]
  )
  const syncedRoster = props.eventBoard.roster
  const chipOf = useMemo(() => {
    const rosterById = syncedRoster ? rosterMap(syncedRoster) : undefined
    return (unitId: string) => eventUnitChipData(unitId, rosterById)
  }, [syncedRoster])
  const laneSelector = <LaneSelector isMobile={isMobile} lanes={lanes} />
  // Phones pick one lane at a time; the Leaderboards tab adds "All" (feedback Dec 9).
  const [leaderboardAll, setLeaderboardAll] = useState(false)
  const leaderboardLayout = isMobile ? "list" : "table"
  const canPlan =
    props.runInputs.enabled && props.lifecycle.state !== "archived"
  const planHref = (from: PlanWizardEntry) =>
    `/legendary-events/${props.event.id}/plan/edit?from=${from}`
  const noTeams =
    teamsState.kind === "ready" && teamsState.plan.teams.length === 0
  const eventProjects = useEventProjects(props.event.id)
  const currencyIcon = useEventCurrencyIcon(props.event.id)
  const goalsNote =
    eventProjects.status === "ready"
      ? planGoalsNote(eventProjects.projects)
      : null
  // Before run 1 (or between runs) the next run's missions are the ones to tick.
  const missionRun =
    props.runInputs.runs.currentRun ?? props.runInputs.runs.nextRun
  const missionsInput =
    props.runInputs.enabled && missionRun !== null ? (
      <RunMissionsQuickInput
        event={props.event}
        run={missionRun}
        touch={isMobile}
      />
    ) : undefined
  return (
    <div
      className="flex min-w-0 flex-col gap-4"
      data-event-id={props.event.id}
      data-testid="legendary-event-page"
      id="le-event"
    >
      {/* The app header scrolls away on phones: the tab strip and lane picker stick on their own
          (LE audit 3 G1). */}
      {isMobile ? <span data-compact-mobile-header="" hidden /> : null}
      {/* The plan button and "…" sit at the end of the tab strip: on phones so the run tab's first
          screen reaches Next token (LE audit 4, R1), on desktop to save the row above the tabs
          (feedback Dec 10). */}
      <LegendaryEventTabs
        actions={<ActionRow {...props} compact={isMobile} />}
        isMobile={isMobile}
        lifecycle={props.lifecycle.state}
        onSelectTab={props.onSelectTab}
        selectedTab={selectedTab}
      />
      <OtherEventLiveNotice eventId={props.event.id} />
      {selectedTab === "overview" ? (
        <TabPanel tab="overview">
          <RunResultsLead
            {...props}
            eventProjects={eventProjects}
            planHref={canPlan ? planHref("overview") : undefined}
          />
          {/* Teams first, Run status last: the run's figures are dense and the run tab leads with
              them already (feedback Dec 9). */}
          <TeamsOverview
            event={props.event}
            onOpenTeams={props.onOpenTeams}
            potentials={props.potentials}
            teams={props.teams}
          />
          <LaneSummary
            event={props.event}
            onJumpToLane={props.onJumpToLane}
            potentials={props.potentials}
            progressGrid={props.progressGrid}
          />
          {props.runInputs.enabled ? (
            <PlanNotesCard
              actions={
                // The notes also head the Plan tab, where they are planned (feedback Dec 9).
                <Button
                  onClick={() => props.onSelectTab("plan")}
                  type="button"
                  variant="outline"
                >
                  {t("notes.goToPlan")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              }
              eventId={props.event.id}
            />
          ) : null}
          <RunStatusCard
            {...props}
            current={(runStatus) => (
              <>
                <CurrentRunStatus
                  currencyIcon={currencyIcon}
                  goalsNote={goalsNote}
                  goalsView={tokens.goalsView}
                  nowMs={props.nowMs}
                  planHref={canPlan ? planHref("overview") : undefined}
                  planned={!noTeams}
                  runStatus={runStatus}
                  view={tokens.view}
                />
                <RewardOutlook
                  compact
                  currencyIcon={currencyIcon}
                  outlook={props.outlook}
                />
              </>
            )}
            isMobile={isMobile}
            // The card closes Overview, far from the tab strip, so phones get the button too.
            onGoToRun={
              props.lifecycle.state === "archived"
                ? undefined
                : () => props.onSelectTab("run")
            }
          />
        </TabPanel>
      ) : null}
      {selectedTab === "teams" ? (
        <TabPanel tab="teams">
          {laneSelector}
          <TeamsTabBoard
            isMobile={isMobile}
            onViewBattles={(laneId) =>
              openBattleInfo?.(
                laneId,
                firstOpenBattleIndex(
                  props.progressGrid.kind === "ready"
                    ? props.progressGrid.lanes[laneId]
                    : undefined
                )
              )
            }
            props={props}
            shown={shown}
          />
        </TabPanel>
      ) : null}
      {selectedTab === "progress" ? (
        <TabPanel tab="progress">
          <ProgressSection
            event={props.event}
            // The lane selection sits (and sticks) inside the section, under its heading (LE
            // audit 4, R2).
            laneSelector={laneSelector}
            laneIds={shown}
            layout={isMobile ? "rows" : "grid"}
            marks={props.marks}
            progressGrid={props.progressGrid}
            whatIf={
              tokens.view.kind === "ready" &&
              props.runStatus.kind === "synced" &&
              props.lifecycle.state !== "archived"
                ? props.whatIf
                : undefined
            }
          />
        </TabPanel>
      ) : null}
      {selectedTab === "plan" ? (
        <TabPanel tab="plan">
          {noTeams ? (
            <PlanEmptyState planHref={canPlan ? planHref("plan") : undefined} />
          ) : (
            <>
              <RunForecastSection
                currencyIcon={currencyIcon}
                runInputs={
                  props.runInputs.enabled
                    ? (run) => (
                        <RunInputsInline
                          event={props.event}
                          run={run.run}
                          runs={props.runInputs.runs}
                          touch={isMobile}
                        />
                      )
                    : undefined
                }
                eventId={props.event.id}
                // While the plan's upgrade goals are open, each run also shows its figures with
                // them done (LE audit 4, N4).
                goalsView={goalsNote ? tokens.goalsView : undefined}
                isMobile={isMobile}
                onOpenTeams={tokens.onOpenTeams}
                variant="section"
                view={tokens.view}
              />
              {props.upgradeImpact ? (
                <UpgradeImpactSection
                  eventId={props.event.id}
                  goalTargets={props.upgradeImpact.goalTargets}
                  lanes={LEGENDARY_EVENT_LANE_IDS.flatMap((laneId) => {
                    const state = props.upgradeImpact?.byLane[laneId]
                    return state ? [{ laneId, state }] : []
                  })}
                  layout={leaderboardLayout}
                  nameOf={(unitId) => unitName("Character", unitId)}
                  onOpenTeams={(laneId) => tokens.onOpenTeams(laneId)}
                  teamName={props.upgradeImpact.teamName}
                />
              ) : null}
              <TokenPlanList
                chipOf={chipOf}
                defaultOpen
                event={props.event}
                eventId={props.event.id}
                isMobile={isMobile}
                onOpenTeam={teamsState.kind === "ready" ? openTeam : undefined}
                openPreference={PLAN_TOKEN_PLAN_OPEN}
                missionsInput={
                  props.runInputs.enabled
                    ? (run) => (
                        <RunMissionsQuickInput
                          defaultOpen={false}
                          event={props.event}
                          run={run}
                          touch={isMobile}
                        />
                      )
                    : undefined
                }
                variant="section"
                view={tokens.view}
              />
            </>
          )}
          {/* The same notes as Overview, at the end of where the run is planned (feedback Dec 10,
              Plan tab A). */}
          {props.runInputs.enabled ? (
            <PlanNotesCard eventId={props.event.id} />
          ) : null}
        </TabPanel>
      ) : null}
      {selectedTab === "run" ? (
        <TabPanel tab="run">
          <NextTokenCard
            chipOf={chipOf}
            event={props.event}
            eventId={props.event.id}
            isMobile={isMobile}
            onMarkToken={tokens.onMarkToken}
            onStopTeam={tokens.onStopTeam}
            onBonusMiss={tokens.onBonusMiss}
            onTokenShown={tokens.onTokenShown}
            run={tokens.run}
            onOpenTeams={tokens.onOpenTeams}
            missionsInput={missionsInput}
            // Before the first team: one tap to a team per lane, or the plan wizard.
            noTeamsState={
              noTeams && canPlan ? (
                <StarterTeams
                  chipOf={chipOf}
                  event={props.event}
                  onCreateTeam={(laneId) => tokens.onOpenTeams(laneId)}
                  planHref={planHref("run")}
                  teams={props.teams}
                />
              ) : undefined
            }
            onViewPlan={props.onViewPlan}
            syncStatus={
              props.runInputs.enabled &&
              props.lifecycle.state !== "archived" ? (
                <RunSyncLine />
              ) : undefined
            }
            view={tokens.view}
          />
          {/* The run's status as Overview's tiles, without the Reward outlook (feedback Dec 10,
              run tab A). */}
          <RunStatusCard
            {...props}
            current={(runStatus) => (
              <CurrentRunStatus
                currencyIcon={currencyIcon}
                goalsNote={goalsNote}
                goalsView={tokens.goalsView}
                nowMs={props.nowMs}
                planHref={canPlan ? planHref("overview") : undefined}
                planned={!noTeams}
                runStatus={runStatus}
                view={tokens.view}
              />
            )}
            isMobile={isMobile}
          />
          {/* After a run its results are what the tab is for (LE audit 4, A1); Synced progress has
              its own tab (feedback Dec 9). */}
          <LastRunCard
            isMobile={isMobile}
            lastRun={props.lastRun.state}
            schedule={props.event}
            loadMore={props.lastRun.loadMore}
            onEarlierEntryToggled={props.lastRun.onEarlierEntryToggled}
            onEarlierExpanded={props.lastRun.onEarlierExpanded}
            onViewed={props.lastRun.onViewed}
          />
        </TabPanel>
      ) : null}
      {selectedTab === "leaderboards" ? (
        <TabPanel tab="leaderboards">
          <LaneSelector
            all={
              isMobile
                ? { selected: leaderboardAll, onSelect: setLeaderboardAll }
                : undefined
            }
            isMobile={isMobile}
            lanes={lanes}
          />
          {isMobile && leaderboardAll ? (
            <CrossLaneLeaderboard
              event={props.event}
              laneIds={LEGENDARY_EVENT_LANE_IDS}
              layout={leaderboardLayout}
              leaderboard={props.leaderboard}
              progressGrid={props.progressGrid}
            />
          ) : shown.length === 1 && shown[0] ? (
            <LeaderboardSection
              event={props.event}
              laneId={shown[0]}
              layout={leaderboardLayout}
              leaderboard={props.leaderboard}
              progressGrid={props.progressGrid}
            />
          ) : (
            <CrossLaneLeaderboard
              event={props.event}
              laneIds={shown}
              layout={leaderboardLayout}
              leaderboard={props.leaderboard}
              progressGrid={props.progressGrid}
            />
          )}
        </TabPanel>
      ) : null}
      <TeamEditorHost
        event={props.event}
        launcher={props.teamEditor}
        onlyUnlocked={props.leaderboard.onlyUnlocked}
        potentials={props.potentials}
        teams={props.teams}
      />
    </div>
  )
}

/** For a few days after a run the Overview leads with its results (LE audit 4, A1). */
function RunResultsLead({
  eventProjects,
  planHref,
  ...props
}: LegendaryEventPageViewModel & {
  eventProjects: ReturnType<typeof useEventProjects>
  planHref: string | undefined
}) {
  const results = runResults({
    previous:
      props.lastRun.state.kind === "ready"
        ? props.lastRun.state.previous
        : null,
    currentRun: props.runInputs.runs.currentRun,
    nextRun: props.runInputs.runs.nextRun,
    targets:
      eventProjects.status === "ready"
        ? eventProjects.projects.flatMap(({ project }) =>
            project.target ? [project.target] : []
          )
        : [],
    nowMs: props.nowMs,
  })
  if (!results) return null
  return (
    <RunResultsCard
      onSeeDetails={() => props.onSelectTab("run")}
      planHref={planHref}
      progression={rosterProgression(props.eventBoard.roster, props.event.id)}
      results={results}
      schedule={props.event}
    />
  )
}

/** Plan before the event has a team: "No plan yet", with Plan this event where it can be used
 *  (the button above the tabs is far from here on a long page, LE audit 2 P3); elsewhere the copy
 *  asks for nothing. */
function PlanEmptyState({ planHref }: { planHref: string | undefined }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <EmptyState
      actions={
        planHref ? (
          <Button asChild>
            <Link to={planHref}>{t("planWizard.open")}</Link>
          </Button>
        ) : undefined
      }
      description={t(
        planHref
          ? "planTab.empty.description"
          : "planTab.empty.noPlanDescription"
      )}
      testId="plan-tab-empty"
      title={t("planTab.empty.title")}
    />
  )
}

/** The tab strip's end (audit E1, feedback Dec 10): the plan wizard button and the "More actions"
 *  menu (Share image, projects). */
function ActionRow({
  compact = false,
  ...props
}: LegendaryEventPageViewModel & { compact?: boolean }) {
  const teams = props.teams.state
  return (
    <div className="flex items-center justify-end gap-2">
      <LegendaryEventPlanEntry
        compact={compact}
        eventId={props.event.id}
        share={
          hasShareImageContent(props.progressGrid, teams)
            ? {
                event: props.event,
                name: props.name,
                progressGrid: props.progressGrid,
                teams: props.teams,
              }
            : undefined
        }
        showButton={
          props.runInputs.enabled && props.lifecycle.state !== "archived"
        }
        teams={teams.kind === "ready" ? teams.plan.teams : undefined}
      />
    </div>
  )
}

/** One tab's content column. The Overview panel keeps its earlier test id. */
function TabPanel({
  tab,
  children,
}: {
  tab: LegendaryEventTab
  children: ReactNode
}) {
  return (
    <div
      className="flex min-w-0 flex-col gap-6"
      data-tab={tab}
      id={`le-tab-${tab}`}
      data-testid={
        tab === "overview"
          ? "legendary-event-overview"
          : `legendary-event-${tab}-tab`
      }
    >
      {children}
    </div>
  )
}

/**
 * The Teams tab's board, mounted only on that tab: every lane's default Suggest teams proposals are
 * worked out here once, for the lanes' Suggest teams counts and the board's "No team" marks.
 */
function TeamsTabBoard({
  props,
  shown,
  isMobile,
  onViewBattles,
}: {
  props: LegendaryEventPageViewModel
  shown: readonly LegendaryEventLaneId[]
  isMobile: boolean
  onViewBattles: (laneId: LegendaryEventLaneId) => void
}) {
  const unitName = useUnitName()
  const nameOfUnit = useCallback(
    (unit: { id: string }) => unitName("Character", unit.id),
    [unitName]
  )
  const suggestions = useLaneSuggestionStates(
    props.event,
    shown,
    {
      eventId: props.teams.eventId,
      state: props.teams.state,
      run: props.teams.run,
      estimates: props.teams.estimates,
      progressByLane: props.teams.progressByLane,
      goalUnitIds: props.teams.goals.goalUnitIds,
    },
    nameOfUnit
  )
  const tokensView = props.tokens.view
  const runOrder = useMemo(
    () =>
      tokensView.kind === "ready"
        ? teamRunOrder(tokensView.plan.tokens)
        : undefined,
    [tokensView]
  )
  return (
    <>
      <EventBoard
        catalog={props.eventBoard}
        event={props.event}
        laneFigures={(laneId) => (
          <LaneOverviewFigures
            isMobile={isMobile}
            lane={props.event[laneId]}
            laneId={laneId}
            potential={props.potentials[laneId]}
          />
        )}
        laneBattles={(laneId) => (
          <LaneBattlesLink
            lane={props.event[laneId]}
            laneId={laneId}
            onViewBattles={() => onViewBattles(laneId)}
          />
        )}
        laneIds={shown}
        laneSuggestedObjectives={(laneId) =>
          suggestedObjectives(suggestions[laneId])
        }
        onOpenLeaderboards={() => props.onSelectTab("leaderboards")}
        onAddTeam={(laneId, objectiveIndexes) =>
          props.teamEditor.openTeamEditor({
            laneId,
            memberUnitIds: [],
            objectiveIndexes,
          })
        }
        progressGrid={props.progressGrid}
        teams={props.teams.state}
        unitPower={props.teams.unitPower}
      />
      {/* The saved teams, a section of their own under the board (feedback Dec 10). */}
      <SelectedTeams
        editor={props.teamEditor}
        event={props.event}
        laneIds={shown}
        runOrder={runOrder}
        suggestions={suggestions}
        teams={props.teams}
      />
    </>
  )
}
