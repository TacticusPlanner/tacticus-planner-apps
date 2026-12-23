import { useCallback, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  GoalFilters,
  GoalGroupBy,
  GoalSort,
  StatusFilterSelect,
  goalTypeGroupKey,
  isGoalGroupValue,
  isGoalSortValue,
  typeGroupHasMows,
} from "@/entities/goal"
import {
  MobileReorderBar,
  OrderConflictBanner,
  useGoalAttainmentState,
  goalDeleteAttainments,
  useGoalsOverviewMetrics,
  usePlanInsights,
  orderRowsByGlobalPriority,
  orderRowsBySort,
  expandedRows,
  groupRows,
  rowGroupId,
  useCollapsedGroups,
  useProjectsByGoalId,
  useStableMap,
  useGoalActions,
  useGoalsMobileModes,
  useGoalsSelection,
  useGoals,
  useGoalEditParam,
  useGoalsListFilters,
  goalMenuMoves,
  useGoalsPageReorder,
  isGoalsListLoading,
  useGoalCatalog,
  useGoalsProjectScope,
  isSeasonFitMode,
  deadlineCutoffGoalId,
  eventEndCutoffGoalId,
  seasonCutoffGoalId,
  useNextEventFit,
  useProjectDeadlineFit,
  useSeasonFit,
  GoalEditDialog,
  goalRowFromSummary,
} from "@/features/goal-planning"
import { PendingMaterialSteps } from "@/features/v1-import"
import {
  normalizeXpBookRarity,
  PlanningSettingsDialog,
  usePlanningSettings,
} from "@/entities/planning-setting"
import { storedPreference, usePersistedSelection } from "@/shared/lib"

import type { GoalRow } from "@/features/goal-planning"
import { GoalsLateNotices } from "./goals-estimates-error"
import { GoalsPageStates } from "./goals-page-states"
import { ProjectSelect, useProjects } from "@/entities/project"
import { GoalMaterialsDialog } from "./goal-materials-dialog"
import { GoalsList } from "./goals-list"
import { useHoldForFirstPlan } from "../../model/goals-board/use-hold-for-first-plan"
import { jumpToGoalRow } from "./jump-to-goal"
import { GoalGroupSection } from "./goal-group-section"
import { GoalsBulkControls } from "./goals-bulk-controls"
import { useProjectRemovalFlow } from "./project-removal-flow"
import { GoalsCreateButton } from "./goals-create-button"
import { GoalsToolbar } from "./goals-toolbar"
import { GoalsViewToggle } from "./goals-view-toggle"
import { GoalsCollapseAllToggle } from "./goals-collapse-all-toggle"
import { useGoalsView } from "../../model/goals-board/use-goals-view"
import { SeasonFitSelect } from "./season-fit-select"
import {
  TARGETED_FIT,
  effectiveSeasonFitMode,
  isTargetedFitChoice,
} from "../../model/goals-board/targeted-fit-choice"
import { DeadlineFitHeader } from "./deadline-fit-header"
import { goalFitView } from "../../model/goals-board/goal-fit-view"
import {
  orderDefaultFirst,
  useEventTargetName,
} from "@/features/project-management"
import { GoalsMobileReorderToggle } from "./goals-mobile-reorder-toggle"
import { GoalsMarkAllDoneButton } from "./goals-mark-all-done-button"
import { GoalsSelectButton } from "./goals-select-button"
import { GoalsSelectBar } from "./goals-select-bar"
import { useEscapeToClear } from "./use-escape-to-clear"
import { SortBlocksReorderNotice } from "./sort-blocks-reorder-notice"
import { GoalsMoveProjectGoalsButton } from "./goals-move-project-goals-button"
import { useLevelRules } from "@/entities/goal-farming"
import {
  buildCascadeContext,
  isDoneRow,
  markDoneTargets,
} from "../../model/goals-board/goal-row-utils"
import type { SelectedXpBook } from "../../model/goals-board/goal-row-utils"
import { PageTourButton } from "@/shared/tour"
import { PageSettingsButton } from "@/shared/ui"
import { useGoalsOverviewTutorial } from "./goals-page.tutorial"

/**
 * The Goals page: the one list of every goal and the editable global priority order, as goal cards
 * (the default) or the table — this device's stored Goals view (goal-list-layout). Goals are always
 * in that order (Active/Paused first, by position; then the rest by recency) unless Sort picks Finish
 * date, and while sorted by priority each Active/Paused row can be dragged (a dedicated mode on mobile). A drop is saved on its own as a single move, so
 * it works under any status/type/project filter and Group: the goal takes the global position of the
 * goal it displaces and hidden goals keep their relative order. Estimates come from the same plan
 * run Today uses. Within Goals, Planning Settings lives only here (goals-navigation spec: Projects
 * and Insights render no entry point of their own) - moved down from the shared `GoalsLayout`
 * wrapper. Dailies > Raids (Today) and Plan > Schedule each have its own separate entry point onto the same shared
 * dialog (`expose-planning-settings-from-dailies`); the two never import from each other.
 */
const GOALS_GROUP = storedPreference("goals", "group")
const GOALS_SEASON_FIT = storedPreference("goals", "seasonFit")
const GOALS_SORT = storedPreference("goals", "sort")

export function GoalsPage() {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const {
    tab,
    setTab,
    goalType,
    setGoalType,
    filtered,
    clearFilters,
    showDone,
  } = useGoalsListFilters()
  // Persisted per browser so it survives navigating away and a reload instead of resetting to
  // "none" every time.
  const [group, setGroup] = usePersistedSelection(
    GOALS_GROUP,
    isGoalGroupValue,
    "none"
  )
  // Per browser like Group, and shared by the unscoped and project-scoped list (goal-season-fit).
  const [seasonFitMode, setSeasonFitMode] = usePersistedSelection(
    GOALS_SEASON_FIT,
    isSeasonFitMode,
    "off"
  )
  // A targeted project scope has its own choice, defaulting to the project's deadline.
  const [targetedFitChoice, setTargetedFitChoice] = usePersistedSelection(
    TARGETED_FIT,
    isTargetedFitChoice,
    "projectDeadline"
  )
  // Per browser like Group. Only the priority sort can be reordered by dragging.
  const [sort, setSort] = usePersistedSelection(
    GOALS_SORT,
    isGoalSortValue,
    "priority"
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [materialsOf, setMaterialsOf] = useState<{
    goalId: string
    opener: HTMLElement | null
  } | null>(null)
  const showMaterials = useCallback(
    (goalId: string, opener: HTMLElement | null) =>
      setMaterialsOf({ goalId, opener }),
    []
  )
  const { getEntityName } = useGoalCatalog()
  const insightsRun = usePlanInsights(null)
  const insights = insightsRun.result
  const stableEstimates = useStableMap(insights.estimates)
  const { settings: planningSettings } = usePlanningSettings()
  const goalsView = useGoalsView()
  const levelRules = useLevelRules()
  const xpBook = useMemo((): SelectedXpBook | undefined => {
    if (!levelRules) return undefined
    const rarity = normalizeXpBookRarity(planningSettings.xpBookRarity)
    return { rarity, xp: levelRules.xpBooks[rarity].xp }
  }, [levelRules, planningSettings.xpBookRarity])
  const projects = useProjects()
  // Membership as a URL-backed filter dimension (`?project=`), not a project selection: deliberately
  // unconnected to the project filter Dailies and Insights use, so scoping Goals never changes what
  // those views operate on (goals-navigation: "Goals project scope is URL state").
  const scope = useGoalsProjectScope(
    projects.projects,
    projects.fetchState.status === "success"
  )
  const { projectId: scopeId, setProjectId: setScopeId } = scope
  const nonArchivedGoals = useGoals()
  const archivedGoals = useGoals({ archived: true })
  const projectsByGoalId = useProjectsByGoalId(
    projects.projects,
    nonArchivedGoals.fetchState,
    archivedGoals.fetchState
  )
  // The archived query stays for prerequisite cascades only; there is no Archived view any more.
  const selectedGoals = nonArchivedGoals

  const nonArchivedGoalIds = useMemo(
    () =>
      nonArchivedGoals.fetchState.status === "success"
        ? nonArchivedGoals.fetchState.goals.map((goal) => goal.goalId)
        : [],
    [nonArchivedGoals.fetchState]
  )
  const { editGoalId, openEditGoal, closeEditGoal } = useGoalEditParam(
    nonArchivedGoalIds,
    nonArchivedGoals.fetchState.status === "success"
  )
  // Drives the "Unfulfilled" / "Reached" split (plan §3) — computed from synced player
  // progression, not the goal's lifecycle `status`. Archived goals are excluded: attainment isn't
  // meaningful once a goal has been taken out of active planning.
  const attainmentState = useGoalAttainmentState(nonArchivedGoalIds)
  const { byGoalId: attainmentByGoalId, pending: attainmentPending } =
    attainmentState
  const deleteAttainmentByGoalId = goalDeleteAttainments(attainmentState)
  // A goal marked done stays reached, even once an Upgrade goal's materials are spent.
  const reachedByGoalId = useMemo(
    () =>
      new Map(
        nonArchivedGoals.fetchState.status === "success"
          ? nonArchivedGoals.fetchState.goals.map((goal) => [
              goal.goalId,
              isDoneRow(goal) ||
                (attainmentByGoalId.get(goal.goalId)?.reached ?? false),
            ])
          : []
      ),
    [nonArchivedGoals.fetchState, attainmentByGoalId]
  )
  const isReached = (goalId: string) => reachedByGoalId.get(goalId) ?? false

  const goalActions = useGoalActions()
  // Removal from a project is offered only while the list is scoped to that project.
  const { removal: projectRemoval, dialogs: projectRemovalDialogs } =
    useProjectRemovalFlow({
      actions: goalActions,
      projects: projects.projects,
      project: projects.projects.find(
        (project) => project.projectId === scopeId
      ),
      // A goal's memberships are known once the goals list (its `projectIds`) and the project list
      // (their names) have loaded.
      available:
        projects.fetchState.status === "success" &&
        nonArchivedGoals.fetchState.status === "success",
    })

  const nonArchivedRows = useMemo(
    () =>
      nonArchivedGoals.fetchState.status === "success"
        ? nonArchivedGoals.fetchState.goals.map((goal) =>
            goalRowFromSummary(goal, projectsByGoalId.get(goal.goalId))
          )
        : [],
    [nonArchivedGoals.fetchState, projectsByGoalId]
  )
  const archivedRows = useMemo(
    () =>
      archivedGoals.fetchState.status === "success"
        ? archivedGoals.fetchState.goals
            .filter((goal) => goal.status === "Archived")
            .map((goal) =>
              goalRowFromSummary(goal, projectsByGoalId.get(goal.goalId))
            )
        : [],
    [archivedGoals.fetchState, projectsByGoalId]
  )
  const matchesFilters = (row: GoalRow) =>
    (goalType === "all" || row.goalType === goalType) &&
    (!scopeId ||
      (row.projects ?? []).some(
        (membership) => membership.projectId === scopeId
      ))
  // Goals marked done leave the board: only the Done status lists them. `nonArchivedRows` still has
  // them, for the prerequisite cascade and the project deadline's "N of M fit".
  const boardRows = useMemo(
    () => nonArchivedRows.filter((row) => !isDoneRow(row)),
    [nonArchivedRows]
  )
  const filteredBoardRows = boardRows.filter(matchesFilters)
  const doneRows = nonArchivedRows.filter(
    (row) => isDoneRow(row) && matchesFilters(row)
  )
  const scopeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of boardRows)
      for (const membership of row.projects ?? [])
        counts.set(
          membership.projectId,
          (counts.get(membership.projectId) ?? 0) + 1
        )
    return counts
  }, [boardRows])

  // "Blocked" needs every candidate goal's computed blockers to know which ones match, so unlike the
  // other tabs it can't narrow to a final row set before fetching metrics - it fetches metrics for the
  // full non-archived candidate set instead, then filters afterward (see the comment on
  // `GoalStatusFilterCounts` for why this tab has no live count in the dropdown).
  const candidateRows =
    tab === "all"
      ? filteredBoardRows
      : tab === "active"
        ? filteredBoardRows.filter((row) => row.status === "Active")
        : tab === "paused"
          ? filteredBoardRows.filter((row) => row.status === "Paused")
          : tab === "blocked"
            ? filteredBoardRows
            : tab === "done"
              ? doneRows
              : filteredBoardRows.filter(
                  (row) => isReached(row.goalId) === (tab === "reached")
                )
  // Progress bar + remaining-resource summary per visible row (plan §2) — scoped to only the rows
  // actually shown so switching tabs/filters doesn't keep fetching every goal's detail forever.
  const overviewMetrics = useGoalsOverviewMetrics(
    candidateRows.map((row) => row.goalId),
    stableEstimates,
    insights.rankSlotsByGoalId,
    insights.abilityMaterialsByGoalId,
    insights.planNetByGoalId
  )
  const baseRows =
    tab === "blocked"
      ? candidateRows.filter(
          (row) => overviewMetrics.get(row.goalId)?.blockers.isBlocked
        )
      : candidateRows

  const priorityRows = orderRowsByGlobalPriority(baseRows)
  const rows = orderRowsBySort(priorityRows, sort, {
    estimates: stableEstimates,
    progressOf: (goalId) => overviewMetrics.get(goalId)?.progress,
    isReached,
  })
  const tabCounts = {
    all: filteredBoardRows.length,
    toReach: filteredBoardRows.filter((row) => !isReached(row.goalId)).length,
    reached: filteredBoardRows.filter((row) => isReached(row.goalId)).length,
    active: filteredBoardRows.filter((row) => row.status === "Active").length,
    paused: filteredBoardRows.filter((row) => row.status === "Paused").length,
    done: doneRows.length,
  }
  const rowGroups = groupRows(rows, group)
  const { collapsed, toggleCollapsed, setGroupsCollapsed } =
    useCollapsedGroups()
  // Collapse/Expand all acts on the sections currently shown (a grouped list only).
  const shownGroupIds =
    group === "none" ? [] : rowGroups.map((rowGroup) => rowGroupId(rowGroup))
  const allGroupsCollapsed =
    shownGroupIds.length > 0 && shownGroupIds.every((id) => collapsed.has(id))
  // Folded sections are out of view, so select-all and the bulk actions only reach expanded rows.
  const shownRows = expandedRows(rowGroups, collapsed)
  // A project with a target offers its own deadline in the Season fit select, chosen by default
  // (project-deadline-fit); the unscoped Season fit choice applies again outside that scope.
  const scopedProject = projects.projects.find(
    (project) => project.projectId === scopeId
  )
  const targeted = scopedProject?.target != null
  const deadlineChosen = targeted && targetedFitChoice === "projectDeadline"
  const fitMode = effectiveSeasonFitMode(
    targeted,
    seasonFitMode,
    targetedFitChoice
  )
  const seasonFit = useSeasonFit(
    fitMode,
    nonArchivedRows,
    stableEstimates,
    reachedByGoalId
  )
  const activeSeasonFit = seasonFit.status === "ready" ? seasonFit.active : null
  const scopedRows = useMemo(
    () =>
      scopeId
        ? nonArchivedRows.filter((row) =>
            (row.projects ?? []).some(
              (membership) => membership.projectId === scopeId
            )
          )
        : [],
    [nonArchivedRows, scopeId]
  )
  const estimatesPending =
    (insightsRun.loading && stableEstimates.size === 0) || attainmentPending
  const deadlineFit = useProjectDeadlineFit(
    deadlineChosen ? scopedProject : undefined,
    scopedRows,
    estimatesPending ? undefined : stableEstimates,
    reachedByGoalId
  )
  const targetName = useEventTargetName(scopedProject?.target?.eventId ?? "")
  const nextEvent = useNextEventFit(
    fitMode === "legendaryEvent",
    nonArchivedRows,
    estimatesPending ? undefined : stableEstimates,
    reachedByGoalId
  )
  const nextEventId = nextEvent.run?.eventId ?? null
  const nextEventName = useEventTargetName(nextEventId ?? "") ?? nextEventId
  const eventChip = (name: string) => t("goals.project.targetChip", { name })
  const fitView = goalFitView({
    seasonFit: activeSeasonFit,
    deadlineFit,
    deadlineChip: eventChip(targetName ?? scopedProject?.target?.eventId ?? ""),
    nextEvent,
    nextEventChip: eventChip(nextEventName ?? ""),
  })
  useGoalsOverviewTutorial(deadlineChosen)
  // The divider follows the one account-wide priority order, which only an ungrouped list shows.
  const orderedIds = rows.map((row) => row.goalId)
  const showCutoffs = group === "none" && fitView !== null
  // A Legendary Event run gets two dividers: its start, then its end. When no goal finishes during
  // the run they would sit together, so only the end one shows.
  const endCutoffGoalId =
    showCutoffs && "kind" in fitView
      ? eventEndCutoffGoalId(orderedIds, fitView.fits)
      : null
  const startCutoffGoalId = !showCutoffs
    ? null
    : "kind" in fitView
      ? deadlineCutoffGoalId(orderedIds, fitView.fits)
      : seasonCutoffGoalId(orderedIds, fitView.fits)
  const cutoffGoalId =
    startCutoffGoalId === endCutoffGoalId ? null : startCutoffGoalId

  // Selection is page-local and discarded whenever what the list shows changes by user control.
  const {
    selection,
    selectedRows,
    visibleIds,
    onToggleSelected,
    selectAllVisible,
    selectRange,
    clearSelection,
  } = useGoalsSelection(
    shownRows,
    [tab, goalType, scopeId, group, [...collapsed].join(",")].join("|")
  )
  // The desktop table keeps its checkboxes and its top bar up at all times, like Gmail: no select mode,
  // Escape clears. Cards and phones keep Select goals.
  const tableSelectable = !isMobile && goalsView.view === "Table"
  useEscapeToClear(!isMobile && selection.size > 0, clearSelection)
  // Built from every account-wide row (both fetched queries, not the filtered `rows`), so a
  // prerequisite's status and dependent count are known regardless of the current tab/filter.
  const cascadeContext = useMemo(
    () => buildCascadeContext([...nonArchivedRows, ...archivedRows]),
    [nonArchivedRows, archivedRows]
  )

  const {
    orderActions,
    handleReorder,
    handleMenuMove,
    menuMovePosition,
    priorityOrder,
    highlightedGoalId,
    highlightGoal,
    reorderAvailable: orderHasMovableGoals,
    reorderActive,
    toggleReorder,
    exitReorder,
    listRef,
  } = useGoalsPageReorder(nonArchivedRows)
  // A "Covered by" link: show the covering goal where it is, or open it when the list hides it (a
  // filter, a collapsed group or another tab). Filters are left as the user set them.
  const jumpToGoal = (goalId: string) => {
    if (jumpToGoalRow(goalId, listRef.current ?? document))
      highlightGoal(goalId)
    else openEditGoal(goalId)
  }
  // Dragging changes the priority order, so it only works while the list shows that order.
  const sortBlocksReorder = sort !== "priority"
  const reorderAvailable =
    orderHasMovableGoals && !sortBlocksReorder && tab !== "done"
  const changeSort = (next: typeof sort) => {
    if (next !== "priority") exitReorder()
    setSort(next)
  }
  const changeTab = (next: typeof tab) => {
    if (next === "done") exitReorder()
    setTab(next)
  }
  const {
    selectActive: selectModeActive,
    toggleSelect,
    exitSelect,
    toggleReorderExclusive,
  } = useGoalsMobileModes({
    clearSelection,
    exitReorder,
    reorderActive,
    toggleReorder,
  })
  // The selection survives a switch from the table to cards on desktop, so cards stay in select mode
  // while anything is selected.
  const selectActive = selectModeActive || (!isMobile && selection.size > 0)
  // Grouping is ignored on purpose: a row-menu move steps over the next goal in priority order among
  // the rows the filters show, even one in another group.
  const menuMoves = reorderAvailable
    ? goalMenuMoves(rows, priorityOrder)
    : undefined
  const membershipLoading = isGoalsListLoading({
    goalsLoading: selectedGoals.isLoading,
    tab,
    requestedProjectId: scope.requestedProjectId,
    projectsLoading: projects.loading,
    attainmentPending,
    hasCandidateGoals: filteredBoardRows.length > 0,
  })
  // Goal cards grow when the plan's estimates land, so the list waits for the first plan (briefly).
  const holdingForPlan = useHoldForFirstPlan({
    goalsReady: !membershipLoading && rows.length > 0,
    planPending:
      insightsRun.loading && stableEstimates.size === 0 && !insightsRun.isError,
  })
  const isLoading = membershipLoading || holdingForPlan
  const fetchError =
    selectedGoals.fetchState.status === "error"
      ? selectedGoals.fetchState.message
      : null

  // "Pristine" means the board has no goals at all — not merely that the current tab/filter
  // combination has no rows, which can also happen when every goal has already been reached or the
  // type filter excludes everything.
  const showPristineEmptyState =
    !scopeId &&
    (tab === "toReach" || tab === "all") &&
    !isLoading &&
    !fetchError &&
    nonArchivedGoals.fetchState.status === "success" &&
    boardRows.length === 0
  // The scoped project has no goals on the board at all (not merely none matching the status/type
  // filters) - goals-navigation: "Scoped Goals adjusts contextual actions and copy".
  const showEmptyProjectState =
    !!scopeId &&
    tab !== "done" &&
    !isLoading &&
    !fetchError &&
    nonArchivedGoals.fetchState.status === "success" &&
    (scopeCounts.get(scopeId) ?? 0) === 0

  const allDone = (scopeId ? scopedRows : nonArchivedRows).length > 0

  // Always rendered (disabled when unavailable) so the toolbar keeps its shape while goals load
  // instead of shifting once the list arrives. Reorder is the mobile mode; desktop drags directly.
  const reorderToggle = (
    <GoalsMobileReorderToggle
      active={reorderActive}
      disabled={isLoading || !reorderAvailable}
      onToggle={toggleReorderExclusive}
    />
  )
  // Select goals, like Collection's Select units: shown until select mode is on, whose bar ends it.
  const selectToggle =
    selectActive || tableSelectable ? null : (
      <GoalsSelectButton
        disabled={isLoading || rows.length === 0}
        onSelect={toggleSelect}
      />
    )
  const markAllDone =
    tab === "reached" ? (
      <GoalsMarkAllDoneButton
        actions={goalActions}
        targets={
          isLoading
            ? []
            : markDoneTargets(rows, reachedByGoalId, goalActions.pendingIds)
        }
      />
    ) : null
  const selectBar = (placement: "top" | "bottom") => (
    <GoalsSelectBar
      // Visible selected goals only, so Select all reads unchecked once a selected goal leaves the list.
      count={selectedRows.length}
      onClear={clearSelection}
      onDone={tableSelectable ? undefined : exitSelect}
      onSelectAll={selectAllVisible}
      placement={placement}
      selectAll={!tableSelectable}
      total={visibleIds.length}
    >
      <GoalsBulkControls
        actions={goalActions}
        clearSelection={clearSelection}
        compact={isMobile}
        doneList={tab === "done"}
        projectRemoval={projectRemoval}
        projects={projects.projects}
        attainmentByGoalId={deleteAttainmentByGoalId}
        reachedByGoalId={reachedByGoalId}
        selectedRows={selectedRows}
      />
    </GoalsSelectBar>
  )
  const statusFilter = (
    <StatusFilterSelect
      counts={tabCounts}
      onValueChange={changeTab}
      testId="goals-status-filter"
      value={tab}
    />
  )

  const materialsRow = materialsOf
    ? nonArchivedRows.find((row) => row.goalId === materialsOf.goalId)
    : undefined

  // In a targeted scope Move goals sits in the deadline header, otherwise beside the scope chips.
  const moveGoalsButton =
    scopedProject && nonArchivedGoals.fetchState.status === "success" ? (
      <GoalsMoveProjectGoalsButton
        goals={nonArchivedGoals.fetchState.goals}
        project={scopedProject}
        projects={projects.projects}
      />
    ) : null

  return (
    <div className="flex flex-col gap-6" data-testid="goals-page">
      <GoalsToolbar
        projectScope={
          <>
            <ProjectSelect
              allLabel={t("goals.project.scopeAll")}
              allowAll
              counts={{ all: boardRows.length, byProject: scopeCounts }}
              label={t("goals.filters.projectFilterLabel")}
              onProjectIdChange={setScopeId}
              projectId={scopeId}
              projects={
                projects.fetchState.status === "error"
                  ? []
                  : orderDefaultFirst(projects.projects)
              }
              testId="goals-project-scope"
            />
            {deadlineFit.status === "off" ? moveGoalsButton : null}
          </>
        }
        createGoal={<GoalsCreateButton scopeId={scopeId ?? null} />}
        filters={
          <GoalFilters goalType={goalType} onGoalTypeChange={setGoalType} />
        }
        groupBy={<GoalGroupBy group={group} onGroupChange={setGroup} />}
        // Done goals hold no priority and no estimate, so neither control could change that list.
        sort={
          tab === "done" ? null : (
            <GoalSort onSortChange={changeSort} sort={sort} />
          )
        }
        seasonFit={
          tab === "done" ? null : targeted ? (
            <SeasonFitSelect
              onValueChange={setTargetedFitChoice}
              projectDeadline
              nextEvent={nextEvent}
              nextEventName={nextEventName}
              state={seasonFit}
              value={targetedFitChoice}
            />
          ) : (
            <SeasonFitSelect
              onValueChange={setSeasonFitMode}
              nextEvent={nextEvent}
              nextEventName={nextEventName}
              state={seasonFit}
              value={seasonFitMode}
            />
          )
        }
        planningSettings={
          <PageSettingsButton
            onClick={() => setSettingsOpen(true)}
            testId="goals-planning-settings"
          />
        }
        reorderToggle={reorderToggle}
        selectToggle={selectToggle}
        markAllDone={markAllDone}
        statusFilter={statusFilter}
        collapseToggle={
          !isLoading && shownGroupIds.length > 0 ? (
            <GoalsCollapseAllToggle
              allCollapsed={allGroupsCollapsed}
              onToggle={() =>
                setGroupsCollapsed(shownGroupIds, !allGroupsCollapsed)
              }
            />
          ) : null
        }
        layoutToggle={
          <GoalsViewToggle
            disabled={isMobile && reorderActive}
            onViewChange={goalsView.setView}
            view={goalsView.view}
          />
        }
      />

      {deadlineFit.status === "off" ? null : (
        <DeadlineFitHeader action={moveGoalsButton} fit={deadlineFit} />
      )}

      <PendingMaterialSteps />

      {orderActions.conflict ? (
        <OrderConflictBanner
          onDismiss={orderActions.dismissConflict}
          onRetry={() => void orderActions.retry()}
          retrying={orderActions.pending}
        />
      ) : null}

      <GoalsPageStates
        allDone={allDone}
        fetchError={fetchError}
        isLoading={isLoading}
        onClearFilters={filtered ? clearFilters : undefined}
        onRetry={selectedGoals.retry}
        onShowDone={showDone}
        showEmptyProjectState={showEmptyProjectState}
        showFilteredEmpty={rows.length === 0}
        showPristineEmptyState={showPristineEmptyState}
      />

      {sort !== "priority" &&
      orderHasMovableGoals &&
      tab !== "done" &&
      !isLoading &&
      rows.length > 0 ? (
        <SortBlocksReorderNotice
          onReset={() => changeSort("priority")}
          sort={sort}
        />
      ) : null}

      {/* Cards' select mode shows the bar from the start, its actions disabled until a pick; the table
          shows it from the first pick, with select-all in the table header. */}
      {!isMobile &&
      rows.length > 0 &&
      (tableSelectable ? selectedRows.length > 0 : selectActive)
        ? selectBar("top")
        : null}

      <div
        className="flex flex-col gap-6 outline-none"
        id="goals-list"
        ref={listRef}
        tabIndex={-1}
      >
        {(isLoading ? [] : rowGroups).map((rowGroup, index) => {
          if (rowGroup.rows.length === 0) return null
          const list = (
            <GoalsList
              actions={goalActions}
              cascadeContext={cascadeContext}
              estimates={stableEstimates}
              levelChargedXp={insights.levelChargedXpByGoalId}
              levelPoolXpAvailable={insights.levelPoolXpAvailableByGoalId}
              levelPotentialProgress={insights.levelPotentialProgressByGoalId}
              highlightedGoalId={highlightedGoalId}
              // By position, not the group's key: the ids reach analytics, and a unit's key would
              // say which units the player plans.
              idSuffix={rowGroup.dimension === "none" ? "" : `-${index + 1}`}
              menuMoves={menuMoves}
              metrics={overviewMetrics}
              mobileReorderActive={reorderActive}
              onMenuMove={handleMenuMove}
              onReorder={handleReorder}
              onEdit={openEditGoal}
              onShowMaterials={showMaterials}
              onJumpToGoal={jumpToGoal}
              onSelectAllVisible={selectAllVisible}
              onSelectRange={selectRange}
              onToggleSelected={onToggleSelected}
              potentialProgress={insights.potentialProgressByGoalId}
              progressPending={
                insightsRun.loading &&
                insights.potentialProgressByGoalId.size === 0
              }
              projectRemoval={projectRemoval}
              attainmentByGoalId={deleteAttainmentByGoalId}
              reachedByGoalId={reachedByGoalId}
              reorderEnabled={reorderAvailable}
              reorderPending={orderActions.pending}
              rows={rowGroup.rows}
              seasonCutoffGoalId={cutoffGoalId}
              eventEndCutoffGoalId={endCutoffGoalId}
              seasonFit={fitView}
              selectActive={selectActive || tableSelectable}
              selection={selection}
              view={goalsView.view}
              visibleIds={visibleIds}
              xpBook={xpBook}
            />
          )
          if (rowGroup.dimension === "none") {
            return (
              <section className="grid grid-cols-1 gap-2" key={rowGroup.key}>
                {list}
              </section>
            )
          }
          const [firstRow] = rowGroup.rows
          if (!firstRow) return null
          const groupId = rowGroupId(rowGroup)
          return (
            <GoalGroupSection
              collapsed={collapsed.has(groupId)}
              count={rowGroup.rows.length}
              key={rowGroup.key}
              onToggle={() => toggleCollapsed(groupId)}
              title={
                rowGroup.dimension === "unit"
                  ? getEntityName(firstRow.entityType, firstRow.entityId)
                  : typeGroupHasMows(rowGroup.key, rowGroup.rows)
                    ? t("goals.filters.groupRankAndMows")
                    : t(`goals.create.goalTypes.${goalTypeGroupKey(firstRow)}`)
              }
            >
              {list}
            </GoalGroupSection>
          )
        })}
      </div>

      <p aria-live="polite" className="sr-only" data-testid="goals-move-status">
        {menuMovePosition ? t("goals.actions.movedTo", menuMovePosition) : null}
      </p>

      <GoalsLateNotices
        hasActiveGoals={nonArchivedRows.some((row) => row.status === "Active")}
        insightsRun={insightsRun}
      />

      {isMobile && reorderActive ? (
        <MobileReorderBar onDone={exitReorder} pending={orderActions.pending} />
      ) : null}

      {isMobile && selectActive ? selectBar("bottom") : null}

      {projectRemovalDialogs}
      <GoalEditDialog
        goalId={editGoalId}
        onOpenChange={(open) => !open && closeEditGoal()}
        onOpenGoal={openEditGoal}
        headerAction={<PageTourButton />}
      />
      {materialsRow ? (
        <GoalMaterialsDialog
          onOpenChange={(open) => !open && setMaterialsOf(null)}
          opener={materialsOf?.opener ?? null}
          plan={insightsRun}
          row={materialsRow}
          sources={{
            estimates: stableEstimates,
            metrics: overviewMetrics,
            levelChargedXp: insights.levelChargedXpByGoalId,
            levelPoolXpAvailable: insights.levelPoolXpAvailableByGoalId,
            xpBook,
            reachedByGoalId,
          }}
        />
      ) : null}
      {settingsOpen ? (
        <PlanningSettingsDialog open onOpenChange={setSettingsOpen} />
      ) : null}
    </div>
  )
}
