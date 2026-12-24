import {
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import {
  buildMasterTable,
  filterMasterTableRows,
  isCompleteTeam,
  orderLegendaryEventsForHub,
  sortMasterTable,
  useClearEstimateConfig,
  useLegendaryEventPlans,
  useLegendaryEventRoster,
  useLegendaryEvents,
  useLegendaryEventsBattles,
  useLegendaryEventsProgress,
  useLegendaryEventUnits,
} from "@/entities/legendary-event"
import type {
  MasterTablePointsMode,
  MasterTableUnitSet,
} from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import { GameCatalogContext } from "@/shared/game-catalog-status"
import { useTourPageSteps } from "@/shared/tour"
import {
  useUnitFactionName,
  useUnitName,
  useUnitSearchNames,
} from "@/shared/unit-name"
import { useUnitPowerContext } from "@/shared/unit-power"

import { EmptyState, HowToRead } from "@/shared/ui"

import { MasterTableControls } from "./master-table-controls"
import { MasterTableList } from "./master-table-list"
import { MasterTableTable } from "./master-table-table"
import { useMasterTableTutorial } from "./master-table.tutorial"
import {
  defaultEventSelection,
  estimatedAvailability,
  eventsWithoutTeams,
  shownMasterTableSort,
  masterTableEventInputs,
  masterTableViewSettled,
  newCharacters,
  nextMasterTableParams,
  parseMasterTableQuery,
  resolveMasterTableState,
} from "../../model/master-table/master-table.view-model"
import { useEventObjectives } from "../../model/master-table/use-event-objectives"
import type {
  MasterTablePickerEvent,
  MasterTableState,
  UnitSetAvailability,
} from "../../model/master-table/master-table.view-model"

/** How long the search box waits after a keystroke before writing `q` to the URL. */
const SEARCH_COMMIT_MS = 200

/**
 * `/legendary-events/master-table`: every unit's points across the selected events (design D2–D5,
 * D8, D9). The controls live in the URL query; the table (desktop) or card list (mobile) is built
 * once from the entity calculation and then filtered by name and sorted.
 */
export function MasterTablePage() {
  const { t, i18n } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const unitName = useUnitName()
  const searchNamesOf = useUnitSearchNames()
  const factionNameOf = useUnitFactionName()
  const { captureEvent } = useAnalyticsActions()
  const [searchParams, setSearchParams] = useSearchParams()

  const events = useLegendaryEvents()
  const units = useLegendaryEventUnits()
  const roster = useLegendaryEventRoster()
  const progress = useLegendaryEventsProgress()
  const plans = useLegendaryEventPlans()
  const config = useClearEstimateConfig(useUnitPowerContext())

  const nameOf = useCallback(
    (unitId: string) => unitName("Character", unitId),
    [unitName]
  )
  const pickerEvents = useMemo((): MasterTablePickerEvent[] => {
    if (events.status !== "ready") return []
    const groups = orderLegendaryEventsForHub(
      events.data,
      events.nowMs,
      (event) => nameOf(event.id),
      i18n.language
    )
    return [
      ...groups.active.map(({ event }) => ({ id: event.id, archived: false })),
      ...groups.upcoming.map(({ event }) => ({
        id: event.id,
        archived: false,
      })),
      ...groups.archived.map(({ event }) => ({ id: event.id, archived: true })),
    ]
  }, [events, nameOf, i18n.language])

  const rosterData = roster.status === "ready" ? roster.data : undefined
  const planData = plans.status === "ready" ? plans.data : undefined
  const unitSets: UnitSetAvailability = {
    unlocked:
      roster.status === "loading"
        ? "loading"
        : rosterData
          ? "ready"
          : "noRoster",
    inTeams:
      plans.status === "ready"
        ? "ready"
        : plans.status === "error"
          ? "failed"
          : "loading",
  }
  const unitsData = units.status === "ready" ? units.data : undefined
  const gameVersion = useContext(GameCatalogContext)?.gameVersion
  const added = useMemo(
    () => newCharacters(unitsData ?? [], gameVersion),
    [unitsData, gameVersion]
  )
  const query = parseMasterTableQuery(searchParams)
  const hasTeams = (eventIds: readonly string[]) =>
    (planData ?? []).some(
      (plan) =>
        eventIds.includes(plan.eventId) && plan.teams.some(isCompleteTeam)
    )
  // The selection does not depend on Estimated, so it is resolved first to know which events'
  // battles Estimated needs.
  const selection = resolveMasterTableState({
    query,
    pickerEvents,
    hasTeams,
    unitSets,
    estimated: "ready",
    hasNewCharacters: added !== null,
  }).selectedEventIds
  const battles = useLegendaryEventsBattles(selection)
  const eventsData = events.status === "ready" ? events.data : undefined
  const selectionKey = selection.join(",")
  const selectedEvents = useMemo(
    () =>
      selectionKey
        .split(",")
        .flatMap((id) => eventsData?.filter((event) => event.id === id) ?? []),
    [eventsData, selectionKey]
  )
  const estimated = estimatedAvailability({
    config,
    battles: battles.status === "ready" ? battles.data : battles.status,
    roster: unitSets.unlocked,
    events: selectedEvents,
  })
  const state = resolveMasterTableState({
    query,
    pickerEvents,
    hasTeams,
    unitSets,
    estimated,
    hasNewCharacters: added !== null,
  })
  const objectives = useEventObjectives(selectedEvents)

  const progressData = progress.status === "ready" ? progress.data : undefined
  const battlesData = battles.status === "ready" ? battles.data : undefined
  const nowMs = events.nowMs
  const estimateConfig = config.status === "ready" ? config.config : undefined
  const table = useMemo(
    () =>
      unitsData
        ? buildMasterTable({
            events: masterTableEventInputs({
              events: selectedEvents,
              plans: planData,
              progress: progressData,
              battles: battlesData,
              nowMs,
              config: estimateConfig,
            }),
            units: unitsData,
            roster: rosterData,
            config: estimateConfig,
            unitSet: state.unitSet,
            pointsMode: state.points,
          })
        : undefined,
    [
      unitsData,
      selectedEvents,
      planData,
      progressData,
      battlesData,
      nowMs,
      rosterData,
      estimateConfig,
      state.unitSet,
      state.points,
    ]
  )
  const noTeamEventIds = useMemo(
    () =>
      eventsWithoutTeams({
        eventIds: state.selectedEventIds,
        plans: planData,
        unitSet: state.unitSet,
      }),
    [state.selectedEventIds, planData, state.unitSet]
  )
  const sort = shownMasterTableSort(state.sort, noTeamEventIds)
  // The search box filters from its own state at once and writes the URL after a pause, so a
  // keystroke does not wait on a navigation; `null` means it shows the URL's `q`.
  const [searchDraft, setSearchDraft] = useState<string | null>(null)
  const q = searchDraft ?? state.q
  // The rows follow the box as a deferred value, so a slow table never holds back a keystroke.
  const rowsQuery = useDeferredValue(q)
  const searchTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(searchTimer.current), [])
  const commitQuery = useCallback(
    (value: string) => {
      window.clearTimeout(searchTimer.current)
      setSearchDraft(null)
      setSearchParams((params) => nextMasterTableParams(params, { q: value }), {
        replace: true,
      })
    },
    [setSearchParams]
  )
  const changeQuery = useCallback(
    (value: string) => {
      // Clearing writes at once.
      if (!value) return commitQuery(value)
      setSearchDraft(value)
      window.clearTimeout(searchTimer.current)
      searchTimer.current = window.setTimeout(
        () => commitQuery(value),
        SEARCH_COMMIT_MS
      )
    },
    [commitQuery]
  )
  const onlyUnitIds = state.onlyNew ? added?.unitIds : undefined
  const rows = useMemo(
    () =>
      table
        ? sortMasterTable(
            filterMasterTableRows(
              onlyUnitIds
                ? table.rows.filter((row) => onlyUnitIds.has(row.unitId))
                : table.rows,
              rowsQuery,
              nameOf,
              i18n.language,
              searchNamesOf,
              factionNameOf
            ),
            sort,
            nameOf,
            i18n.language
          )
        : [],
    [
      table,
      onlyUnitIds,
      rowsQuery,
      sort,
      nameOf,
      i18n.language,
      searchNamesOf,
      factionNameOf,
    ]
  )

  // Recorded once every read the effective unit set and points mode depend on has settled, so
  // the event carries what the user actually sees rather than a transient fallback.
  const settled = masterTableViewSettled({
    events: events.status,
    units: units.status,
    plans: plans.status,
    roster: roster.status,
    config: config.status,
    battles: battles.status,
    state,
  })
  const viewed = useRef(false)
  const eventCount = state.selectedEventIds.length
  useEffect(() => {
    if (!settled || viewed.current) return
    viewed.current = true
    captureEvent({
      type: "legendary_event_master_table_viewed",
      eventCount,
      unitSet: state.unitSet,
      pointsMode: state.points,
    })
  }, [settled, captureEvent, eventCount, state.unitSet, state.points])
  useTourPageSteps(useMasterTableTutorial())

  const update = (
    changes: Parameters<typeof nextMasterTableParams>[1],
    replace = false
  ) =>
    setSearchParams(nextMasterTableParams(searchParams, changes), { replace })
  const changed = (
    control: "events" | "unitSet" | "pointsMode" | "sort" | "onlyNew",
    value: string | null,
    eventCount: number | null = null
  ) =>
    captureEvent({
      type: "legendary_event_master_table_changed",
      control,
      value,
      eventCount,
    })
  const controls = {
    state: { ...state, q, sort },
    pickerEvents,
    eventName: nameOf,
    unitSets,
    estimated,
    newVersion: added?.version ?? null,
    onOnlyNewChange: (onlyNew: boolean) => {
      update({ new: onlyNew ? "1" : null })
      changed("onlyNew", onlyNew ? "on" : "off")
    },
    onEventsChange: (eventIds: string[]) => {
      if (eventIds.join(",") === state.selectedEventIds.join(",")) return
      update({
        events: eventIds.join(","),
        sort: state.sort && eventIds.includes(state.sort) ? state.sort : null,
      })
      changed("events", null, eventIds.length)
    },
    onUnitSetChange: (unitSet: MasterTableUnitSet) => {
      if (unitSet === state.unitSet) return
      update({ units: unitSet })
      changed("unitSet", unitSet)
    },
    // One URL write for all, so a later change can't overwrite an earlier one.
    onClearFilters: () => {
      const events = defaultEventSelection(pickerEvents)
      update({
        events: null,
        units: "all",
        new: null,
        sort: state.sort && events.includes(state.sort) ? state.sort : null,
      })
      changed("events", null, events.length)
    },
    onPointsChange: (points: MasterTablePointsMode) => {
      if (points === state.points) return
      update({ points })
      changed("pointsMode", points)
    },
    onSortChange: (eventId: string | null) => {
      if (eventId === state.sort) return
      update({ sort: eventId })
      changed("sort", eventId ?? "total")
    },
    onQueryChange: changeQuery,
  }

  if (events.status === "loading" || units.status === "loading") {
    return (
      <div className="flex flex-col gap-3" data-testid="master-table-loading">
        <span className="sr-only">{t("masterTable.loading")}</span>
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    )
  }
  if (events.status === "error" || units.status === "error") {
    return (
      <div
        className="flex flex-col items-start gap-3"
        data-testid="master-table-error"
      >
        <p className="text-sm text-destructive">{t("masterTable.error")}</p>
        <Button
          onClick={() => {
            events.retry()
            units.retry()
          }}
          variant="outline"
        >
          {t("hub.retry")}
        </Button>
      </div>
    )
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-4"
      data-testid="master-table-page"
    >
      <MasterTableControls {...controls} />
      <MasterTableNotes
        estimatedFallback={state.estimatedFallback}
        noTeamEventNames={
          state.pending ? [] : noTeamEventIds.map((eventId) => nameOf(eventId))
        }
        onShowAllUnits={() => controls.onUnitSetChange("all")}
        progressFailed={progress.status === "error" && state.points !== "all"}
      />
      <PointsExplanation />
      {state.selectedEventIds.length === 0 ? (
        <p
          className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground"
          data-testid="master-table-no-events"
        >
          {t("masterTable.noEvents")}
        </p>
      ) : state.pending ? (
        <div
          className="flex flex-col gap-2"
          data-testid="master-table-rows-loading"
        >
          <span className="sr-only">
            {state.points === "estimated" && estimated === "loading"
              ? t("masterTable.points.estimatesLoading")
              : t("masterTable.rowsLoading")}
          </span>
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          actions={
            q ? (
              <Button onClick={() => commitQuery("")} variant="outline">
                {t("masterTable.search.clear")}
              </Button>
            ) : state.onlyNew ? (
              <Button onClick={controls.onClearFilters} variant="outline">
                {t("leaderboard.clearFilter")}
              </Button>
            ) : null
          }
          description={t("masterTable.noRows")}
          testId="master-table-no-rows"
          variant={q || state.onlyNew ? "no-match" : "empty"}
        />
      ) : isMobile ? (
        <MasterTableList
          eventIds={state.selectedEventIds}
          eventName={nameOf}
          noTeamEventIds={noTeamEventIds}
          objectives={objectives}
          rows={rows}
          unitName={nameOf}
          unitSet={state.unitSet}
        />
      ) : (
        <MasterTableTable
          eventIds={state.selectedEventIds}
          eventName={nameOf}
          noTeamEventIds={noTeamEventIds}
          objectives={objectives}
          onSortChange={controls.onSortChange}
          rows={rows}
          sort={sort}
          unitName={nameOf}
          unitSet={state.unitSet}
        />
      )}
    </div>
  )
}

function MasterTableNotes({
  estimatedFallback,
  noTeamEventNames,
  onShowAllUnits,
  progressFailed,
}: {
  estimatedFallback: MasterTableState["estimatedFallback"]
  /** In teams: the selected events with no complete team, whose columns stay empty. */
  noTeamEventNames: readonly string[]
  onShowAllUnits: () => void
  progressFailed: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  if (!estimatedFallback && !progressFailed && noTeamEventNames.length === 0) {
    return null
  }
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      {noTeamEventNames.length > 0 ? (
        <p
          className="flex flex-wrap items-center gap-x-2 gap-y-1"
          data-testid="master-table-no-teams"
        >
          <span>
            {t("masterTable.unitSet.noTeams", {
              count: noTeamEventNames.length,
              events: new Intl.ListFormat(i18n.language, {
                type: "conjunction",
              }).format(noTeamEventNames),
            })}
          </span>
          <Button onClick={onShowAllUnits} size="sm" variant="link">
            {t("masterTable.unitSet.showAll")}
          </Button>
        </p>
      ) : null}
      {estimatedFallback ? (
        <p data-testid="master-table-estimated-fallback">
          {estimatedFallback === "noRoster"
            ? t("masterTable.points.estimatedFallbackNoRoster")
            : t("masterTable.points.estimatedFallback")}
        </p>
      ) : null}
      {progressFailed ? (
        <p data-testid="master-table-no-progress">
          {t("masterTable.points.noProgress")}
        </p>
      ) : null}
    </div>
  )
}

/** "How points work": one line per points mode and the In teams rule. */
function PointsExplanation() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <HowToRead
      data-testid="master-table-explanation"
      summary={t("masterTable.explanation.title")}
    >
      <ul className="flex list-disc flex-col gap-1 pl-5">
        <li>{t("masterTable.explanation.remaining")}</li>
        <li>{t("masterTable.explanation.all")}</li>
        <li>{t("masterTable.explanation.estimated")}</li>
        <li>{t("masterTable.explanation.inTeams")}</li>
      </ul>
    </HowToRead>
  )
}
