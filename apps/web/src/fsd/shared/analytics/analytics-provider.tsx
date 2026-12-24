/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react"
import type { ReactNode } from "react"
import type { PostHog, PostHogConfig } from "posthog-js"

import type { AnalyticsEvent } from "./analytics-event"
import { sanitizeCapture, setReportedRoutePattern } from "./capture-sanitizer"
import { sampleCapture } from "./event-sampling"
import { startInteractionTracking } from "./web-vitals-routes"
import {
  battleSnapshotProperties,
  estimateSnapshotProperties,
} from "./estimate-snapshot"

// Read fresh (not cached at module scope) so tests can flip VITE_ANALYTICS_ENABLED /
// VITE_POSTHOG_PROJECT_TOKEN with vi.stubEnv without needing vi.resetModules() + a dynamic re-import.
//
// Capture is off unless VITE_ANALYTICS_ENABLED is exactly "true" - only .env.production sets it, so
// local dev and staging never report into the production project even though they carry its token.
function projectToken(): string | undefined {
  if (import.meta.env.VITE_ANALYTICS_ENABLED !== "true") return undefined
  return import.meta.env.VITE_POSTHOG_PROJECT_TOKEN || undefined
}

// Identified users only, no autocapture, no replay, no default pageview - every capture path in
// this module opts in explicitly. See specs/product-analytics/spec.md. Page views are sent as
// PostHog's own $pageview so the built-in Web analytics dashboard works. $pageleave is off: it
// fires only when a tab closes, and the next $pageview's $prev_pageview_duration already says how
// long the page was open. High-volume streams are sampled per user (event-sampling.ts) to keep
// the project inside PostHog's free 1M events a month.
//
// opt_out_capturing_by_default only suppresses event capture - the SDK's init() still makes its
// own /flags and remote-config requests regardless of opt-out state, which is real anonymous
// network traffic the "no anonymous visitor is ever captured" requirement forbids. This app
// declares no feature flags, surveys, web experiments, or site apps (design.md's Non-Goals), so
// advanced_disable_flags/disable_external_dependency_loading turn those requests off entirely
// rather than merely suppressing what they'd send. Verified against a live PostHog project:
// capture()/identify() still queue and flush normally with flags disabled - only flag-dependent
// features (surveys, server-toggled web vitals, etc.) are affected.
//
// Web vitals are therefore switched on here rather than by the project's remote setting, and
// their extension is bundled into the SDK chunk (see loadSdk) instead of fetched from PostHog's CDN.
const initOptions: Partial<PostHogConfig> = {
  api_host: import.meta.env.VITE_POSTHOG_HOST,
  defaults: "2026-08-30",
  opt_out_capturing_by_default: true,
  autocapture: false,
  capture_pageview: false,
  capture_pageleave: false,
  disable_session_recording: true,
  person_profiles: "identified_only",
  // localStorage only: the default also writes a cookie on the parent domain, which every
  // tacticusplanner.app host (V1, staging, prod) then shares and sends with each request.
  persistence: "localStorage",
  advanced_disable_flags: true,
  disable_external_dependency_loading: true,
  // Attribution names the shifted element, the slow interaction's target and the LCP element, so
  // poor values can be traced (selectors and timings only; see specs/product-analytics/spec.md).
  // The SDK then picks the "web-vitals-with-attribution" flavor, which is the one bundled below.
  // ponytail: CLS attribution can keep detached DOM nodes alive in an SPA (PostHog's warning);
  // drop "CLS" from this list once CLS meets its target.
  capture_performance: {
    web_vitals: true,
    web_vitals_attribution: ["CLS", "INP", "LCP"],
  },
  // Sampling runs first, so dropped events are never sanitised.
  before_send: [sampleCapture, sanitizeCapture],
}

// The web-vitals extension registers itself on window when imported, so it must load before init().
async function loadSdk() {
  const [{ default: posthog }] = await Promise.all([
    import("posthog-js"),
    import("posthog-js/dist/web-vitals-with-attribution"),
  ])
  return posthog
}

// No $opt_in event: opting in is an identity-lifecycle detail, not product usage.
const optInOptions = { captureEventName: false } as const

type AnalyticsContextValue = {
  /** The vendor client, or null until the SDK has loaded for an identified user. */
  client: PostHog | null
  identifyUser: (analyticsId: string) => void
  clearIdentity: () => void
}

// Without a provider (and before identification) every action is inert.
const inert: AnalyticsContextValue = {
  client: null,
  identifyUser: () => {},
  clearIdentity: () => {},
}
const AnalyticsContext = createContext<AnalyticsContextValue>(inert)

/**
 * Owns the vendor SDK. Nothing is downloaded until `identifyUser` is first called with a project
 * token configured: only then is `posthog-js` imported (its own chunk), initialised and the user
 * identified, so a signed-out visitor never downloads analytics code
 * (specs/product-analytics/spec.md). A blocked or failed download leaves capture off, silently.
 * Signing out while it downloads discards the loaded SDK: nothing is initialised for that user.
 */
export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<PostHog | null>(null)
  // The id to identify once the SDK resolves; null after sign-out, which cancels a pending load.
  const pendingId = useRef<string | null>(null)
  const loading = useRef(false)

  const identifyUser = useCallback(
    (analyticsId: string) => {
      const token = projectToken()
      if (!token) return
      pendingId.current = analyticsId
      if (client) {
        // Re-running for the user already identified and opted in (e.g. the identity effect
        // re-firing once the SDK has loaded) would only send a redundant $identify.
        if (
          client.get_distinct_id() === analyticsId &&
          !client.has_opted_out_capturing()
        ) {
          return
        }
        client.identify(analyticsId)
        client.opt_in_capturing(optInOptions)
        return
      }
      if (loading.current) return
      loading.current = true
      loadSdk()
        .then((posthog) => {
          const id = pendingId.current
          if (!id) return
          // Lets INP be labelled with the page of the slow tap, not the page open when it's sent.
          startInteractionTracking()
          const instance = posthog.init(token, initOptions)
          instance.identify(id)
          instance.opt_in_capturing(optInOptions)
          setClient(instance)
        })
        // Blocked or failed download: capture stays off and the app carries on, silently.
        .catch(() => {})
        .finally(() => {
          loading.current = false
        })
    },
    [client]
  )

  const clearIdentity = useCallback(() => {
    pendingId.current = null
    if (!client) return
    // Opt out *before* reset(): reset() assigns a fresh anonymous id, and opting out afterwards
    // would leave a window in which that fresh anonymous identity could be captured - exactly the
    // anonymous capture the spec forbids.
    client.opt_out_capturing()
    client.reset()
  }, [client])

  const value = useMemo(
    () => ({ client, identifyUser, clearIdentity }),
    [client, identifyUser, clearIdentity]
  )

  return <AnalyticsContext value={value}>{children}</AnalyticsContext>
}

/**
 * The narrow set of analytics actions the rest of the app may perform - identity lifecycle plus
 * declared-event capture. No caller outside this file ever touches the vendor client directly.
 * `isReady` turns true once the SDK has loaded for an identified user.
 */
export function useAnalyticsActions() {
  const { client, identifyUser, clearIdentity } = useContext(AnalyticsContext)

  const captureEvent = useCallback(
    (event: AnalyticsEvent) => {
      // Nothing is captured before the SDK has loaded for an identified user.
      if (!client) {
        return
      }
      switch (event.type) {
        case "page_view":
          setReportedRoutePattern(event.routePattern, window.location.pathname)
          client.capture("$pageview", {
            route_pattern: event.routePattern,
            route_group: event.routeGroup,
            view_mode: event.viewMode,
          })
          break
        case "legendary_event_team_created":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            member_count: event.memberCount,
            objective_count: event.objectiveCount,
            source: event.source,
            suggestion_rank: event.suggestionRank,
          })
          break
        case "legendary_event_team_edited":
        case "legendary_event_team_deleted":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            member_count: event.memberCount,
            objective_count: event.objectiveCount,
            ...(event.origin === undefined ? {} : { origin: event.origin }),
          })
          break
        case "legendary_event_depth_set":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            depth: event.depth,
            estimate: event.estimate,
            from_estimate: event.fromEstimate,
            source: event.source,
            ...estimateSnapshotProperties(event),
          })
          break
        case "legendary_event_token_result":
          client.capture(event.type, {
            event_id: event.eventId,
            run: event.run,
            lane_id: event.laneId,
            battle_index: event.battleIndex,
            outcome: event.outcome,
            estimate: event.estimate,
            depth_before: event.depthBefore,
            depth_before_manual: event.depthBeforeManual,
            depth_after: event.depthAfter,
            other_team_reaches: event.otherTeamReaches,
            ...estimateSnapshotProperties(event),
            ...battleSnapshotProperties(event),
          })
          break
        case "legendary_event_token_cleared":
          client.capture(event.type, {
            event_id: event.eventId,
            run: event.run,
            lane_id: event.laneId,
            battle_index: event.battleIndex,
            estimate: event.estimate,
            depth: event.depth,
            depth_manual: event.depthManual,
            ...estimateSnapshotProperties(event),
            ...battleSnapshotProperties(event),
          })
          break
        case "legendary_event_depth_estimate_restored":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            estimate: event.estimate,
          })
          break
        case "legendary_event_run_inputs_saved":
          client.capture(event.type, {
            event_id: event.eventId,
            run: event.run,
            regular_missions: event.regularMissions,
            premium_missions: event.premiumMissions,
            bundle_purchased: event.bundlePurchased,
            close_shards: event.closeShards,
          })
          break
        case "legendary_event_paid_options_toggled":
          client.capture(event.type, { on: event.on })
          break
        case "legendary_event_notes_saved":
          client.capture(event.type, {
            event_id: event.eventId,
            length: event.length,
          })
          break
        case "legendary_event_plan_wizard_opened":
          client.capture(event.type, {
            event_id: event.eventId,
            source: event.source,
          })
          break
        case "legendary_event_plan_wizard_step_viewed":
          client.capture(event.type, {
            event_id: event.eventId,
            step: event.step,
          })
          break
        case "legendary_event_tab_viewed":
          client.capture(event.type, {
            event_id: event.eventId,
            tab: event.tab,
            is_default: event.isDefault,
          })
          break
        case "legendary_event_plan_target_chosen":
          client.capture(event.type, {
            event_id: event.eventId,
            step: event.step,
            verdict: event.verdict,
          })
          break
        case "legendary_event_plan_created":
          client.capture(event.type, {
            event_id: event.eventId,
            goals: event.goals,
            existing_goals: event.existingGoals,
            teams: event.teams,
            ok: event.ok,
            goal_placement: event.goalPlacement,
            failed_parts: event.failedParts,
            failure_reasons: event.failureReasons,
          })
          break
        case "legendary_event_annotation_set":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            battle_index: event.battleIndex,
            cell_count: event.cellCount,
            status: event.status,
            scope: event.scope,
          })
          break
        case "legendary_event_goals_preview_toggled":
          client.capture(event.type, {
            event_id: event.eventId,
            enabled: event.enabled,
            surface: event.surface,
          })
          break
        case "legendary_event_create_goal_opened":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            source: event.source,
            goal_type: event.goalType,
          })
          break
        case "collection_bulk_goals_created":
        case "team_bulk_goals_created":
          client.capture(event.type, {
            unit_count: event.unitCount,
            goal_count: event.goalCount,
            failed_unit_count: event.failedUnitCount,
          })
          break
        case "library_unit_create_goal_opened":
          client.capture(event.type, {
            entity_type: event.entityType,
            goal_type: event.goalType,
          })
          break
        case "library_offer_details_opened":
          client.capture(event.type, {
            prices: event.prices,
            event_kind: event.eventKind,
            verdict: event.verdict,
          })
          break
        case "library_offers_filter_set":
          client.capture(event.type, { filter: event.filter })
          break
        case "library_offers_prices_changed":
          client.capture(event.type, { prices: event.prices })
          break
        case "legendary_event_upgrade_impact_expanded":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            row_count: event.rowCount,
          })
          break
        case "legendary_event_team_suggestions_opened":
          client.capture(event.type, {
            event_id: event.eventId,
            lane_id: event.laneId,
            suggestion_count: event.suggestionCount,
          })
          break
        case "legendary_event_next_token_shown":
          client.capture(event.type, {
            event_id: event.eventId,
            state: event.state,
            plan_length: event.planLength,
            tokens_left_over: event.tokensLeftOver,
          })
          break
        case "legendary_event_token_plan_expanded":
          client.capture(event.type, {
            event_id: event.eventId,
            plan_length: event.planLength,
          })
          break
        case "legendary_event_run_forecast_expanded":
          client.capture(event.type, { event_id: event.eventId })
          break
        case "legendary_event_master_table_viewed":
          client.capture(event.type, {
            event_count: event.eventCount,
            unit_set: event.unitSet,
            points_mode: event.pointsMode,
          })
          break
        case "legendary_event_master_table_changed":
          client.capture(event.type, {
            control: event.control,
            value: event.value,
            event_count: event.eventCount,
          })
          break
        case "legendary_event_last_run_viewed":
          client.capture(event.type, {
            event_id: event.eventId,
            run: event.run,
            team_count: event.teamCount,
            delta_count: event.deltaCount,
          })
          break
        case "legendary_event_run_completed":
          client.capture(event.type, {
            event_id: event.eventId,
            run: event.run,
            points: event.points,
            target_points: event.targetPoints,
            forecast_points: event.forecastPoints,
            tokens_left: event.tokensLeft,
            hours_left_at_sync: event.hoursLeftAtSync,
            team_count: event.teamCount,
          })
          break
        case "legendary_event_earlier_runs_expanded":
          client.capture(event.type, {
            event_id: event.eventId,
            record_count: event.recordCount,
          })
          break
        case "legendary_event_tier_list_viewed":
          client.capture(event.type, {})
          break
        case "legendary_event_tier_list_unit_opened":
          client.capture(event.type, {
            unit_id: event.unitId,
            tier: event.tier,
          })
          break
        case "quest_battle_opened":
          client.capture(event.type, {
            hero_id: event.heroId,
            battle: event.battle,
            source: event.source,
          })
          break
        case "quest_score_entered":
          client.capture(event.type, {
            hero_id: event.heroId,
            battle: event.battle,
            field: event.field,
          })
          break
        case "quest_tokens_set":
          client.capture(event.type, {
            hero_id: event.heroId,
            cleared: event.cleared,
          })
          break
        case "quest_hero_browsed":
          client.capture(event.type, {
            hero_id: event.heroId,
            status: event.status,
          })
          break
        case "quest_team_options_opened":
          client.capture(event.type, {
            hero_id: event.heroId,
            battle: event.battle,
          })
          break
        case "quest_goal_opened":
          client.capture(event.type, {
            hero_id: event.heroId,
            action: event.action,
            source: event.source,
            unit_id: event.unitId,
          })
          break
        case "quest_bundle_toggled":
          client.capture(event.type, {
            hero_id: event.heroId,
            bundle: event.bundle,
          })
          break
        case "hre_tab_viewed":
          client.capture(event.type, {
            event_state: event.eventState,
            mission: event.mission,
            layout: event.layout,
          })
          break
        case "survival_tab_viewed":
          client.capture(event.type, {
            tab: event.tab,
            event_state: event.eventState,
          })
          break
        case "hre_event_switched":
          client.capture(event.type, { event_state: event.eventState })
          break
        case "hre_objective_progress_changed":
          client.capture(event.type, {
            mission: event.mission,
            objective_kind: event.objectiveKind,
            method: event.method,
          })
          break
        case "hre_fold_opened":
          client.capture(event.type, {
            mission: event.mission,
            objective_kind: event.objectiveKind,
            suggestion: event.suggestion,
            spare: event.spare,
          })
          break
        case "hre_objective_info_opened":
          client.capture(event.type, { objective_kind: event.objectiveKind })
          break
        case "hre_location_opened":
          client.capture(event.type, {})
          break
        case "hre_mission_completed":
          client.capture(event.type, { mission: event.mission })
          break
        case "hre_payoff_preset_chosen":
          client.capture(event.type, { preset: event.preset })
          break
        case "hre_payoff_rank_chosen":
          client.capture(event.type, { rank: event.rank })
          break
        case "hre_chain_progress_changed":
          client.capture(event.type, {
            chain: event.chain,
            premium: event.premium,
            source: event.source,
          })
          break
        case "hre_crate_opened":
          client.capture(event.type, {})
          break
        case "hre_payoff_target_chosen":
          client.capture(event.type, { tier: event.tier })
          break
        case "hre_payoff_points_set":
          client.capture(event.type, { points: event.points })
          break
        case "hre_offers_opened":
          client.capture(event.type, {})
          break
        case "hre_goal_opened":
          client.capture(event.type, { goal_type: event.goalType })
          break
        case "app_install_guide_opened":
          client.capture(event.type, {
            source: event.source,
            platform: event.platform,
            can_prompt: event.canPrompt,
          })
          break
        case "app_install_prompt_answered":
          client.capture(event.type, {
            source: event.source,
            outcome: event.outcome,
          })
          break
        case "app_install_card_dismissed":
          client.capture(event.type, { platform: event.platform })
          break
        case "data_exported":
          client.capture(event.type, {
            sections: event.sections,
            format: event.format,
            source: event.source,
          })
          break
        case "roster_snapshot_taken":
          client.capture(event.type, {
            from_last_sync: event.fromLastSync,
            count: event.count,
          })
          break
        case "roster_share_link_created":
          client.capture(event.type, { replaced: event.replaced })
          break
        case "roster_share_link_copied":
          client.capture(event.type, { method: event.method })
          break
        case "roster_share_link_turned_off":
          client.capture(event.type)
          break
        case "roster_compare_opened":
          client.capture(event.type, {
            from_kind: event.fromKind,
            to_kind: event.toKind,
          })
          break
        case "roster_compare_metric_selected":
          client.capture(event.type, { metric: event.metric })
          break
        case "daily_raids_grouping_changed":
          client.capture(event.type, { grouping: event.grouping })
          break
        case "daily_raids_sort_changed":
          client.capture(event.type, { sort: event.sort })
          break
        case "daily_raids_plan_option_toggled":
          client.capture(event.type, {
            option: event.option,
            is_on: event.isOn,
          })
          break
        case "planning_setting_changed":
          client.capture(event.type, {
            setting: event.setting,
            value: event.value,
          })
          break
        case "navigation_search_opened":
          client.capture(event.type, {
            source: event.source,
            view_mode: event.viewMode,
          })
          break
        case "mobile_nav_tapped":
          client.capture(event.type, {
            target: event.target,
            nav_version: event.navVersion,
          })
          break
        case "home_item_tapped":
          client.capture(event.type, {
            section: event.section,
            target: event.target,
            position: event.position,
          })
          break
        case "home_carousel_scrolled":
          client.capture(event.type, { carousel: event.carousel })
          break
        case "navigation_search_item_selected":
          client.capture(event.type, {
            item_kind: event.itemKind,
            target: event.target,
            group: event.group,
            position: event.position,
            query_length: event.queryLength,
            method: event.method,
            view_mode: event.viewMode,
          })
          break
        case "navigation_search_dismissed":
          client.capture(event.type, {
            query_length: event.queryLength,
            result_count: event.resultCount,
            view_mode: event.viewMode,
          })
          break
        case "roster_snapshot_renamed":
        case "roster_snapshot_deleted":
        case "roster_snapshot_kept":
          client.capture(event.type)
          break
        case "link_dialog_opened":
          client.capture(event.type, { platform: event.platform })
          break
        case "link_status_checked":
          client.capture(event.type, {
            status: event.status,
            link_version: event.linkVersion,
          })
          break
        case "link_sync_finished":
          client.capture(event.type, {
            source: event.source,
            result: event.result,
            link_version: event.linkVersion,
            updated_sections: event.updatedSections,
          })
          break
        case "auth_step":
          client.capture(
            event.type,
            {
              step: event.step,
              page_load: event.pageLoad,
              outcome: event.outcome,
              error_code: event.errorCode,
              from: event.from,
              reason: event.reason,
              trigger: event.trigger,
              method: event.method,
              fresh_login: event.freshLogin,
              navigation_type: event.navigationType,
              recorded_app_version: event.recordedAppVersion,
            },
            { timestamp: new Date(event.occurredAt) }
          )
          break
        case "local_read_failed":
          client.capture(event.type, {
            reads: event.reads,
            error_names: event.errorNames,
            // The first failure's name, for a simple breakdown; `error_names` has them all.
            error_name: event.errorNames[0] ?? null,
            read_count: event.reads.length,
            route_group: event.routeGroup,
          })
          break
        case "local_data_reset":
          // Sent at once: the page reloads right after a reset, before a batch would leave.
          client.capture(
            event.type,
            {
              outcome: event.outcome,
              failing_read_count: event.failingReadCount,
              route_group: event.routeGroup,
            },
            { send_instantly: true }
          )
          break
        case "rage_tap":
          client.capture(event.type, {
            control: event.control,
            control_kind: event.controlKind,
            is_disabled: event.isDisabled,
            x_band: event.xBand,
            y_band: event.yBand,
            route_pattern: event.routePattern,
            route_group: event.routeGroup,
          })
          break
        case "api_error_shown":
          client.capture(event.type, {
            api_route: event.apiRoute,
            status: event.status,
            issue_code: event.issueCode,
            invalid_fields: event.invalidFields,
            network_cause: event.networkCause,
            kind: event.kind,
            route_pattern: event.routePattern,
            route_group: event.routeGroup,
          })
          break
        case "client_error": {
          // Rebuilt from the already-sanitised text, so Error Tracking parses the stack into frames
          // (resolved through the uploaded source maps) without seeing the original query strings.
          const error = new Error(event.message)
          error.name = event.name
          error.stack = event.stack ?? undefined
          client.captureException(error, {
            context: event.context,
            route_group: event.routeGroup,
          })
          break
        }
      }
    },
    [client]
  )

  return {
    isReady: client !== null,
    identifyUser,
    clearIdentity,
    captureEvent,
  }
}
