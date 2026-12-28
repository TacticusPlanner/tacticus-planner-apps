export { useDailyRaids } from "./model/use-daily-raids"
// Raids Filters: the trigger and notice are shared by Today and the Dailies > HSE tab, which also
// read the one persisted filter inside this slice (`useRaidsFilters`).
export { RaidsFiltersTrigger } from "./ui/raids-filters/raids-filters-trigger"
export { FilteredOutNotice } from "./ui/raids-filters/filtered-out-notice"
export {
  countActiveFilterGroups,
  emptyRaidsFilters,
  type RaidsFilters,
} from "./model/raids-filters/raids-filters.domain"
export { useRaidsFilters } from "./model/raids-filters/use-raids-filters"
// Today's quick filters (Fewer raids, Combine goals): remembered per browser.
export { TodayQuickFilterChips } from "./ui/today-quick-filters/today-quick-filter-chips"
export { useTodayQuickFilters } from "./model/today-quick-filters/use-today-quick-filters"
export { todayQuickFilterOptions } from "./model/today-quick-filters/today-quick-filters"
// Raid list grouping (by upgrade or by campaign): picked on Today, remembered per browser, followed
// by every raid list inside this slice.
export { RaidGroupingSwitch } from "./ui/raid-grouping-switch"
export { useRaidGrouping } from "./model/raid-grouping/use-raid-grouping"
// Upgrade order on Today and Bonus Raids (time to finish or rarity): picked on Today, remembered
// per browser.
export { RaidSortSwitch } from "./ui/raid-sort-switch"
export { useRaidSort } from "./model/raid-sort/use-raid-sort"
// Dailies > HSE: the active event, the instance switcher, its raid-point rules and the tab's sections.
export { useActiveHomeScreenEvent } from "./model/use-active-home-screen-event"
export {
  useHomeScreenEventCalendar,
  useIsHomeScreenEventLive,
} from "./model/use-home-screen-event-calendar"
export {
  homeScreenEventInstanceKey,
  listHomeScreenEventInstances,
  resolveHomeScreenEventSelection,
  selectActiveHomeScreenEvent,
  selectListTarget,
  type HomeScreenEventEntry,
} from "./model/select-active-home-screen-event"
export {
  homeScreenEventEntryRule,
  homeScreenEventRaidRule,
} from "./model/home-screen-event-raid-rule"
export { EventSwitcher } from "./ui/home-screen-event/event-switcher"
export type { EventBattlePoints } from "./model/home-screen-event-rules"
export { useHomeScreenEventName } from "./model/home-screen-event/use-home-screen-event-name"
export { EventPreviewBanner } from "./ui/home-screen-event/event-preview-banner"
export { EventStatusLine } from "./ui/home-screen-event/event-status-line"
export { EventFarmSection } from "./ui/home-screen-event/event-farm-section"
export {
  HreIgnoreProgressChip,
  HseIgnoreGoalsChip,
  HseSortControl,
} from "./ui/home-screen-event/event-farm-order-switch"
export type { HseListView } from "./ui/home-screen-event/event-farm-order-switch"
export { EventPointsBadge } from "./ui/home-screen-event/event-point-badges"
export { EventLocationRow } from "./ui/home-screen-event/event-location-row"
export { useHomeScreenEventLocations } from "./model/use-home-screen-event-locations"
export { useListPaging } from "./model/use-list-paging"
export { ListPagingControls } from "./ui/list-paging-controls"
export { EventLocationsSection } from "./ui/home-screen-event/event-locations-section"
export { calculateDailyRaids } from "./model/daily-raids-calc"
// Exported so Today can cross-check its campaign-event status line against the very rule that
// decides whether an event node is schedulable at all (see campaign-event-status.test.tsx).
export { flattenTodayLocations } from "./model/flatten-today-locations"
// Shared by Dailies > Today and the Home raids widget: promotes Bonus Raids into Today once the plan is done.
export { selectTodayRaids } from "./model/select-today-raids"
// Today's energy used of the daily energy, shared by Today's glance and the Home raids card.
export { todayEnergyUsage } from "./model/today-energy-usage"
export type { TodayEnergyUsage } from "./model/today-energy-usage"
// Home's "Open today's raids" on a phone asks Today, through navigation state, to bring its plan into view.
export {
  TODAY_PLAN_ID,
  TODAY_PLAN_JUMP_STATE,
  wantsTodayPlanJump,
} from "./model/today-plan-jump/today-plan-jump"
// Combine goals: Today lists one combined list in pooled-urgency order instead of goal groups.
export { orderCombinedEntries } from "./model/combined-raids-order"
// The rule RaidSchedule uses to drop a location whose real attempts are spent; Today counts its
// visible nodes with it.
export { isLocationVisible } from "./model/location-visibility"
export type {
  DailyRaidBattleResource,
  DailyRaidGoalViewModel,
  DailyRaidLocationViewModel,
  DailyRaidResourceProgress,
  DailyRaidResourceVisual,
  DailyRaidsReadyViewModel,
  DailyRaidsViewModel,
} from "./model/daily-raids.domain"
export type { MissionDeployGroup } from "./model/mission-deploy-groups"
export { ResourceIconWithTooltip } from "./ui/resource-icon"
export { GoalTargetBadge, UnitIcon } from "./ui/resource-card"
// Material details (Raids, Plan > Schedule, Home): a material icon opens them inside the provider.
export { MaterialDetailsProvider } from "./ui/material-details-provider"
export {
  PlannedMaterialDetails,
  PlannedMaterialDetailsBody,
} from "./ui/planned-material-details"
export { LocationRow } from "./ui/location-row"
export { CampaignGroupedList } from "./ui/campaign-group"
export { groupRowsByUpgradeCampaign } from "./model/campaign-groups"
export type { RaidLocationTarget } from "./ui/raid-location-name"
// Shared by Dailies > Raids (Today) and Plan > Schedule, which live in different page slices.
export { RaidSchedule } from "./ui/raid-schedule"
export { RaidState } from "./ui/raid-state"

export {
  buildOnslaughtRuns,
  buildPlanDayCells,
  buildPlanUnitRanges,
} from "./model/plan-day-cells"
export { PLAN_DAY_LIMIT, PlanDayStrip } from "./ui/plan/plan-day-strip"
export { OnslaughtRunList } from "./ui/plan/plan-onslaught-runs"
export { PlanUnitFilter } from "./ui/plan/plan-unit-filter"
export { PlanBlockers } from "./ui/plan-blockers"
// Dailies > HRE: where to raid today for the current mission's campaign objective.
export {
  HreBattlesDetails,
  HreBattlesSummary,
  HreRaidsDetails,
  HreRaidsSummary,
} from "./ui/hre-missions/hre-raids-folds"
export { HreCampaignOutlook } from "./ui/hre-missions/hre-raids-extras"
export {
  type HreRaidsRequest,
  useHreRaids,
} from "./model/hre-missions/use-hre-raids"
export { BattleProgressDialog } from "./ui/battle-progress-dialog"
export { EventTrackMedals } from "./ui/event-track-medals"
export { useSavedBattleProgress } from "./model/use-saved-battle-progress"
export {
  eventTrackMedalStats,
  medalCompletion,
  sumMedalStats,
  trackMedalStats,
  unclaimedTrackRewards,
  type TrackMedalStats,
  type UnclaimedTrackRewards,
} from "./model/battle-progress"
export { UnclaimedRewardsDetails } from "./ui/unclaimed-rewards-details"
export { MedalStats } from "./ui/medal-stats"
export { medalIcon } from "./lib/battle-progress-icons"
