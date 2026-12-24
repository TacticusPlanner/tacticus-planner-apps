type ViewMode = "desktop" | "mobile"

/**
 * Route-level navigation, captured on route change while identified. Carries only the matched
 * route pattern (never the URL) plus its nav section and viewport form - see
 * specs/product-analytics/spec.md's "Navigation is reported as declared page-view events".
 */
type PageViewEvent = {
  type: "page_view"
  routePattern: string
  routeGroup: string
  viewMode: ViewMode
}

/**
 * A Legendary Event team was created, edited or deleted from the event page's Teams section.
 * Carries ids and counts only, never team names.
 */
type LegendaryEventTeamEvent = {
  type: "legendary_event_team_edited" | "legendary_event_team_deleted"
  eventId: string
  laneId: string
  memberCount: number
  objectiveCount: number
  /** Where the team came from, as this device remembers it (deletes only; LE audit 4, X1). */
  origin?: LegendaryEventTeamOrigin
}

/** Where a team came from: the plan wizard, a team suggestion, built by hand, or not known on
 *  this device (made elsewhere or before origins were kept). */
export type LegendaryEventTeamOrigin =
  "wizard" | "suggestion" | "manual" | "unknown"

/** A team was created: from scratch (`manual`) or from a team suggestion, with its 1-based rank in
 *  the suggestions list (null for `manual`). */
type LegendaryEventTeamCreatedEvent = Omit<LegendaryEventTeamEvent, "type"> & {
  type: "legendary_event_team_created"
  source: "manual" | "suggestion"
  suggestionRank: number | null
}

/** Goals Preview was turned on or off on the leaderboard controls or in the team picker. */
type LegendaryEventGoalsPreviewToggledEvent = {
  type: "legendary_event_goals_preview_toggled"
  eventId: string
  enabled: boolean
  surface: "leaderboard" | "picker"
}

/** The goal-creation sheet was opened from a leaderboard row or an Upgrade impact row. */
type LegendaryEventCreateGoalOpenedEvent = {
  type: "legendary_event_create_goal_opened"
  eventId: string
  laneId: string | null
  source: "leaderboard" | "upgradeImpact"
  goalType: "Unlock" | "Ascension" | "Rank" | null
}

/** The goal-creation sheet was opened from a Library character or Machine of War page's Create
 *  goal; `goalType` is the type it preselects (Unlock for a unit the roster doesn't hold). */
type LibraryUnitCreateGoalOpenedEvent = {
  type: "library_unit_create_goal_opened"
  entityType: "Character" | "Mow"
  goalType: "Unlock" | null
}

/** A Library offer's details were opened from its row: with which prices, for an offer of which kind of
 *  event (`none` for one no event sells), and what verdict the row showed (null for a free offer and
 *  one with no value to judge). */
type LibraryOfferDetailsOpenedEvent = {
  type: "library_offer_details_opened"
  prices: "list" | "forYou"
  eventKind:
    | "season"
    | "advent"
    | "blackstoneWeek"
    | "battlePass"
    | "quest"
    | "hre"
    | "legendaryEvent"
    | "hse"
    | "campaignEvent"
    | "none"
  verdict: "great" | "fair" | "poor" | "mixed" | null
}

/** A Library offers filter was set (not cleared). Which filter only, never its value. */
type LibraryOffersFilterSetEvent = {
  type: "library_offers_filter_set"
  filter: "event" | "category" | "reward" | "unit"
}

/** The Library offers' Prices were switched between list prices and the player's own. */
type LibraryOffersPricesChangedEvent = {
  type: "library_offers_prices_changed"
  prices: "list" | "forYou"
}

/** Bulk goal creation finished a run (a first Create or a Retry failed), from Collection's select
 *  mode or a team on the Teams page. Counts only: the units sent, the goals they asked for, and the
 *  units whose request failed. */
type BulkGoalsCreatedEvent = {
  type: "collection_bulk_goals_created" | "team_bulk_goals_created"
  unitCount: number
  goalCount: number
  failedUnitCount: number
}

/** A lane's Upgrade impact section was expanded. */
type LegendaryEventUpgradeImpactExpandedEvent = {
  type: "legendary_event_upgrade_impact_expanded"
  eventId: string
  laneId: string
  /** null when the section had no rows to count (loading, no teams, no estimates). */
  rowCount: number | null
}

/** The Suggest teams dialog was opened on a lane. */
type LegendaryEventTeamSuggestionsOpenedEvent = {
  type: "legendary_event_team_suggestions_opened"
  eventId: string
  laneId: string
  suggestionCount: number
}

/** A team's clear depth for the current run was set by hand (null when cleared). `estimate` is
 *  the estimate shown at the time (null when none), `fromEstimate` whether the edit started from
 *  it: together the override log for tuning clear estimates. */
type LegendaryEventDepthSetEvent = {
  type: "legendary_event_depth_set"
  eventId: string
  laneId: string
  depth: number | null
  estimate: number | null
  fromEstimate: boolean
} & LegendaryEventEstimateSnapshot & {
    /** Where the depth was set: the team card's stepper, the team editor, a Next token card
     *  action (Maybe clear / Stop here), or a Stop here on a whole battle of the progress grid. */
    source: "card" | "editor" | "tokenAction" | "grid"
  }

/** The clear estimate the player saw for a team, for tuning the curve: its safe and best depths
 *  (the headline is `estimate`), the effective and raw team power, the member count, the member
 *  unit ids and objective indexes (catalog `index` on the lane), and the curve version so results
 *  under different curves are not mixed. Null where unknown. */
export type LegendaryEventEstimateSnapshot = {
  sureDepth: number | null
  stretchDepth: number | null
  effectivePower: number | null
  teamPower: number | null
  unitIds: readonly string[] | null
  objectiveIndexes: readonly number[] | null
  memberCount: number | null
  /** Each member's power without horde-mode multipliers, in `unitIds` order. */
  memberPowers: readonly number[] | null
  /** The strongest member's share of `teamPower` (0–1): low means no carry. */
  topMemberShare: number | null
  curveVersion: string
}

/** The battle a Next token was for: its catalog power and the curve ratio the team's effective power
 *  reaches on it (the estimate reads sure from `sureRatio`, out of reach below `stretchRatio`). */
export type LegendaryEventBattleSnapshot = {
  battlePower: number | null
  powerRatio: number | null
}

/**
 * A Next token card action: the token's team fell short on a battle (Maybe clear, logged as
 * `partlyCleared`, or Stop here, logged as `couldNotClear`). The direct "this team failed at battle N" label for tuning clear estimates, with the
 * estimate the player saw, the team's depth before and after, and whether another team of the lane
 * reaches the battle (then the cells stay unmarked).
 */
type LegendaryEventTokenResultEvent = {
  type: "legendary_event_token_result"
  eventId: string
  run: number | null
  laneId: string
  /** 0-based. */
  battleIndex: number
  /** `stoppedEarly`: Try another team, the player ended the team before trying this battle. */
  outcome: "partlyCleared" | "couldNotClear" | "stoppedEarly"
  /** The headline estimate (null without one). */
  estimate: number | null
  depthBefore: number | null
  depthBeforeManual: boolean
  depthAfter: number | null
  otherTeamReaches: boolean
} & LegendaryEventEstimateSnapshot &
  LegendaryEventBattleSnapshot

/**
 * A Next token the card showed was later cleared in sync (every cell it planned to clear): the
 * success label that pairs with `legendary_event_token_result`, so estimate hit rates are not read
 * from failures alone. Carries the estimate and the team's depth as they were when the token showed.
 */
type LegendaryEventTokenClearedEvent = {
  type: "legendary_event_token_cleared"
  eventId: string
  run: number | null
  laneId: string
  /** 0-based. */
  battleIndex: number
  /** The headline estimate (null without one). */
  estimate: number | null
  /** The team's depth when the token showed, and whether it was manual. */
  depth: number | null
  depthManual: boolean
} & LegendaryEventEstimateSnapshot &
  LegendaryEventBattleSnapshot

/** Use estimate was pressed: the manual depth was cleared so the estimate shows again. */
type LegendaryEventDepthEstimateRestoredEvent = {
  type: "legendary_event_depth_estimate_restored"
  eventId: string
  laneId: string
  estimate: number
}

/** One run's inputs (missions, premium missions, bundle, Oh So Close shards) were saved from the
 *  run inputs drawer; once per saved write. */
type LegendaryEventRunInputsSavedEvent = {
  type: "legendary_event_run_inputs_saved"
  eventId: string
  run: number
  regularMissions: number
  premiumMissions: number
  bundlePurchased: boolean
  closeShards: number
}

/** The 1-click plan wizard opened, from the Overview button, the Plan tab empty state, the run
 *  tab before the first team, the Suggest teams link or a link. */
type LegendaryEventPlanWizardOpenedEvent = {
  type: "legendary_event_plan_wizard_opened"
  eventId: string
  source: "overview" | "plan" | "run" | "suggestions" | "home" | "link"
}

/** A step of the 1-click plan wizard was shown (its `?step=` is stripped from page views), so a
 *  funnel can say which step loses players (LE audit 4, X1). */
type LegendaryEventPlanWizardStepEvent = {
  type: "legendary_event_plan_wizard_step_viewed"
  eventId: string
  step: "target" | "upgrades" | "teams" | "review"
}

/** An event page tab was shown: on opening the page and on each tab change, which page views
 *  can't tell apart (the route pattern drops the tab) (LE audit 4, X1). */
type LegendaryEventTabViewedEvent = {
  type: "legendary_event_tab_viewed"
  eventId: string
  tab: "overview" | "teams" | "progress" | "plan" | "run" | "leaderboards"
  /** Whether the tab was the page's default rather than picked. */
  isDefault: boolean
}

/** A target step was chosen in the 1-click plan wizard, with its verdict once the upgrade search was
 *  over; `stillChecking` when the player left the wizard before that. Only the last choice made while
 *  the search runs is sent. */
type LegendaryEventPlanTargetChosenEvent = {
  type: "legendary_event_plan_target_chosen"
  eventId: string
  step: string
  verdict:
    | "reachableNow"
    | "needsUpgrades"
    | "close"
    | "tooAmbitious"
    | "stillChecking"
}

/** The 1-click plan wizard's Create finished (`ok` false when an item failed). `goals` counts the
 *  goals created and `existingGoals` those that already existed and joined the project. The failed
 *  parts and the reasons are in the same order, one per failed item, to say what stops a plan. */
type LegendaryEventPlanCreatedEvent = {
  type: "legendary_event_plan_created"
  eventId: string
  goals: number
  existingGoals: number
  teams: number
  ok: boolean
  /** The goals were put before the player's other goals, after them, or there were none. */
  goalPlacement: "first" | "after" | "none"
  failedParts: (
    "project" | "existingGoals" | "goals" | "goalOrder" | "teams" | "runs"
  )[]
  failureReasons: string[]
}

/** The account's Show paid options (Legendary Event settings) was turned on or off. */
type LegendaryEventPaidOptionsToggledEvent = {
  type: "legendary_event_paid_options_toggled"
  on: boolean
}

/** The plan's notes were saved (`length` 0 when they were cleared). */
type LegendaryEventNotesSavedEvent = {
  type: "legendary_event_notes_saved"
  eventId: string
  length: number
}

/** A Maybe clear / Stop here mark was set (or cleared, status null) on one cell or a whole battle
 *  of the Synced progress grid, or on a planned token's cells from the Next token card. */
type LegendaryEventAnnotationSetEvent = {
  type: "legendary_event_annotation_set"
  eventId: string
  laneId: string
  battleIndex: number
  cellCount: number
  status: "maybeClear" | "stopHere" | null
  scope: "cell" | "battle" | "token"
}

/** The Next token card's state: a token, or which empty state it shows. */
type LegendaryEventNextTokenState =
  "token" | "noTeams" | "noDepth" | "nothingLeft" | "allCleared" | "unavailable"

/** The Next token card rendered (once per page view and state change). */
type LegendaryEventNextTokenShownEvent = {
  type: "legendary_event_next_token_shown"
  eventId: string
  state: LegendaryEventNextTokenState
  planLength: number
  tokensLeftOver: number
}

/** The Token plan section was expanded. */
type LegendaryEventTokenPlanExpandedEvent = {
  type: "legendary_event_token_plan_expanded"
  eventId: string
  planLength: number
}

/** The Run forecast section was expanded. */
type LegendaryEventRunForecastExpandedEvent = {
  type: "legendary_event_run_forecast_expanded"
  eventId: string
}

/** The Legendary Events master table was opened (once per visit) with its starting controls. */
type LegendaryEventMasterTableViewedEvent = {
  type: "legendary_event_master_table_viewed"
  eventCount: number
  unitSet: "all" | "unlocked" | "inTeams"
  pointsMode: "remaining" | "all" | "estimated"
}

/** A master table control changed: `value` is the new unit set, points mode, sort (an event id,
 *  or "total") or "on" / "off" for the new characters filter; for the event picker `eventCount` carries the new selection size instead. */
type LegendaryEventMasterTableChangedEvent = {
  type: "legendary_event_master_table_changed"
  control: "events" | "unitSet" | "pointsMode" | "sort" | "onlyNew"
  value: string | null
  eventCount: number | null
}

/** The event page's Last run card first became visible (once per page view). */
type LegendaryEventLastRunViewedEvent = {
  type: "legendary_event_last_run_viewed"
  eventId: string
  run: number
  teamCount: number
  deltaCount: number
}

/** The event page opened for the first time after a run ended (once per run and browser): how the
 *  run went against its plan. Points are rounded to the nearest hundred. */
type LegendaryEventRunCompletedEvent = {
  type: "legendary_event_run_completed"
  eventId: string
  run: number
  /** The event points at the run's last synced progress. */
  points: number
  /** The points of the project planned for this run; null without one. */
  targetPoints: number | null
  /** The run's end points when the token plan first forecast them; null when the page never showed
   *  a plan during the run in this browser. */
  forecastPoints: number | null
  /** Tokens held at the last sync the page saw during the run; null when it saw none. */
  tokensLeft: number | null
  /** How many whole hours the run still had at that sync. */
  hoursLeftAtSync: number | null
  teamCount: number
}

/** The Earlier runs list of an archived or upcoming event was opened. */
type LegendaryEventEarlierRunsExpandedEvent = {
  type: "legendary_event_earlier_runs_expanded"
  eventId: string
  recordCount: number
}

/** The horde-mode Tier List page was opened (once per visit). */
type LegendaryEventTierListViewedEvent = {
  type: "legendary_event_tier_list_viewed"
}

/** A Tier List tile's details opened; `tier` is the tier name or "untiered". */
type LegendaryEventTierListUnitOpenedEvent = {
  type: "legendary_event_tier_list_unit_opened"
  unitId: string
  tier: string
}

/** An HRE's state on Dailies > HRE: running, a preview of the next one, or past. */
type HreEventState = "running" | "upcoming" | "past"

/** Where a Quest battle was opened from: a list row, a "Points left" chip, a goal drop, the
 *  battle view's Previous / Next, a prep-list battle link or a score-table row. */
type QuestBattleSource =
  "list" | "pointsLeft" | "goalDrops" | "stepper" | "prep" | "scores"

/** Dailies > Quest: a battle's detail was opened. */
type QuestBattleOpenedEvent = {
  type: "quest_battle_opened"
  heroId: string
  battle: number
  source: QuestBattleSource
}

/** Dailies > Quest: a best attempt changed (medals, Lightning Victory points or an objective tick). */
type QuestScoreEnteredEvent = {
  type: "quest_score_entered"
  heroId: string
  battle: number
  field: "medals" | "lightning" | "objective"
}

/** Dailies > Quest: the "Tokens now" entry was set or cleared. */
type QuestTokensSetEvent = {
  type: "quest_tokens_set"
  heroId: string
  cleared: boolean
}

/** Dailies > Quest: another quest was picked; `status` is its calendar run (none when unlisted). */
type QuestHeroBrowsedEvent = {
  type: "quest_hero_browsed"
  heroId: string
  status: "live" | "next" | "later" | "past" | "none"
}

/** Dailies > Quest: a battle's "All options" team dialog was opened. */
type QuestTeamOptionsOpenedEvent = {
  type: "quest_team_options_opened"
  heroId: string
  battle: number
}

/** Dailies > Quest: a goal button was used: the Rewards card's (the featured hero's Unlock or
 *  Ascension goal) or a prep-list row's (`unitId`'s Rank goal). */
type QuestGoalOpenedEvent = {
  type: "quest_goal_opened"
  heroId: string
  action: "open" | "create"
  source: "rewards" | "prep"
  /** The prep row's unit; null for the Rewards card. */
  unitId: string | null
}

/** Dailies > Quest: the Quest Bundle switch changed. */
type QuestBundleToggledEvent = {
  type: "quest_bundle_toggled"
  heroId: string
  bundle: boolean
}

/** Dailies > HRE was opened (once per visit and shown event). */
type HreTabViewedEvent = {
  type: "hre_tab_viewed"
  eventState: HreEventState
  /** The current mission of a running event; null for a preview or a past event. */
  mission: number | null
  /** "payoff" for a 1.45 event (mission chains), "tracker" for an older one with missions, and
   *  "oldFormat" for an older one that shows its header only. */
  layout: "payoff" | "tracker" | "oldFormat"
}

/** A Survival tab of Plan > Survival. */
type SurvivalTab = "team" | "enemies" | "rewards" | "missions" | "offers"

/** A Survival event's state at the time: running, upcoming, past, or not dated yet. */
type SurvivalEventState = "running" | "upcoming" | "past" | "undated"

/** Plan > Survival tab shown (once per visit, tab and event). */
type SurvivalTabViewedEvent = {
  type: "survival_tab_viewed"
  tab: SurvivalTab
  eventState: SurvivalEventState
}

/** Another HRE was picked in the event switcher. */
type HreEventSwitchedEvent = {
  type: "hre_event_switched"
  eventState: HreEventState
}

/** An objective's progress was stepped ("+1", "+10") or marked done; typing is not reported. */
type HreObjectiveProgressChangedEvent = {
  type: "hre_objective_progress_changed"
  mission: number
  objectiveKind: string
  method: "step" | "markDone"
}

/** An objective's suggestion fold was opened: the raids, the battles by hand, or a token mode's
 *  team (`spare`: a manual objective played with spare tokens). */
type HreFoldOpenedEvent = {
  type: "hre_fold_opened"
  mission: number
  objectiveKind: string
  suggestion:
    "raids" | "battles" | "arena" | "onslaught" | "salvageRun" | "guildRaid"
  spare: boolean
}

/** An objective's 'i' (the game's hint and our tip) was opened. */
type HreObjectiveInfoOpenedEvent = {
  type: "hre_objective_info_opened"
  objectiveKind: string
}

/** A suggested battle's enemies were opened from the HRE tab. */
type HreLocationOpenedEvent = {
  type: "hre_location_opened"
}

/** "Mission complete" was pressed. */
type HreMissionCompletedEvent = {
  type: "hre_mission_completed"
  mission: number
}

/** The HRE payoff's spend preset was picked. */
type HrePayoffPresetChosenEvent = {
  type: "hre_payoff_preset_chosen"
  preset: "free" | "light" | "heavy"
}

/** The HRE payoff's leaderboard rank was picked; null is outside every listed rank. */
type HrePayoffRankChosenEvent = {
  type: "hre_payoff_rank_chosen"
  rank: number | null
}

/** A 1.45 HRE chain's "missions done" changed: "Mark done" in Today, or a step in My progress. */
type HreChainProgressChangedEvent = {
  type: "hre_chain_progress_changed"
  chain: string
  premium: boolean
  source: "today" | "progress"
}

/** The next HRE crate was marked opened in Today. */
type HreCrateOpenedEvent = {
  type: "hre_crate_opened"
}

/** A tier was made the HRE target in Points needed; null when the target was cleared. */
type HrePayoffTargetChosenEvent = {
  type: "hre_payoff_target_chosen"
  tier: string | null
}

/** Event points were typed on the HRE tab (never their value): the points planned before the start,
 *  or the points earned so far. */
type HrePayoffPointsSetEvent = {
  type: "hre_payoff_points_set"
  points: "planned" | "earned"
}

/** The HRE tab's link to the event's offers in the Library was followed. */
type HreOffersOpenedEvent = {
  type: "hre_offers_opened"
}

/** "Create goal" was pressed on an ended HRE, with the goal type it starts on. */
type HreGoalOpenedEvent = {
  type: "hre_goal_opened"
  goalType: string | null
}

/** Where the install offer was opened from. */
type AppInstallSource = "homeCard" | "accountMenu" | "search"

/** How this browser installs the app (widgets/app-install's InstallPlatform). */
type AppInstallPlatform =
  "ios" | "macSafari" | "android" | "desktop" | "unsupported"

/** The install guide opened, from the Home card, the account menu or navigation search. `canPrompt` is whether the
 *  browser offered its one-tap install prompt, rather than manual steps only. */
type AppInstallGuideOpenedEvent = {
  type: "app_install_guide_opened"
  source: AppInstallSource
  platform: AppInstallPlatform
  canPrompt: boolean
}

/** The browser's install prompt was answered. */
type AppInstallPromptAnsweredEvent = {
  type: "app_install_prompt_answered"
  source: AppInstallSource
  outcome: "accepted" | "dismissed"
}

/** The Home install banner was dismissed before installing. */
type AppInstallCardDismissedEvent = {
  type: "app_install_card_dismissed"
  platform: AppInstallPlatform
}

/** The player downloaded an export of their data: which sections, in which format, and where they
 *  opened it from. Never any of the exported values. */
type DataExportedEvent = {
  type: "data_exported"
  sections: string[]
  format: "json" | "csv"
  source: "accountMenu" | "collection"
}

/** A roster snapshot was taken from Collection (never its name); `fromLastSync` when it used the
 *  stored roster after the fresh sync failed. */
type RosterSnapshotTakenEvent = {
  type: "roster_snapshot_taken"
  fromLastSync: boolean
  count: number
}

/** The player made a roster share link (never the token); `replaced` when it replaced an old one. */
type RosterShareLinkCreatedEvent = {
  type: "roster_share_link_created"
  replaced: boolean
}

/** The player copied their roster share link, or handed it to the device's share sheet. */
type RosterShareLinkCopiedEvent = {
  type: "roster_share_link_copied"
  method: "copy" | "share"
}

/** The player turned their roster share link off. */
type RosterShareLinkTurnedOffEvent = {
  type: "roster_share_link_turned_off"
}

/** Collection's compare mode was turned on, or its sources changed. */
type RosterCompareOpenedEvent = {
  type: "roster_compare_opened"
  fromKind: "snapshot" | "runRecord" | "none"
  toKind: "current" | "snapshot" | "runRecord"
}

/** A compare summary metric was selected to narrow the list. */
type RosterCompareMetricSelectedEvent = {
  type: "roster_compare_metric_selected"
  metric: string
}

/** A personal roster snapshot was renamed, deleted or (an automatic one) kept (never its name). */
type RosterSnapshotManagedEvent = {
  type:
    | "roster_snapshot_renamed"
    | "roster_snapshot_deleted"
    | "roster_snapshot_kept"
}

/** The raid list grouping was switched on Dailies > Raids (by upgrade or by campaign). It applies to
 *  every raid list on that browser, so the latest event per person is their current choice. */
type DailyRaidsGroupingChangedEvent = {
  type: "daily_raids_grouping_changed"
  grouping: "upgrade" | "campaign"
}

/** The upgrade order on Today and Bonus Raids was switched on Dailies > Raids (time to finish or
 *  rarity). It applies on that browser, so the latest event per person is their current choice. */
type DailyRaidsSortChangedEvent = {
  type: "daily_raids_sort_changed"
  sort: "time" | "rarity"
}

/** A plan option chip on Raids, HSE or HRE was turned on or off: how often players want another plan
 *  than their planning settings for one visit. The option is what the chip does when on. */
type DailyRaidsPlanOptionToggledEvent = {
  type: "daily_raids_plan_option_toggled"
  option:
    | "fewerRaids"
    | "tiedLocations"
    | "combineGoals"
    | "byPriority"
    | "raidableOnly"
    | "withManual"
    | "ceNodesOnly"
  isOn: boolean
}

/** A raid setting was changed in Planning settings: which ones players move off the defaults. */
type PlanningSettingChangedEvent = {
  type: "planning_setting_changed"
  setting:
    "raidOrder" | "fewerRaids" | "raidableOnly" | "raidLocations" | "xpIncome"
  value:
    | "byPriority"
    | "combined"
    | "on"
    | "off"
    | "allowed"
    | "leftOut"
    | "typed"
    | "calculator"
}

/** How navigation search was opened: the Ctrl/⌘ K shortcut, the desktop top bar's search button,
 *  the phone's Menu (the bar's More button), or the phone Home's search field. */
type NavigationSearchSource =
  "shortcut" | "topBar" | "mobileMenu" | "homeSearch"

/** Navigation search was opened. */
type NavigationSearchOpenedEvent = {
  type: "navigation_search_opened"
  source: NavigationSearchSource
  viewMode: ViewMode
}

/**
 * A navigation search row or Menu chip was picked. `itemKind` is a page, a recent page, a quick
 * action, a unit's Create goal or Find in Collection, or an entity kind; `target` is the page's nav
 * path, the action id or the entity's game id, never what was typed. Only the query's length is
 * reported. `position` is 1-based within the list (or the chip row, `group` "chips").
 */
type NavigationSearchItemSelectedEvent = {
  type: "navigation_search_item_selected"
  itemKind:
    | "page"
    | "recentPage"
    | "action"
    | "unitGoal"
    | "collectionSearch"
    | "factions"
    | "characters"
    | "mows"
    | "npcs"
    | "raidBosses"
    | "campaigns"
    | "legendaryEvents"
    | "items"
    | "upgrades"
  target: string
  group: string
  position: number
  queryLength: number
  method: "keyboard" | "pointer"
  viewMode: ViewMode
}

/** Navigation search closed without a pick: the query's length and the rows it listed. */
type NavigationSearchDismissedEvent = {
  type: "navigation_search_dismissed"
  queryLength: number
  resultCount: number
  viewMode: ViewMode
}

/** What a phone navigation tap opened: a bottom bar slot, the More button (`menu`), the floating
 *  Sync button, the header's page picker, or a header button (Feedback, What's new, the account
 *  avatar). `createGoal`, `signUp`, `library` and `myGame` were bar slots of earlier versions. */
export type MobileNavTarget =
  | "home"
  | "plan"
  | "dailies"
  | "legendaryEvents"
  | "library"
  | "myGame"
  | "createGoal"
  | "sync"
  | "signUp"
  | "menu"
  | "pagePicker"
  | "feedback"
  | "whatsNew"
  | "account"

/** A phone navigation control was tapped. `navVersion` says which phone navigation drew it: "v1"
 *  (the six-slot bar until December 2026), "v2" (the staging-only page picker header and five-slot
 *  bar), "v3" (the floating bar with the round More button and the floating Sync button). */
type MobileNavTappedEvent = {
  type: "mobile_nav_tapped"
  target: MobileNavTarget
  navVersion: "v1" | "v2" | "v3"
}

/** Where on the phone Home a tap landed (spec: product-analytics). */
export type HomeSection =
  | "search"
  | "quickLink"
  | "rightNow"
  | "event"
  | "guild"
  | "legendaryEvent"
  | "nextLegendaryEvent"

/** A phone Home item was tapped: `section` is the block, `target` the opened page's route pattern
 *  or the item's kind (a token's mode, an event's type), `position` its 0-based place in the block.
 *  No ids or names. */
type HomeItemTappedEvent = {
  type: "home_item_tapped"
  section: HomeSection
  target: string
  position: number
}

/** A phone Home carousel was swiped, once per carousel per Home visit. */
type HomeCarouselScrolledEvent = {
  type: "home_carousel_scrolled"
  carousel: "quickLinks" | "events"
}

/** An error nothing else handled (spec: client-error-reporting), sent as PostHog's `$exception` so
 *  it lands in Error Tracking. Message and stack have URL query strings removed; the route is
 *  reported as its nav section, never the URL. */
type ClientErrorEvent = {
  type: "client_error"
  name: string
  message: string
  stack: string | null
  context: string | null
  routeGroup: string
}

/** Local reads (IndexedDB) failed after their own retry: the reads that failed together within a
 *  short window (`catalog:raids`, `player:characters`, `composite:<name>`) and the error name each
 *  failed with, in the same order. Each read is sent once per page load. No data, ids or URLs;
 *  the browser comes from PostHog's own user-agent properties. */
type LocalReadFailedEvent = {
  type: "local_read_failed"
  reads: string[]
  errorNames: string[]
  routeGroup: string
}

/** A control was tapped 3 or more times within a second (see `rage-tap.ts`): the sign that it did
 *  nothing the player could see. Named by its test id with ids replaced, never by page text. */
type RageTapEvent = {
  type: "rage_tap"
  control: string | null
  controlKind: string
  isDisabled: boolean
  xBand: number
  yBand: number
  routePattern: string | null
  routeGroup: string
}

/** An API call failed and left a query with nothing to show, or a mutation in its error state (see
 *  `shared/api/api-error-watch.ts`). The API route template, never the URL, and the paths of the
 *  fields a validation failure names, never their values or messages. `networkCause` says why a
 *  status 0 got no response. */
type ApiErrorShownEvent = {
  type: "api_error_shown"
  apiRoute: string
  status: number
  issueCode: string | null
  invalidFields: string[]
  networkCause: "offline" | "timeout" | "network" | null
  kind: "query" | "mutation"
  routePattern: string | null
  routeGroup: string
}

/** The user reset the planner's data on this device (Reset local data): how the delete went
 *  (`deleted`, `blocked` by another tab, or `stuck`) and how many local reads were failing then. */
type LocalDataResetEvent = {
  type: "local_data_reset"
  outcome: "deleted" | "blocked" | "stuck"
  failingReadCount: number
  routeGroup: string
}

/**
 * Every event the product may report to the analytics destination. A discriminated union rather
 * than a free-form property bag, so declaring a new event is a type change here rather than an
 * arbitrary payload at a call site - see tacticus-planner-docs/analytics/events-catalog.md.
 */
/**
 * One step the sign-in machinery took (restore, quiet renewal, redirect), recorded on the device and
 * sent once the user is identified, dated when it happened - see specs/product-analytics/spec.md's
 * "Sign-in steps are reported once identified". Step names, outcomes and protocol error codes only.
 */
type AuthStepEvent = {
  type: "auth_step"
  step: string
  /** Epoch ms when the step happened. */
  occurredAt: number
  /** Groups the steps of one page load. */
  pageLoad: string
  outcome: string | null
  errorCode: string | null
  from: string | null
  reason: string | null
  trigger: string | null
  method: string | null
  freshLogin: boolean | null
  /** How the page a redirect returned to was loaded (`navigate`, `reload`, `back_forward`). */
  navigationType: string | null
  /** The build that recorded the step; the event's own app version is the sending build's. */
  recordedAppVersion: string | null
}

/** The Tacticus Planner Link dialog was opened from the top bar (`mac` = upload only). */
type LinkDialogOpenedEvent = {
  type: "link_dialog_opened"
  platform: "windows" | "mac"
}

/** What the Link dialog found on this PC: sent for the first check after opening and again whenever
 *  a later check (tab focus, Check again) finds something else, so not running -> ready shows. */
type LinkStatusCheckedEvent = {
  type: "link_status_checked"
  status: "ready" | "noGameFile" | "notRunning"
  /** Link's version, when Link answered. */
  linkVersion: string | null
}

/** A Link sync ended: read through Link or from an uploaded file, and how it ended. Never the file,
 *  the player name or what changed beyond a count. */
type LinkSyncFinishedEvent = {
  type: "link_sync_finished"
  source: "link" | "upload"
  result: "done" | "notRunning" | "noGameFile" | "badFile" | "failed"
  linkVersion: string | null
  /** How many sections (Incursion, campaigns, Onslaught) the sync updated; 0 unless `done`. */
  updatedSections: number
}

export type AnalyticsEvent =
  | PageViewEvent
  | LegendaryEventTeamEvent
  | LegendaryEventTeamCreatedEvent
  | LegendaryEventGoalsPreviewToggledEvent
  | LegendaryEventCreateGoalOpenedEvent
  | LibraryUnitCreateGoalOpenedEvent
  | LibraryOfferDetailsOpenedEvent
  | LibraryOffersFilterSetEvent
  | LibraryOffersPricesChangedEvent
  | BulkGoalsCreatedEvent
  | LegendaryEventUpgradeImpactExpandedEvent
  | LegendaryEventTeamSuggestionsOpenedEvent
  | LegendaryEventDepthSetEvent
  | LegendaryEventTokenResultEvent
  | LegendaryEventTokenClearedEvent
  | LegendaryEventRunInputsSavedEvent
  | LegendaryEventPaidOptionsToggledEvent
  | LegendaryEventNotesSavedEvent
  | LegendaryEventPlanWizardOpenedEvent
  | LegendaryEventPlanWizardStepEvent
  | LegendaryEventTabViewedEvent
  | LegendaryEventPlanTargetChosenEvent
  | LegendaryEventPlanCreatedEvent
  | LegendaryEventAnnotationSetEvent
  | LegendaryEventDepthEstimateRestoredEvent
  | LegendaryEventNextTokenShownEvent
  | LegendaryEventTokenPlanExpandedEvent
  | LegendaryEventRunForecastExpandedEvent
  | LegendaryEventMasterTableViewedEvent
  | LegendaryEventMasterTableChangedEvent
  | LegendaryEventLastRunViewedEvent
  | LegendaryEventRunCompletedEvent
  | LegendaryEventEarlierRunsExpandedEvent
  | LegendaryEventTierListViewedEvent
  | LegendaryEventTierListUnitOpenedEvent
  | QuestBattleOpenedEvent
  | QuestScoreEnteredEvent
  | QuestTokensSetEvent
  | QuestHeroBrowsedEvent
  | QuestTeamOptionsOpenedEvent
  | QuestGoalOpenedEvent
  | QuestBundleToggledEvent
  | HreTabViewedEvent
  | SurvivalTabViewedEvent
  | HreEventSwitchedEvent
  | HreObjectiveProgressChangedEvent
  | HreFoldOpenedEvent
  | HreObjectiveInfoOpenedEvent
  | HreLocationOpenedEvent
  | HreMissionCompletedEvent
  | HrePayoffPresetChosenEvent
  | HrePayoffRankChosenEvent
  | HreChainProgressChangedEvent
  | HreCrateOpenedEvent
  | HrePayoffTargetChosenEvent
  | HrePayoffPointsSetEvent
  | HreOffersOpenedEvent
  | HreGoalOpenedEvent
  | AppInstallGuideOpenedEvent
  | AppInstallPromptAnsweredEvent
  | AppInstallCardDismissedEvent
  | DataExportedEvent
  | RosterSnapshotTakenEvent
  | RosterShareLinkCreatedEvent
  | RosterShareLinkCopiedEvent
  | RosterShareLinkTurnedOffEvent
  | RosterCompareOpenedEvent
  | RosterCompareMetricSelectedEvent
  | RosterSnapshotManagedEvent
  | DailyRaidsGroupingChangedEvent
  | DailyRaidsSortChangedEvent
  | DailyRaidsPlanOptionToggledEvent
  | PlanningSettingChangedEvent
  | NavigationSearchOpenedEvent
  | MobileNavTappedEvent
  | HomeItemTappedEvent
  | HomeCarouselScrolledEvent
  | NavigationSearchItemSelectedEvent
  | NavigationSearchDismissedEvent
  | LinkDialogOpenedEvent
  | LinkStatusCheckedEvent
  | LinkSyncFinishedEvent
  | AuthStepEvent
  | ClientErrorEvent
  | LocalReadFailedEvent
  | LocalDataResetEvent
  | RageTapEvent
  | ApiErrorShownEvent
