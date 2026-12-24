import { useCallback, useDeferredValue, useMemo, useState } from "react"
import { Navigate, useParams } from "react-router"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { toast } from "@workspace/ui/lib/toast"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  useClearEstimateConfig,
  useLegendaryEvent,
  useLegendaryEventBattles,
  useLegendaryEventProgress,
  useLegendaryEventRoster,
  useLegendaryEventSyncTimes,
  useLegendaryEventUnits,
  useMinuteNow,
  teamDepthForRun,
  teamUnitIdsByLane,
  useTeamDisplayName,
  LEGENDARY_EVENT_LANE_IDS,
} from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import {
  useAnnotations,
  useLegendaryEventPlan,
  useShowPaidOptions,
} from "@/features/legendary-event-plan"
import {
  gridStopTeam,
  tokenMarkOutcome,
  useTokenMissionsSource,
  useTokenPlan,
} from "@/features/legendary-event-tokens"
import type {
  BonusMissHandler,
  MarkTokenHandler,
  StopTeamHandler,
  TokenShownHandler,
} from "@/features/legendary-event-tokens"
import {
  usePlanningSettings,
  watchesDailyAds,
} from "@/entities/planning-setting"
import { useAnalyticsActions } from "@/shared/analytics"
import { useTourPageSteps } from "@/shared/tour"
import { useUnitName } from "@/shared/unit-name"
import { useUnitPowerContext } from "@/shared/unit-power"

import { LegendaryEventPageView } from "./legendary-event-page-view"
import {
  buildClearEstimates,
  buildLeaderboardRows,
  buildProgressGridViewModel,
  buildRewardOutlookViewModel,
  buildRunStatusViewModel,
  readValue,
} from "../../model/legendary-event/legendary-event-page.view-model"
import type { LegendaryEventPageViewModel } from "../../model/legendary-event/legendary-event-page.view-model"
import type { LegendaryEventTab } from "../../model/legendary-event/legendary-event-tabs"
import { useLegendaryEventTutorial } from "./legendary-event.tutorial"
import { useLastRun } from "../../model/legendary-event/overview/use-last-run"
import {
  mergeShownObjectiveSelection,
  shownObjectiveSelection,
} from "../../model/legendary-event/leaderboard/leaderboard.view-model"
import { useLaneJump } from "./use-lane-jump"
import { useReportTabViewed } from "../../model/legendary-event/use-report-tab-viewed"
import { useLaneSelection } from "../../model/legendary-event/use-lane-selection"
import { useLanePotentials } from "../../model/legendary-event/use-lane-potentials"
import { useCreateGoalFromRow } from "../../model/legendary-event/use-create-goal-from-row"
import {
  tokenActionEstimateContext,
  tokenBattleSnapshot,
  tokenResultEvent,
} from "../../model/legendary-event/token-result-analytics"
import { useShownTokens } from "../../model/legendary-event/use-shown-tokens"
import {
  bonusMissBattles,
  forgetBonusMiss,
  rememberBonusMiss,
} from "../../model/legendary-event/bonus-miss-memory"
import {
  rememberMarkDepth,
  stoppedTeamBattles,
  takeMarkDepth,
} from "../../model/legendary-event/token-action-memory"
import { useEventGoals } from "../../model/legendary-event/use-event-goals"
import { useEventRuns } from "../../model/legendary-event/use-event-runs"
import {
  useImpactTeamName,
  useUpgradeImpact,
} from "../../model/legendary-event/use-upgrade-impact"
import { useWhatIf } from "../../model/legendary-event/use-what-if"
import { buildMarksByLane } from "../../model/legendary-event/progress/progress-marks"
import type { ProgressMarksViewModel } from "../../model/legendary-event/progress/progress-marks"
import { useTeamEditorLauncher } from "../../model/legendary-event/teams/team-editor-launcher"
import {
  buildTeamsSectionState,
  pickerGoalsPreview,
} from "../../model/legendary-event/teams/teams.view-model"

/** `/legendary-events/:eventId`: computes the page's view model once and renders the tab-strip
 *  page (design D3). An unknown id replaces the route with the hub. The selected tab and lane are the
 *  `tab` and `lane` query parameters (replace history), which navigation to another event does not carry. The
 *  content is keyed by the event id, so the leaderboard's filters and toggles (and every read)
 *  start fresh on each event instead of carrying over. */
export function LegendaryEventPage() {
  const { eventId = "" } = useParams()
  return <LegendaryEventPageContent eventId={eventId} key={eventId} />
}

const NO_LANES: readonly LegendaryEventLaneId[] = []

function LegendaryEventPageContent({ eventId }: { eventId: string }) {
  const { t } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const event = useLegendaryEvent(eventId)
  // The run status, token plan and timing lines count down, so the page follows every minute.
  const nowMs = useMinuteNow()
  const progress = useLegendaryEventProgress(eventId)
  const unitName = useUnitName()
  const syncTimes = useLegendaryEventSyncTimes()
  const lanes = useLaneSelection(isMobile)
  // The run tab opens first while the event is active (spec: the run tab is the active default).
  // Fixed once the lifecycle is known: a run window ending while the page is open must not move a
  // user on the default tab (left out of the URL) to another tab.
  const liveDefaultTab: LegendaryEventTab | undefined = event.lifecycle
    ? event.lifecycle.state === "active"
      ? "run"
      : "overview"
    : undefined
  const [pinnedDefaultTab, setPinnedDefaultTab] = useState(liveDefaultTab)
  if (pinnedDefaultTab === undefined && liveDefaultTab !== undefined) {
    setPinnedDefaultTab(liveDefaultTab)
  }
  const defaultTab = pinnedDefaultTab ?? liveDefaultTab ?? "overview"
  const { selectedTab, selectTab, jumpToLane, openTeams, viewPlan } =
    useLaneJump(defaultTab, lanes)
  useReportTabViewed(eventId, selectedTab, event.lifecycle !== undefined)
  // Shared by every view of the leaderboard; discarded when the page unmounts.
  const [leaderboardQuery, setLeaderboardQuery] = useState("")
  const [onlyUnlocked, setOnlyUnlocked] = useState(false)
  const [onlyInTeams, setOnlyInTeams] = useState(false)
  const [deductScored, setDeductScored] = useState(true)
  const [selectedObjectives, setSelectedObjectives] = useState<
    ReadonlySet<string>
  >(() => new Set())
  const unitsRead = useLegendaryEventUnits()
  const units = readValue(unitsRead)
  const roster = readValue(useLegendaryEventRoster())
  const progressValue = readValue(progress)
  // Read once: the clear estimates and the team cards share it, so its tables are built once.
  const unitPowerRead = useUnitPowerContext()
  const clearEstimateConfig = useClearEstimateConfig(unitPowerRead)
  const unitPower = readValue(unitPowerRead)
  const battlesRead = useLegendaryEventBattles(eventId)
  const battles = readValue(battlesRead)
  const syncedEntry =
    typeof progressValue === "object" ? progressValue : undefined
  const eventData = event.status === "ready" ? event.data : undefined
  const runs = useEventRuns(event, syncedEntry, roster)
  const plan = useLegendaryEventPlan({ eventId, run: runs.run })
  // Show paid options is an account preference: it replaces the plan's own (legacy) copy everywhere
  // the plan feeds a figure. Until the account's value has loaded (or when its read failed) the
  // plan's own copy stands, so the defaults never override it.
  const paid = useShowPaidOptions()
  const accountPaid =
    paid.loading || paid.failed ? undefined : paid.showPaidOptions
  const paidPlanQuery = useMemo(
    () =>
      plan.query.data &&
      accountPaid !== undefined &&
      plan.query.data.showPaidOptions !== accountPaid
        ? {
            ...plan.query,
            data: { ...plan.query.data, showPaidOptions: accountPaid },
          }
        : plan.query,
    [plan.query, accountPaid]
  )
  // A mark tap changes the plan's annotations: the token plans (Next token, Run status, What if)
  // re-plan the event in a deferred render, after the tapped cell has painted (feedback Dec 10:
  // input delay in the phone Edit marks sheet).
  const tokenPlanQuery = useDeferredValue(paidPlanQuery)
  const annotations = useAnnotations(eventId)
  const teamEditor = useTeamEditorLauncher()
  const marksByLane = useMemo(
    () => buildMarksByLane(annotations.annotations, syncedEntry),
    [annotations.annotations, syncedEntry]
  )
  const progressGrid = useMemo(
    () =>
      eventData
        ? buildProgressGridViewModel(eventData, progressValue)
        : ({ kind: "loading" } as const),
    [eventData, progressValue]
  )
  const leaderboardRows = useMemo(
    () =>
      eventData
        ? buildLeaderboardRows(eventData, units, roster, progressGrid)
        : ({ kind: "loading" } as const),
    [eventData, units, roster, progressGrid]
  )
  const clearEstimates = useMemo(
    () =>
      eventData
        ? buildClearEstimates({
            event: eventData,
            config: clearEstimateConfig,
            battles,
            roster,
            units,
          })
        : ({ kind: "pending" } as const),
    [eventData, clearEstimateConfig, battles, roster, units]
  )

  // Stage 6: goals. The preview feeds only the leaderboards' ownership, rarity, rank and Clears and
  // the picker; points, team cards, upgrade impact and suggestions stay on the synced roster.
  const { captureEvent } = useAnalyticsActions()
  const [goalsPreview, setGoalsPreview] = useState(false)
  const syncedRoster = Array.isArray(roster) ? roster : undefined
  const {
    byUnit: goalTargetsByUnit,
    availability: previewAvailability,
    initialRarityOf,
    preview,
    goalUnitIds,
    goalLines,
  } = useEventGoals({
    eventData,
    units: Array.isArray(units) ? units : undefined,
    roster: syncedRoster,
    rosterPending: roster === "loading",
  })
  const previewOn =
    goalsPreview && previewAvailability === "ready" && preview !== undefined
  const leaderboardRoster = previewOn ? preview.roster : roster
  const previewLeaderboardRows = useMemo(
    () =>
      eventData && previewOn
        ? buildLeaderboardRows(
            eventData,
            units,
            leaderboardRoster,
            progressGrid
          )
        : undefined,
    [eventData, previewOn, units, leaderboardRoster, progressGrid]
  )
  const previewEstimates = useMemo(
    () =>
      eventData && preview
        ? buildClearEstimates({
            event: eventData,
            config: clearEstimateConfig,
            battles,
            roster: preview.roster,
            units,
          })
        : undefined,
    [eventData, preview, clearEstimateConfig, battles, units]
  )
  const changeGoalsPreview = useCallback(
    (enabled: boolean, surface: "leaderboard" | "picker") => {
      if (surface === "leaderboard") setGoalsPreview(enabled)
      captureEvent({
        type: "legendary_event_goals_preview_toggled",
        eventId,
        enabled,
        surface,
      })
    },
    [captureEvent, eventId]
  )
  const createGoalFromRow = useCreateGoalFromRow(eventId, syncedRoster)
  // Run history (design D6–D9): the previous run's card and each team's last-run clear.
  const runHistory = useLastRun(eventId, event, plan, {
    progress: progressValue,
    roster,
  })
  const upgradeImpact = useUpgradeImpact({
    eventData,
    // Plan without teams is one empty state, so Upgrade impact has nothing to show there.
    laneIds:
      selectedTab === "plan" && (plan.query.data?.teams.length ?? 0) > 0
        ? LEGENDARY_EVENT_LANE_IDS
        : NO_LANES,
    planEnabled: plan.enabled,
    planData: plan.query.data,
    units: Array.isArray(units) ? units : undefined,
    progressPending: progressValue === "loading",
    clearEstimates,
    run: runs.run,
    progressGrid,
    initialRarityOf,
  })
  const impactTeamName = useImpactTeamName(eventData, plan.query.data)
  const progressObservedAtMs =
    syncTimes.status === "ready" ? syncTimes.data.progressObservedAtMs : null
  const missionsSource = useTokenMissionsSource(
    eventData,
    Array.isArray(units) ? units : undefined,
    Array.isArray(battles) ? battles : undefined
  )
  const { settings: accountSettings } = usePlanningSettings()
  // The teams a Stop here ended this run (local memory): Close the gap never re-offers the battle.
  // Read again whenever the plan's teams change, which every Stop here, Undo and Clear marks does.
  const deferredTeams = tokenPlanQuery.data?.teams
  const stoppedTeams = useMemo(
    () =>
      stoppedTeamBattles(eventId, runs.run, (teamId) => {
        const team = deferredTeams?.find((entry) => entry.id === teamId)
        return team
          ? (teamDepthForRun(team, runs.run)?.expectedBattleClears ?? null)
          : null
      }),
    [eventId, runs.run, deferredTeams]
  )
  // The bonus attempts a team didn't clear this run (local memory), read again after each Didn't
  // clear or Undo, and when the event or run changes.
  const bonusMissKey = `${eventId}:${runs.run}`
  const [bonusMissState, setBonusMissState] = useState(() => ({
    key: bonusMissKey,
    misses: bonusMissBattles(eventId, runs.run),
  }))
  if (bonusMissState.key !== bonusMissKey) {
    setBonusMissState({
      key: bonusMissKey,
      misses: bonusMissBattles(eventId, runs.run),
    })
  }
  const bonusMisses = bonusMissState.misses
  const tokenPlanArgs = {
    event: eventData,
    lifecycle: event.lifecycle,
    nowMs,
    progress: progressValue,
    progressObservedAtMs,
    watchAds: watchesDailyAds(accountSettings),
    plan: {
      enabled: plan.enabled,
      status: tokenPlanQuery.status,
      data: tokenPlanQuery.data,
    },
    resolution: runs.resolution,
    eventUnit: runs.ownedEventUnit,
    estimates: clearEstimates,
    missions: missionsSource,
    stoppedTeams,
    bonusMisses,
  }
  const tokenPlan = useTokenPlan(tokenPlanArgs)
  // The forecast once the event units' goals are done, for Run status's second figure (LE audit 3,
  // W3: the wizard promises the goals-done figure, the page counts the synced roster).
  // Same roster as the goals preview, so its estimates are reused once the preview is ready.
  const goalsEstimates =
    previewAvailability === "ready" ? previewEstimates : undefined
  const goalsTokenPlan = useTokenPlan({
    ...tokenPlanArgs,
    event: goalsEstimates ? eventData : undefined,
    estimates: goalsEstimates ?? clearEstimates,
  })
  const potentials = useLanePotentials(eventData, units, progressGrid, {
    clearEstimates,
    plan: tokenPlanQuery.data,
    run: runs.run,
  })

  // A record cached before rewards were served lacks them until the next catalog sync.
  const rewards = eventData?.rewards
  const runStatus = useMemo(
    () =>
      buildRunStatusViewModel({
        progress,
        rewards,
        unit: runs.eventUnit,
        progressObservedAtMs,
        nowMs,
      }),
    [progress, rewards, runs.eventUnit, progressObservedAtMs, nowMs]
  )
  const outlook = useMemo(
    () =>
      buildRewardOutlookViewModel({
        rewards,
        progress: progressValue,
        unit: runs.eventUnit,
        resolution: runs.resolution,
        plan: paidPlanQuery,
        planEnabled: plan.enabled,
      }),
    [
      rewards,
      progressValue,
      runs.eventUnit,
      runs.resolution,
      paidPlanQuery,
      plan.enabled,
    ]
  )
  const teamsState = useMemo(
    () =>
      buildTeamsSectionState({
        enabled: plan.enabled,
        query: plan.query,
        units,
        retryUnits: unitsRead.retry,
        roster,
        runPending: progressValue === "loading",
      }),
    [plan.enabled, plan.query, units, unitsRead.retry, roster, progressValue]
  )
  const nameOfUnit = useCallback(
    (unit: { id: string }) => unitName("Character", unit.id),
    [unitName]
  )
  const whatIf = useWhatIf({
    eventId,
    tokenPlan: tokenPlanArgs,
    runStatus: { rewards, unit: runs.eventUnit, progressObservedAtMs, nowMs },
    baseView: tokenPlan,
    baseRunStatus: runStatus,
    // A ticked battle's tokens: saved teams, then Suggest teams for the gaps (feedback Dec 10).
    covers: {
      event: eventData,
      eventId,
      state: teamsState,
      run: runs.run,
      estimates: clearEstimates,
      progressByLane:
        progressGrid.kind === "ready" ? progressGrid.lanes : undefined,
      goalUnitIds,
      nameOf: nameOfUnit,
    },
  })
  useTourPageSteps(
    useLegendaryEventTutorial(selectTab, {
      hasLastRun: runHistory.hasLastRun,
      // Plan is one empty state until the event has a team: no Token plan or Upgrade impact.
      planEmpty:
        teamsState.kind === "ready" && teamsState.plan.teams.length === 0,
    })
  )
  const teamUnitIds = useMemo(
    () =>
      teamsState.kind === "ready"
        ? teamUnitIdsByLane(teamsState.plan.teams)
        : undefined,
    [teamsState]
  )
  const { openTeamEditor } = teamEditor
  const addToTeam = useCallback(
    (unitId: string, laneId: LegendaryEventLaneId) =>
      openTeamEditor({ laneId, memberUnitIds: [unitId] }),
    [openTeamEditor]
  )
  const changeLeaderboardPreview = useCallback(
    (enabled: boolean) => changeGoalsPreview(enabled, "leaderboard"),
    [changeGoalsPreview]
  )
  const { markCell, markBattle, markTokenWithUndo, markBattleWithUndo } =
    annotations
  const markCellVoid = useCallback<ProgressMarksViewModel["onMarkCell"]>(
    (laneId, battleIndex, objectiveId, status) =>
      void markCell(laneId, battleIndex, objectiveId, status),
    [markCell]
  )
  const planTeams = plan.query.data?.teams
  const { setDepth, revertDepth, setObjectives } = plan
  const teamDisplayName = useTeamDisplayName()
  // Stop here on a whole battle of the grid ends the team the plan sends there before it, as the
  // Next token card's Stop here does (apps#1102); Clear marks or Undo puts its depth back.
  const stopBattleTeam = useCallback(
    (
      laneId: LegendaryEventLaneId,
      battle: Parameters<ProgressMarksViewModel["onMarkBattle"]>[1]
    ) => {
      if (tokenPlan.kind !== "ready" || !eventData) return false
      const depthOf = (id: string) =>
        tokenPlan.depthByTeam.get(id)?.depth ?? null
      const teamId = gridStopTeam({
        laneId,
        battleIndex: battle.index,
        cleared: battle.cleared,
        tokens: tokenPlan.plan.tokens,
        teams: (planTeams ?? []).toSorted((a, b) => a.sortOrder - b.sortOrder),
        depthOf,
      })
      const team = planTeams?.find((entry) => entry.id === teamId)
      if (!team) return false
      const depthBefore = tokenPlan.depthByTeam.get(team.id)
      const shown = {
        ...tokenActionEstimateContext(
          clearEstimates,
          laneId,
          team,
          depthBefore?.estimated ?? false
        ),
        source: "grid" as const,
      }
      const previousDepth =
        teamDepthForRun(team, runs.run)?.expectedBattleClears ?? null
      // The depth first, as the card's Stop here: the plan re-plans while the marks are in flight.
      void setDepth(team, battle.index, shown)
      const undoMarks = markBattleWithUndo(laneId, battle, "stopHere")
      rememberMarkDepth(eventId, {
        run: runs.run,
        laneId,
        battleIndex: battle.index,
        teamId: team.id,
        depth: battle.index,
        previous: previousDepth,
      })
      toast.success(
        t("tokenPlan.nextToken.toasts.depth", {
          team: teamDisplayName(team, eventData[laneId], planTeams ?? []),
          depth: battle.index,
        }),
        {
          action: {
            label: t("tokenPlan.nextToken.toasts.undo"),
            onClick: () => {
              takeMarkDepth(eventId, {
                run: runs.run,
                laneId,
                battleIndex: battle.index,
              })
              void revertDepth(team, previousDepth)
              undoMarks()
            },
          },
        }
      )
      return true
    },
    [
      clearEstimates,
      eventData,
      eventId,
      markBattleWithUndo,
      planTeams,
      revertDepth,
      runs.run,
      setDepth,
      t,
      teamDisplayName,
      tokenPlan,
    ]
  )
  // Clear marks on a battle a Stop here marked also puts back the depth it set (LE audit 4, R4): the
  // action no longer changes a team for good behind the player's back.
  const markBattleVoid = useCallback<ProgressMarksViewModel["onMarkBattle"]>(
    (laneId, battle, status) => {
      if (status === "stopHere" && stopBattleTeam(laneId, battle)) return
      void markBattle(laneId, battle, status)
      if (status === "stopHere") return
      const remembered = takeMarkDepth(
        eventId,
        { run: runs.run, laneId, battleIndex: battle.index },
        { markedOnly: true }
      )
      const team = planTeams?.find((entry) => entry.id === remembered?.teamId)
      if (
        remembered &&
        team &&
        teamDepthForRun(team, runs.run)?.expectedBattleClears ===
          remembered.depth
      ) {
        void revertDepth(team, remembered.previous)
      }
    },
    [eventId, markBattle, planTeams, revertDepth, runs.run, stopBattleTeam]
  )
  const shownTokens = useShownTokens(eventId, runs.run, progressValue)
  const markTokenVoid = useCallback<MarkTokenHandler>(
    (laneId, battleIndex, objectiveIds, status, teamId, teamName) => {
      const team = planTeams?.find((entry) => entry.id === teamId)
      const outcome = tokenMarkOutcome({
        status,
        teamId,
        laneId,
        battleIndex,
        clearedIds: objectiveIds,
        teams: planTeams ?? [],
        depthOf: (id) =>
          tokenPlan.kind === "ready"
            ? (tokenPlan.depthByTeam.get(id)?.depth ?? null)
            : null,
      })
      const depthBefore =
        tokenPlan.kind === "ready"
          ? tokenPlan.depthByTeam.get(teamId)
          : undefined
      const shown = tokenActionEstimateContext(
        clearEstimates,
        laneId,
        team,
        depthBefore?.estimated ?? false
      )
      const previousDepth = team
        ? (teamDepthForRun(team, runs.run)?.expectedBattleClears ?? null)
        : null
      const dropped = team !== undefined && outcome.depth !== null
      const dropsObjectives =
        team !== undefined && outcome.dropObjectives.length > 0
      // A Stop here that drops objectives marks only those cells, never the battle's defeat-all.
      const markIds = dropsObjectives
        ? outcome.dropObjectives.map((index) => index + 1)
        : objectiveIds
      shownTokens.forget({ laneId, battleIndex })
      if (dropped) void setDepth(team, outcome.depth, shown)
      if (dropsObjectives) {
        void setObjectives(
          team,
          team.objectiveIndexes.filter(
            (index) => !outcome.dropObjectives.includes(index)
          )
        )
      }
      const undoMarks = outcome.markCells
        ? markTokenWithUndo(laneId, battleIndex, markIds, status)
        : null
      // A Stop here's depth is remembered so Close the gap never offers the battle to the team again
      // (apps#1102), and, when it marked the cells, so Clear marks puts the depth back.
      if (dropped && (outcome.markCells || status === "stopHere")) {
        rememberMarkDepth(eventId, {
          run: runs.run,
          laneId,
          battleIndex,
          teamId,
          depth: outcome.depth ?? 0,
          previous: previousDepth,
          ...(outcome.markCells ? {} : { cellsMarked: false }),
        })
      }
      // Say what the action did, with Undo (LE audit 4, R4 and R5).
      const lane = t(`lanes.${laneId}`)
      const battle = battleIndex + 1
      // A Stop here that also marked the battle says so: no other team reaches it (REQ-305).
      const message = dropped
        ? t(
            outcome.markCells
              ? "tokenPlan.nextToken.toasts.depthStopHere"
              : "tokenPlan.nextToken.toasts.depth",
            { team: teamName, depth: outcome.depth, lane, battle }
          )
        : dropsObjectives
          ? t("tokenPlan.nextToken.toasts.objectives", {
              team: teamName,
              count: outcome.dropObjectives.length,
            })
          : t(
              status === "maybeClear"
                ? "tokenPlan.nextToken.toasts.maybe"
                : "tokenPlan.nextToken.toasts.stopHere",
              { lane, battle }
            )
      toast.success(message, {
        action: {
          label: t("tokenPlan.nextToken.toasts.undo"),
          onClick: () => {
            if (team && dropped) {
              takeMarkDepth(eventId, { run: runs.run, laneId, battleIndex })
              void revertDepth(team, previousDepth)
            }
            if (team && dropsObjectives) {
              void setObjectives(team, team.objectiveIndexes)
            }
            undoMarks?.()
          },
        },
      })
      captureEvent(
        tokenResultEvent({
          eventId,
          run: runs.run,
          laneId,
          battleIndex,
          action: status,
          shown,
          battle: tokenBattleSnapshot(
            clearEstimates,
            laneId,
            battleIndex,
            shown
          ),
          depthBefore,
          depthAfter: dropped ? outcome.depth : (depthBefore?.depth ?? null),
          otherTeamReaches: !outcome.markCells,
        })
      )
    },
    [
      captureEvent,
      clearEstimates,
      eventId,
      markTokenWithUndo,
      planTeams,
      revertDepth,
      runs.run,
      setDepth,
      setObjectives,
      shownTokens,
      t,
      tokenPlan,
    ]
  )
  // Try another team: the player ends the token's team before this battle (no cells marked), so its
  // depth becomes the battles before it and the plan moves on to other teams.
  const stopTeamVoid = useCallback<StopTeamHandler>(
    (laneId, battleIndex, teamId, teamName) => {
      const team = planTeams?.find((entry) => entry.id === teamId)
      if (!team || battleIndex < 1) return
      const depthBefore =
        tokenPlan.kind === "ready"
          ? tokenPlan.depthByTeam.get(teamId)
          : undefined
      const shown = tokenActionEstimateContext(
        clearEstimates,
        laneId,
        team,
        depthBefore?.estimated ?? false
      )
      const previousDepth =
        teamDepthForRun(team, runs.run)?.expectedBattleClears ?? null
      shownTokens.forget({ laneId, battleIndex })
      void setDepth(team, battleIndex, shown)
      // Close the gap never offers the battle back to the team it ended (apps#1102).
      rememberMarkDepth(eventId, {
        run: runs.run,
        laneId,
        battleIndex,
        teamId,
        depth: battleIndex,
        previous: previousDepth,
        cellsMarked: false,
      })
      toast.success(
        t("tokenPlan.nextToken.toasts.depth", {
          team: teamName,
          depth: battleIndex,
        }),
        {
          action: {
            label: t("tokenPlan.nextToken.toasts.undo"),
            onClick: () => {
              takeMarkDepth(eventId, { run: runs.run, laneId, battleIndex })
              void revertDepth(team, previousDepth)
            },
          },
        }
      )
      captureEvent(
        tokenResultEvent({
          eventId,
          run: runs.run,
          laneId,
          battleIndex,
          action: "stopEarly",
          shown,
          battle: tokenBattleSnapshot(
            clearEstimates,
            laneId,
            battleIndex,
            shown
          ),
          depthBefore,
          depthAfter: battleIndex,
          otherTeamReaches: false,
        })
      )
    },
    [
      captureEvent,
      clearEstimates,
      eventId,
      planTeams,
      revertDepth,
      runs.run,
      setDepth,
      shownTokens,
      t,
      tokenPlan,
    ]
  )
  // Didn't clear on a bonus attempt: the team won't try that battle (or a later one) again this
  // run, with Undo; logged as a failed token so estimates past the depth can be refitted.
  const bonusMissVoid = useCallback<BonusMissHandler>(
    (attempt) => {
      const miss = {
        run: runs.run,
        laneId: attempt.laneId,
        battleIndex: attempt.battleIndex,
        teamId: attempt.teamId,
      }
      const refresh = () =>
        setBonusMissState({
          key: `${eventId}:${runs.run}`,
          misses: bonusMissBattles(eventId, runs.run),
        })
      const team = planTeams?.find((entry) => entry.id === attempt.teamId)
      const depthBefore =
        tokenPlan.kind === "ready"
          ? tokenPlan.depthByTeam.get(attempt.teamId)
          : undefined
      const shown = tokenActionEstimateContext(
        clearEstimates,
        attempt.laneId,
        team,
        depthBefore?.estimated ?? false
      )
      rememberBonusMiss(eventId, miss)
      refresh()
      shownTokens.forget(attempt)
      toast.success(
        t("tokenPlan.nextToken.bonus.missToast", {
          team: attempt.teamName,
          lane: t(`lanes.${attempt.laneId}`),
          battle: attempt.battleIndex + 1,
        }),
        {
          action: {
            label: t("tokenPlan.nextToken.toasts.undo"),
            onClick: () => {
              forgetBonusMiss(eventId, miss)
              refresh()
            },
          },
        }
      )
      captureEvent(
        tokenResultEvent({
          eventId,
          run: runs.run,
          laneId: attempt.laneId,
          battleIndex: attempt.battleIndex,
          action: "stopHere",
          shown,
          battle: tokenBattleSnapshot(
            clearEstimates,
            attempt.laneId,
            attempt.battleIndex,
            shown
          ),
          depthBefore,
          depthAfter: depthBefore?.depth ?? null,
          otherTeamReaches: false,
        })
      )
    },
    [
      captureEvent,
      clearEstimates,
      eventId,
      planTeams,
      runs.run,
      shownTokens,
      t,
      tokenPlan,
    ]
  )
  // Remembers the shown Next token so a later sync that clears it is logged as a success.
  const rememberShownToken = useCallback<TokenShownHandler>(
    (token) => {
      const team = planTeams?.find((entry) => entry.id === token.teamId)
      if (!team) return
      const depth =
        tokenPlan.kind === "ready"
          ? tokenPlan.depthByTeam.get(token.teamId)
          : undefined
      const shown = tokenActionEstimateContext(
        clearEstimates,
        token.laneId,
        team,
        depth?.estimated ?? false
      )
      shownTokens.remember({
        run: runs.run,
        laneId: token.laneId,
        battleIndex: token.battleIndex,
        teamId: token.teamId,
        clearedIds: token.clearedIds,
        depth: depth?.depth ?? null,
        depthManual: depth ? !depth.estimated : false,
        shown,
        battle: tokenBattleSnapshot(
          clearEstimates,
          token.laneId,
          token.battleIndex,
          shown
        ),
      })
    },
    [clearEstimates, planTeams, runs.run, shownTokens, tokenPlan]
  )
  const pickerPreview = useCallback(
    (laneId: LegendaryEventLaneId) =>
      pickerGoalsPreview(laneId, {
        enabled: goalsPreview,
        available: previewAvailability === "ready",
        preview,
        estimates: previewEstimates,
        onToggle: (enabled) => changeGoalsPreview(enabled, "picker"),
      }),
    [
      goalsPreview,
      previewAvailability,
      preview,
      previewEstimates,
      changeGoalsPreview,
    ]
  )
  const marksEditable = annotations.enabled && plan.query.data !== undefined
  const syncedAtMs =
    syncTimes.status === "ready" ? syncTimes.data.syncedAtMs : undefined
  const lifecycle = event.lifecycle
  const viewModel = useMemo((): LegendaryEventPageViewModel | null => {
    if (!eventData || !lifecycle) return null
    return {
      event: eventData,
      name: unitName("Character", eventData.id),
      lifecycle,
      nowMs,
      runStatus,
      outlook,
      runInputs: { enabled: plan.enabled, runs: runs.resolution },
      syncedAtMs,
      selectedTab,
      onSelectTab: selectTab,
      lanes,
      onJumpToLane: jumpToLane,
      onOpenTeams: openTeams,
      onViewPlan: viewPlan,
      leaderboard: {
        ...(previewLeaderboardRows ?? leaderboardRows),
        query: leaderboardQuery,
        onQueryChange: setLeaderboardQuery,
        onlyUnlocked,
        onOnlyUnlockedChange: setOnlyUnlocked,
        onlyInTeams,
        onOnlyInTeamsChange: setOnlyInTeams,
        teamUnitIds,
        deductScored,
        onDeductScoredChange: setDeductScored,
        // A hidden lane's objective chips no longer filter (spec: one lane selection).
        selectedObjectives: shownObjectiveSelection(
          eventData,
          lanes.shown,
          selectedObjectives
        ),
        onSelectedObjectivesChange: (next) =>
          setSelectedObjectives((current) =>
            mergeShownObjectiveSelection(eventData, lanes.shown, current, next)
          ),
        clears:
          previewOn && previewEstimates ? previewEstimates : clearEstimates,
        onAddToTeam: teamsState.kind === "ready" ? addToTeam : undefined,
        goals: {
          previewEnabled: goalsPreview,
          availability: previewAvailability,
          onPreviewChange: changeLeaderboardPreview,
          previewed: previewOn ? preview.previewed : new Set(),
          badgeLines: goalLines,
          onCreateGoal: createGoalFromRow,
        },
      },
      progressGrid,
      marks: {
        editable: marksEditable,
        byLane: marksByLane,
        onMarkCell: markCellVoid,
        onMarkBattle: markBattleVoid,
      },
      whatIf,
      tokens: {
        view: tokenPlan,
        goalsView: goalsEstimates ? goalsTokenPlan : undefined,
        onMarkToken: marksEditable ? markTokenVoid : undefined,
        onStopTeam: marksEditable ? stopTeamVoid : undefined,
        onBonusMiss: marksEditable ? bonusMissVoid : undefined,
        onTokenShown: marksEditable ? rememberShownToken : undefined,
        run: runs.run,
        onOpenTeams: openTeams,
      },
      teams: {
        state: teamsState,
        run: runs.run,
        actions: plan,
        estimates: clearEstimates,
        unitPower,
        eventId,
        lastRunClears: runHistory.lastRunClears,
        progressByLane:
          progressGrid.kind === "ready" ? progressGrid.lanes : undefined,
        goals: { goalLines, goalUnitIds, pickerPreview },
      },
      teamEditor,
      lastRun: runHistory.lastRun,
      upgradeImpact: upgradeImpact
        ? {
            byLane: upgradeImpact,
            goalTargets: goalTargetsByUnit,
            teamName: impactTeamName,
          }
        : null,
      battlesRead,
      potentials,
      eventBoard: { units, roster: syncedRoster },
    }
  }, [
    eventData,
    lifecycle,
    unitName,
    nowMs,
    runStatus,
    outlook,
    plan,
    runs.resolution,
    runs.run,
    syncedAtMs,
    selectedTab,
    selectTab,
    lanes,
    jumpToLane,
    viewPlan,
    previewLeaderboardRows,
    leaderboardRows,
    leaderboardQuery,
    onlyUnlocked,
    onlyInTeams,
    teamUnitIds,
    deductScored,
    selectedObjectives,
    previewOn,
    previewEstimates,
    clearEstimates,
    teamsState,
    addToTeam,
    goalsPreview,
    previewAvailability,
    changeLeaderboardPreview,
    preview,
    goalLines,
    createGoalFromRow,
    progressGrid,
    marksEditable,
    marksByLane,
    markCellVoid,
    markBattleVoid,
    whatIf,
    tokenPlan,
    goalsEstimates,
    goalsTokenPlan,
    markTokenVoid,
    stopTeamVoid,
    bonusMissVoid,
    rememberShownToken,
    openTeams,
    unitPower,
    eventId,
    runHistory.lastRunClears,
    goalUnitIds,
    pickerPreview,
    teamEditor,
    runHistory.lastRun,
    upgradeImpact,
    goalTargetsByUnit,
    impactTeamName,
    battlesRead,
    potentials,
    units,
    syncedRoster,
  ])

  // Only an id the synced catalog lacks goes to the hub. Any other absent event keeps loading: before
  // the first sync it may not have arrived yet (the catalog init gate renders routes under its
  // overlay), and right after it the events read can still hold its pre-sync value.
  if (event.status === "ready" && event.missing) {
    return <Navigate replace to="/legendary-events" />
  }
  if (event.status === "error") {
    return (
      <div
        className="flex flex-col items-start gap-3"
        data-testid="legendary-event-error"
      >
        <p className="text-sm text-destructive">{t("hub.error")}</p>
        <Button onClick={event.retry} variant="outline">
          {t("hub.retry")}
        </Button>
      </div>
    )
  }
  if (!viewModel) {
    return (
      <div
        className="flex flex-col gap-3"
        data-testid="legendary-event-loading"
      >
        <span className="sr-only">{t("hub.loading")}</span>
        <Skeleton className="h-12 w-1/2 rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }
  return <LegendaryEventPageView {...viewModel} isMobile={isMobile} />
}
