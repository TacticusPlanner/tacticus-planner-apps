import { useCallback, useEffect, useMemo } from "react"
import { useOutletContext, useSearchParams } from "react-router"
import { homeScreenEventPointsIcon } from "@workspace/game-catalog"

import {
  EventFarmSection,
  EventLocationsSection,
  EventPreviewBanner,
  EventStatusLine,
  EventSwitcher,
  HseIgnoreGoalsChip,
  HseSortControl,
  resolveHomeScreenEventSelection,
  selectListTarget,
  todayQuickFilterOptions,
  useActiveHomeScreenEvent,
  useTodayQuickFilters,
} from "@/features/daily-raids"
import type { HseListView } from "@/features/daily-raids"
import {
  EventDetails,
  PointsProjection,
  useHseProjection,
} from "@/features/home-screen-event-points"
import { hseSectionsShown } from "@/entities/home-screen-event"

import { useHseTeamRecommendations } from "@/features/team-recommendations"
import {
  CampaignBattleDialogHost,
  useCampaignBattleDialog,
} from "@/widgets/battle-preview"
import { useEventRewardFormat } from "@/widgets/event-rewards"
import type { DailiesOutletContext } from "./dailies-layout"
import { DailiesEventToolbar } from "./dailies-event-toolbar"
import { useHseTutorial } from "./hse-page.tutorial"
import { HseTeamsSection } from "./hse-teams/hse-teams-section"

/** The HSE tab's search parameter holding the selected instance key (HSE-only, never carried over). */
const EVENT_PARAM = "event"
/** The list's Sort mode (`energy` or `ignoreGoals`; points per energy without it), so a reload or
 * link keeps it. */
const ORDER_PARAM = "order"
const IGNORE_GOALS_PARAM = "ignoreGoals"

/** "CE nodes only" is Today's shortcut to the Raids Filters' locations: not offered on the event lists. */
const HSE_HIDDEN_QUICK_FILTERS = ["ceNodesOnly"] as const

/**
 * Dailies > HSE: one Home Screen Event instance at a time. By default the running event (or, with
 * none running, the next one as a labelled preview); the switcher opens any other upcoming or past
 * instance, held in the `event` URL parameter so it survives a reload. Every instance with scoring
 * data gets its event details (tier, description, milestones) and, when running or upcoming and
 * personal, its points projection and event teams for Arena, Onslaught and Salvage Run. Only a
 * running or upcoming rule-bearing instance also gets the raid list, which follows the Dailies
 * project (every active goal without one), Filters and Today's quick filters (remembered per
 * browser), all picked in the page toolbar (and shared with Today), and the Planning Settings
 * chosen on Today. The toolbar also holds the event picker (Find), the list's Sort (View: points
 * per energy or energy per item, in the `order` URL parameter) and the "Ignore goals" chip, which
 * swaps the farm list for every point-earning location. Order: toolbar, status line, details (beside
 * the projection on desktop), projection, the raid list, then event teams.
 */
export function HsePage() {
  const context = useOutletContext<DailiesOutletContext>()
  const [searchParams, setSearchParams] = useSearchParams()
  const state = useActiveHomeScreenEvent()
  const [quickFilters, setQuickFilters] = useTodayQuickFilters()
  // The battle dialog's open state lives outside this page, so a location's info button
  // re-renders only the dialog.
  const battleDialog = useCampaignBattleDialog()
  // One object per selection, so the memoised farm list does not re-render on a keystroke.
  const quickOptions = useMemo(
    () => todayQuickFilterOptions(quickFilters),
    [quickFilters]
  )
  const requestedOrder = searchParams.get(ORDER_PARAM)
  const listOrder = requestedOrder === "energy" ? "energy" : "points"
  // `?order=ignoreGoals` is the link shape from when Ignore goals was a Sort option.
  const ignoreGoals =
    searchParams.get(IGNORE_GOALS_PARAM) === "1" ||
    requestedOrder === "ignoreGoals"
  // Stable, so the memoised farm list does not re-render on a projection keystroke.
  const setListView = useCallback(
    (view: HseListView) =>
      setSearchParams(
        (previous) => {
          const params = new URLSearchParams(previous)
          if (view.order === "points") params.delete(ORDER_PARAM)
          else params.set(ORDER_PARAM, view.order)
          if (view.ignoreGoals) params.set(IGNORE_GOALS_PARAM, "1")
          else params.delete(IGNORE_GOALS_PARAM)
          return params
        },
        { replace: true }
      ),
    [setSearchParams]
  )

  const requestedKey = searchParams.get(EVENT_PARAM)
  const selection =
    state.status === "ready"
      ? resolveHomeScreenEventSelection(state.instances, state, requestedKey)
      : null
  const instance = selection?.instance ?? null
  // A running or upcoming rule-bearing instance has lists (live, or a labelled preview).
  const target = selectListTarget(instance)
  const raidRule = target?.rule ?? null
  const stale = selection?.stale ?? false
  const points = useHseProjection(instance)
  const pointsIcon = instance
    ? homeScreenEventPointsIcon(
        instance.entry.definitionId,
        instance.entry.parameters
      )
    : undefined
  const shown = hseSectionsShown(points)
  const teams = useHseTeamRecommendations(instance, points)

  useHseTutorial({
    hasSwitcher: state.status === "ready",
    hasDetails: shown.details,
    hasTierRules:
      points.status === "ready" &&
      points.details.hasTierChoice &&
      !!points.details.playerTier,
    hasMilestones: shown.milestones,
    hasProjection: shown.projection,
    hasTeams: teams.status !== "hidden",
    hasLists: !!target,
  })

  // A key that no longer resolves falls back to the default and leaves the URL, replacing the entry
  // so Back does not loop through it.
  useEffect(() => {
    if (!stale) return
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous)
        params.delete(EVENT_PARAM)
        return params
      },
      { replace: true }
    )
  }, [stale, setSearchParams])

  // Picking the default instance clears the parameter, so the plain tab always means "current".
  const selectInstance = (key: string) =>
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous)
      if (key === selection?.defaultInstance?.key) params.delete(EVENT_PARAM)
      else params.set(EVENT_PARAM, key)
      return params
    })

  const listView: HseListView = { order: listOrder, ignoreGoals }

  return (
    <section className="space-y-5" data-testid="hse-page">
      <DailiesEventToolbar
        context={context}
        picker={
          state.status === "ready" ? (
            <EventSwitcher
              instances={state.instances}
              onSelect={selectInstance}
              selectedKey={instance?.key ?? null}
            />
          ) : null
        }
        raids={
          raidRule
            ? {
                quickFilters,
                onQuickFiltersChange: setQuickFilters,
                hiddenQuickFilters: HSE_HIDDEN_QUICK_FILTERS,
                extraChips: (
                  <HseIgnoreGoalsChip
                    onViewChange={setListView}
                    view={listView}
                  />
                ),
              }
            : null
        }
        testIdPrefix="hse"
        view={
          raidRule ? (
            <HseSortControl onViewChange={setListView} view={listView} />
          ) : undefined
        }
      />
      <div data-testid="hse-status">
        <EventStatusLine instance={instance} state={state} />
      </div>
      {instance && shown.details ? (
        <div
          className={
            shown.projection
              ? "space-y-5 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0"
              : undefined
          }
          data-testid="hse-event-row"
        >
          <EventDetails pointsIcon={pointsIcon} state={points} />
          <PointsProjection
            hasRaidLists={!!raidRule}
            pointsIcon={pointsIcon}
            state={points}
          />
        </div>
      ) : null}
      {target && !target.live ? (
        <EventPreviewBanner entry={target.entry} />
      ) : null}
      {raidRule ? (
        <div data-testid="hse-sections">
          {ignoreGoals ? (
            <EventLocationsSection
              onShowLocation={battleDialog.show}
              order={listOrder}
              pointsIcon={pointsIcon}
              quickFilters={quickOptions}
              rule={raidRule}
            />
          ) : (
            <EventFarmSection
              onShowLocation={battleDialog.show}
              order={listOrder}
              pointsIcon={pointsIcon}
              projectId={context.projectId}
              quickFilters={quickOptions}
              rule={raidRule}
            />
          )}
        </div>
      ) : null}
      <HseTeamsSection view={teams} />
      <CampaignBattleDialogHost
        dialog={battleDialog}
        useRewardFormat={useEventRewardFormat}
      />
    </section>
  )
}
