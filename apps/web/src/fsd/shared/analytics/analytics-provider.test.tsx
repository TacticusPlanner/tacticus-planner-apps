import type { ReactNode } from "react"
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

function at<T>(xs: readonly T[] | undefined, index: number): T {
  const value = xs?.[index]
  if (value === undefined) throw new Error(`expected an item at index ${index}`)
  return value
}

const sdk = vi.hoisted(() => {
  const client = {
    identify: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
    reset: vi.fn(),
    capture: vi.fn(),
    captureException: vi.fn(),
    get_distinct_id: vi.fn(() => "anonymous-id"),
    has_opted_out_capturing: vi.fn(() => true),
  }
  return { client, init: vi.fn(() => client), imported: vi.fn() }
})
vi.mock("posthog-js", () => {
  sdk.imported()
  return { default: { init: sdk.init } }
})
vi.mock("posthog-js/dist/web-vitals-with-attribution", () => ({}))

import { AnalyticsProvider, useAnalyticsActions } from "./analytics-provider"

function wrapper({ children }: { children: ReactNode }) {
  return <AnalyticsProvider>{children}</AnalyticsProvider>
}

// Identifies a user and waits for the SDK to load, then clears the setup calls.
async function renderReady() {
  const hook = renderHook(() => useAnalyticsActions(), { wrapper })
  act(() => hook.result.current.identifyUser("analytics-id"))
  await waitFor(() => expect(hook.result.current.isReady).toBe(true))
  vi.clearAllMocks()
  return hook
}

beforeEach(() => {
  vi.stubEnv("VITE_ANALYTICS_ENABLED", "true")
  vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "test-token")
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("AnalyticsProvider", () => {
  it("downloads no SDK for a visitor who is never identified", async () => {
    render(
      <AnalyticsProvider>
        <span>content</span>
      </AnalyticsProvider>
    )

    expect(screen.getByText("content")).toBeInTheDocument()
    await Promise.resolve()
    expect(sdk.init).not.toHaveBeenCalled()
  })

  it("downloads no SDK when no project token is configured", async () => {
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "")
    const { result } = renderHook(() => useAnalyticsActions(), { wrapper })

    act(() => result.current.identifyUser("analytics-id"))
    await Promise.resolve()

    expect(sdk.init).not.toHaveBeenCalled()
    expect(result.current.isReady).toBe(false)
  })

  it("downloads no SDK when analytics is not enabled, even with a project token", async () => {
    vi.stubEnv("VITE_ANALYTICS_ENABLED", "false")
    const { result } = renderHook(() => useAnalyticsActions(), { wrapper })

    act(() => result.current.identifyUser("analytics-id"))
    await Promise.resolve()

    expect(sdk.init).not.toHaveBeenCalled()
    expect(result.current.isReady).toBe(false)
  })

  it("discards the SDK when the user signs out before it finished loading", async () => {
    const { result } = renderHook(() => useAnalyticsActions(), { wrapper })

    act(() => {
      result.current.identifyUser("analytics-id")
      result.current.clearIdentity()
    })
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(sdk.init).not.toHaveBeenCalled()
    expect(sdk.client.identify).not.toHaveBeenCalled()
    expect(result.current.isReady).toBe(false)
  })
})

describe("useAnalyticsActions", () => {
  it("makes no SDK call for any action before the SDK has loaded", async () => {
    const { result } = renderHook(() => useAnalyticsActions(), { wrapper })

    result.current.clearIdentity()
    result.current.captureEvent({
      type: "page_view",
      routePattern: "/library/characters/:entityId",
      routeGroup: "/library",
      viewMode: "desktop",
    })
    await Promise.resolve()

    expect(sdk.init).not.toHaveBeenCalled()
    expect(sdk.client.capture).not.toHaveBeenCalled()
    expect(sdk.client.reset).not.toHaveBeenCalled()
  })

  it("is inert without a provider", () => {
    const { result } = renderHook(() => useAnalyticsActions())

    result.current.identifyUser("analytics-id")

    expect(result.current.isReady).toBe(false)
    expect(sdk.init).not.toHaveBeenCalled()
  })

  it("re-identifies through the loaded SDK without loading it again", async () => {
    const { result } = await renderReady()

    result.current.identifyUser("analytics-id-2")

    expect(sdk.init).not.toHaveBeenCalled()
    expect(sdk.client.identify).toHaveBeenCalledWith("analytics-id-2")
    expect(sdk.client.opt_in_capturing).toHaveBeenCalledExactlyOnceWith({
      captureEventName: false,
    })
  })

  it("sends nothing when re-identifying the user already identified and opted in", async () => {
    const { result } = await renderReady()
    sdk.client.get_distinct_id.mockReturnValueOnce("analytics-id")
    sdk.client.has_opted_out_capturing.mockReturnValueOnce(false)

    result.current.identifyUser("analytics-id")

    expect(sdk.client.identify).not.toHaveBeenCalled()
    expect(sdk.client.opt_in_capturing).not.toHaveBeenCalled()
  })

  it("reports raid settings and plan option chips by name and value", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "planning_setting_changed",
      setting: "raidOrder",
      value: "combined",
    })
    result.current.captureEvent({
      type: "daily_raids_plan_option_toggled",
      option: "byPriority",
      isOn: true,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "planning_setting_changed",
      { setting: "raidOrder", value: "combined" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "daily_raids_plan_option_toggled",
      { option: "byPriority", is_on: true }
    )
  })

  it("opts out before resetting on teardown", async () => {
    const { result } = await renderReady()

    result.current.clearIdentity()

    expect(sdk.client.opt_out_capturing).toHaveBeenCalledTimes(1)
    expect(sdk.client.reset).toHaveBeenCalledTimes(1)
    const optOutOrder = at(
      sdk.client.opt_out_capturing.mock.invocationCallOrder,
      0
    )
    const resetOrder = at(sdk.client.reset.mock.invocationCallOrder, 0)
    expect(optOutOrder).toBeLessThan(resetOrder)
  })

  it("captures a page_view as $pageview with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "page_view",
      routePattern: "/library/characters/:entityId",
      routeGroup: "/library",
      viewMode: "mobile",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("$pageview", {
      route_pattern: "/library/characters/:entityId",
      route_group: "/library",
      view_mode: "mobile",
    })
  })

  it("captures the Legendary Event team events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "legendary_event_team_created",
      eventId: "astarLysander",
      laneId: "alpha",
      memberCount: 3,
      objectiveCount: 2,
      source: "suggestion",
      suggestionRank: 1,
    })
    result.current.captureEvent({
      type: "legendary_event_depth_set",
      eventId: "astarLysander",
      laneId: "beta",
      depth: 4,
      estimate: 6,
      fromEstimate: true,
      source: "card",
      sureDepth: 5,
      stretchDepth: 7,
      effectivePower: 412_000,
      teamPower: 380_000,
      memberCount: 4,
      unitIds: ["trajann", "incisus"],
      objectiveIndexes: [0, 2],
      memberPowers: [300_000, 80_000],
      topMemberShare: 0.789,
      curveVersion: "2026-11-09-e0.25",
    })
    result.current.captureEvent({
      type: "legendary_event_depth_estimate_restored",
      eventId: "astarLysander",
      laneId: "beta",
      estimate: 6,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_team_created",
      {
        event_id: "astarLysander",
        lane_id: "alpha",
        member_count: 3,
        objective_count: 2,
        source: "suggestion",
        suggestion_rank: 1,
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_depth_set",
      {
        event_id: "astarLysander",
        lane_id: "beta",
        depth: 4,
        estimate: 6,
        from_estimate: true,
        source: "card",
        sure_depth: 5,
        stretch_depth: 7,
        effective_power: 412_000,
        team_power: 380_000,
        member_count: 4,
        unit_ids: ["trajann", "incisus"],
        objective_indexes: [0, 2],
        member_powers: [300_000, 80_000],
        top_member_share: 0.789,
        curve_version: "2026-11-09-e0.25",
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_depth_estimate_restored",
      { event_id: "astarLysander", lane_id: "beta", estimate: 6 }
    )
  })

  it("captures the Legendary Event Stage 6 events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "legendary_event_goals_preview_toggled",
      eventId: "votanUthar",
      enabled: true,
      surface: "picker",
    })
    result.current.captureEvent({
      type: "legendary_event_create_goal_opened",
      eventId: "votanUthar",
      laneId: null,
      source: "leaderboard",
      goalType: "Unlock",
    })
    result.current.captureEvent({
      type: "legendary_event_upgrade_impact_expanded",
      eventId: "votanUthar",
      laneId: "alpha",
      rowCount: 4,
    })
    result.current.captureEvent({
      type: "legendary_event_team_suggestions_opened",
      eventId: "votanUthar",
      laneId: "alpha",
      suggestionCount: 5,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_goals_preview_toggled",
      { event_id: "votanUthar", enabled: true, surface: "picker" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_create_goal_opened",
      {
        event_id: "votanUthar",
        lane_id: null,
        source: "leaderboard",
        goal_type: "Unlock",
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_upgrade_impact_expanded",
      { event_id: "votanUthar", lane_id: "alpha", row_count: 4 }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_team_suggestions_opened",
      { event_id: "votanUthar", lane_id: "alpha", suggestion_count: 5 }
    )
  })

  it("captures the Quest page events with snake_case properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "quest_battle_opened",
      heroId: "tyranParasite",
      battle: 4,
      source: "stepper",
    })
    result.current.captureEvent({
      type: "quest_score_entered",
      heroId: "tyranParasite",
      battle: 4,
      field: "medals",
    })
    result.current.captureEvent({
      type: "quest_tokens_set",
      heroId: "tyranParasite",
      cleared: false,
    })
    result.current.captureEvent({
      type: "quest_hero_browsed",
      heroId: "votanChampion",
      status: "past",
    })
    result.current.captureEvent({
      type: "quest_team_options_opened",
      heroId: "tyranParasite",
      battle: 11,
    })
    result.current.captureEvent({
      type: "quest_goal_opened",
      heroId: "tyranParasite",
      action: "create",
      source: "prep",
      unitId: "ultraCalgar",
    })
    result.current.captureEvent({
      type: "quest_bundle_toggled",
      heroId: "tyranParasite",
      bundle: true,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("quest_battle_opened", {
      hero_id: "tyranParasite",
      battle: 4,
      source: "stepper",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("quest_score_entered", {
      hero_id: "tyranParasite",
      battle: 4,
      field: "medals",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("quest_tokens_set", {
      hero_id: "tyranParasite",
      cleared: false,
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("quest_hero_browsed", {
      hero_id: "votanChampion",
      status: "past",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "quest_team_options_opened",
      { hero_id: "tyranParasite", battle: 11 }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith("quest_goal_opened", {
      hero_id: "tyranParasite",
      action: "create",
      source: "prep",
      unit_id: "ultraCalgar",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("quest_bundle_toggled", {
      hero_id: "tyranParasite",
      bundle: true,
    })
  })

  it("captures the HRE tab events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "hre_tab_viewed",
      eventState: "running",
      mission: 5,
      layout: "tracker",
    })
    result.current.captureEvent({
      type: "hre_fold_opened",
      mission: 2,
      objectiveKind: "killWithAlliance",
      suggestion: "arena",
      spare: true,
    })
    result.current.captureEvent({
      type: "hre_objective_progress_changed",
      mission: 2,
      objectiveKind: "campaignRaids",
      method: "markDone",
    })
    result.current.captureEvent({ type: "hre_location_opened" })
    result.current.captureEvent({
      type: "hre_payoff_preset_chosen",
      preset: "light",
    })
    result.current.captureEvent({ type: "hre_payoff_rank_chosen", rank: null })
    result.current.captureEvent({
      type: "hre_chain_progress_changed",
      chain: "free_chain_1",
      premium: false,
      source: "today",
    })
    result.current.captureEvent({ type: "hre_crate_opened" })
    result.current.captureEvent({
      type: "hre_payoff_target_chosen",
      tier: "epic-red-3",
    })
    result.current.captureEvent({
      type: "hre_payoff_points_set",
      points: "earned",
    })
    result.current.captureEvent({ type: "hre_offers_opened" })
    result.current.captureEvent({ type: "hre_goal_opened", goalType: "Unlock" })

    expect(sdk.client.capture).toHaveBeenCalledWith("hre_tab_viewed", {
      event_state: "running",
      mission: 5,
      layout: "tracker",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "hre_payoff_preset_chosen",
      { preset: "light" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_payoff_rank_chosen", {
      rank: null,
    })
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "hre_chain_progress_changed",
      { chain: "free_chain_1", premium: false, source: "today" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_crate_opened", {})
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "hre_payoff_target_chosen",
      { tier: "epic-red-3" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_payoff_points_set", {
      points: "earned",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_offers_opened", {})
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_goal_opened", {
      goal_type: "Unlock",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_fold_opened", {
      mission: 2,
      objective_kind: "killWithAlliance",
      suggestion: "arena",
      spare: true,
    })
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "hre_objective_progress_changed",
      { mission: 2, objective_kind: "campaignRaids", method: "markDone" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_location_opened", {})
  })

  it("captures the other HRE events, a preview's null mission and a non-spare fold", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "hre_tab_viewed",
      eventState: "upcoming",
      mission: null,
      layout: "payoff",
    })
    result.current.captureEvent({
      type: "hre_event_switched",
      eventState: "past",
    })
    result.current.captureEvent({
      type: "hre_fold_opened",
      mission: 5,
      objectiveKind: "campaignWins",
      suggestion: "raids",
      spare: false,
    })
    result.current.captureEvent({
      type: "hre_objective_info_opened",
      objectiveKind: "killFaction",
    })
    result.current.captureEvent({ type: "hre_mission_completed", mission: 5 })

    expect(sdk.client.capture).toHaveBeenCalledWith("hre_tab_viewed", {
      event_state: "upcoming",
      mission: null,
      layout: "payoff",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_event_switched", {
      event_state: "past",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_fold_opened", {
      mission: 5,
      objective_kind: "campaignWins",
      suggestion: "raids",
      spare: false,
    })
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "hre_objective_info_opened",
      { objective_kind: "killFaction" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith("hre_mission_completed", {
      mission: 5,
    })
  })

  it("captures Collection's bulk goal creation with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "collection_bulk_goals_created",
      unitCount: 3,
      goalCount: 5,
      failedUnitCount: 1,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "collection_bulk_goals_created",
      { unit_count: 3, goal_count: 5, failed_unit_count: 1 }
    )
  })

  it("captures a team's bulk goal creation with the same properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "team_bulk_goals_created",
      unitCount: 5,
      goalCount: 9,
      failedUnitCount: 0,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("team_bulk_goals_created", {
      unit_count: 5,
      goal_count: 9,
      failed_unit_count: 0,
    })
  })

  it("captures the Library unit page's Create goal with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "library_unit_create_goal_opened",
      entityType: "Mow",
      goalType: "Unlock",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "library_unit_create_goal_opened",
      { entity_type: "Mow", goal_type: "Unlock" }
    )
  })

  it("captures the Library offers' events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "library_offer_details_opened",
      prices: "forYou",
      eventKind: "battlePass",
      verdict: "great",
    })
    result.current.captureEvent({
      type: "library_offers_filter_set",
      filter: "unit",
    })
    result.current.captureEvent({
      type: "library_offers_prices_changed",
      prices: "list",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "library_offer_details_opened",
      { prices: "forYou", event_kind: "battlePass", verdict: "great" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "library_offers_filter_set",
      { filter: "unit" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "library_offers_prices_changed",
      { prices: "list" }
    )
  })

  it("captures the Legendary Event run input, paid options and mark events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "legendary_event_run_inputs_saved",
      eventId: "votanUthar",
      run: 3,
      regularMissions: 10,
      premiumMissions: 0,
      bundlePurchased: true,
      closeShards: 25,
    })
    result.current.captureEvent({
      type: "legendary_event_paid_options_toggled",
      on: true,
    })
    result.current.captureEvent({
      type: "legendary_event_plan_created",
      eventId: "votanUthar",
      goals: 4,
      existingGoals: 1,
      teams: 3,
      ok: false,
      goalPlacement: "after",
      failedParts: ["goals", "teams"],
      failureReasons: ["goalLimit", "network"],
    })
    result.current.captureEvent({
      type: "legendary_event_annotation_set",
      eventId: "astarLysander",
      laneId: "alpha",
      battleIndex: 8,
      cellCount: 5,
      status: "maybeClear",
      scope: "battle",
    })
    result.current.captureEvent({
      type: "legendary_event_token_result",
      eventId: "astarLysander",
      run: 2,
      laneId: "beta",
      battleIndex: 8,
      outcome: "couldNotClear",
      estimate: 9,
      depthBefore: 9,
      depthBeforeManual: false,
      depthAfter: 8,
      otherTeamReaches: false,
      sureDepth: 7,
      stretchDepth: 10,
      effectivePower: 574_641,
      teamPower: 574_641,
      memberCount: 4,
      unitIds: ["trajann", "incisus"],
      objectiveIndexes: [0, 2],
      memberPowers: [300_000, 80_000],
      topMemberShare: 0.789,
      curveVersion: "2026-11-09-e0.25",
      battlePower: 350_333,
      powerRatio: 1.012,
    })
    result.current.captureEvent({
      type: "legendary_event_token_cleared",
      eventId: "astarLysander",
      run: 2,
      laneId: "gamma",
      battleIndex: 6,
      estimate: 8,
      depth: 8,
      depthManual: false,
      sureDepth: 6,
      stretchDepth: 9,
      effectivePower: 400_000,
      teamPower: 380_000,
      memberCount: 3,
      unitIds: ["revas", "volk", "toth"],
      objectiveIndexes: [1],
      memberPowers: [140_000, 130_000, 110_000],
      topMemberShare: 0.368,
      curveVersion: "2026-11-09-e0.25",
      battlePower: 135_741,
      powerRatio: 2.73,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_run_inputs_saved",
      {
        event_id: "votanUthar",
        run: 3,
        regular_missions: 10,
        premium_missions: 0,
        bundle_purchased: true,
        close_shards: 25,
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_paid_options_toggled",
      { on: true }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_plan_created",
      {
        event_id: "votanUthar",
        goals: 4,
        existing_goals: 1,
        teams: 3,
        ok: false,
        goal_placement: "after",
        failed_parts: ["goals", "teams"],
        failure_reasons: ["goalLimit", "network"],
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_annotation_set",
      {
        event_id: "astarLysander",
        lane_id: "alpha",
        battle_index: 8,
        cell_count: 5,
        status: "maybeClear",
        scope: "battle",
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_token_result",
      {
        event_id: "astarLysander",
        run: 2,
        lane_id: "beta",
        battle_index: 8,
        outcome: "couldNotClear",
        estimate: 9,
        depth_before: 9,
        depth_before_manual: false,
        depth_after: 8,
        other_team_reaches: false,
        sure_depth: 7,
        stretch_depth: 10,
        effective_power: 574_641,
        team_power: 574_641,
        member_count: 4,
        unit_ids: ["trajann", "incisus"],
        objective_indexes: [0, 2],
        member_powers: [300_000, 80_000],
        top_member_share: 0.789,
        curve_version: "2026-11-09-e0.25",
        battle_power: 350_333,
        power_ratio: 1.012,
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_token_cleared",
      {
        event_id: "astarLysander",
        run: 2,
        lane_id: "gamma",
        battle_index: 6,
        estimate: 8,
        depth: 8,
        depth_manual: false,
        sure_depth: 6,
        stretch_depth: 9,
        effective_power: 400_000,
        team_power: 380_000,
        member_count: 3,
        unit_ids: ["revas", "volk", "toth"],
        objective_indexes: [1],
        member_powers: [140_000, 130_000, 110_000],
        top_member_share: 0.368,
        curve_version: "2026-11-09-e0.25",
        battle_power: 135_741,
        power_ratio: 2.73,
      }
    )
  })

  it("captures the Legendary Event token plan events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "legendary_event_next_token_shown",
      eventId: "votanUthar",
      state: "token",
      planLength: 6,
      tokensLeftOver: 94,
    })
    result.current.captureEvent({
      type: "legendary_event_token_plan_expanded",
      eventId: "votanUthar",
      planLength: 6,
    })
    result.current.captureEvent({
      type: "legendary_event_run_forecast_expanded",
      eventId: "votanUthar",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_next_token_shown",
      {
        event_id: "votanUthar",
        state: "token",
        plan_length: 6,
        tokens_left_over: 94,
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_token_plan_expanded",
      { event_id: "votanUthar", plan_length: 6 }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_run_forecast_expanded",
      { event_id: "votanUthar" }
    )
  })

  it("captures the Legendary Event master table, history and tier list events", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "legendary_event_master_table_viewed",
      eventCount: 4,
      unitSet: "inTeams",
      pointsMode: "remaining",
    })
    result.current.captureEvent({
      type: "legendary_event_master_table_changed",
      control: "events",
      value: null,
      eventCount: 2,
    })
    result.current.captureEvent({
      type: "legendary_event_last_run_viewed",
      eventId: "votanUthar",
      run: 1,
      teamCount: 2,
      deltaCount: 2,
    })
    result.current.captureEvent({
      type: "legendary_event_run_completed",
      eventId: "astarLysander",
      run: 2,
      points: 21_400,
      targetPoints: 21_000,
      forecastPoints: null,
      tokensLeft: 3,
      hoursLeftAtSync: 5,
      teamCount: 4,
    })
    result.current.captureEvent({
      type: "legendary_event_earlier_runs_expanded",
      eventId: "tauFarsight",
      recordCount: 2,
    })
    result.current.captureEvent({ type: "legendary_event_tier_list_viewed" })
    result.current.captureEvent({
      type: "legendary_event_tier_list_unit_opened",
      unitId: "custoBladeChampion",
      tier: "S",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_master_table_viewed",
      {
        event_count: 4,
        unit_set: "inTeams",
        points_mode: "remaining",
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_master_table_changed",
      { control: "events", value: null, event_count: 2 }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_last_run_viewed",
      {
        event_id: "votanUthar",
        run: 1,
        team_count: 2,
        delta_count: 2,
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_run_completed",
      {
        event_id: "astarLysander",
        run: 2,
        points: 21_400,
        target_points: 21_000,
        forecast_points: null,
        tokens_left: 3,
        hours_left_at_sync: 5,
        team_count: 4,
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_earlier_runs_expanded",
      { event_id: "tauFarsight", record_count: 2 }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_tier_list_viewed",
      {}
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "legendary_event_tier_list_unit_opened",
      { unit_id: "custoBladeChampion", tier: "S" }
    )
  })

  it("sends a client_error to Error Tracking as an exception with only the declared properties", async () => {
    const hook = await renderReady()

    act(() =>
      hook.result.current.captureEvent({
        type: "client_error",
        name: "TypeError",
        message: "x is undefined",
        stack:
          "TypeError: x is undefined\n    at https://app.example.test/assets/main.js:2:3",
        context: "window.error",
        routeGroup: "/plan",
      })
    )

    expect(sdk.client.capture).not.toHaveBeenCalled()
    expect(sdk.client.captureException).toHaveBeenCalledOnce()
    const [error, properties] = at(sdk.client.captureException.mock.calls, 0)
    expect(error).toBeInstanceOf(Error)
    expect(error).toMatchObject({
      name: "TypeError",
      message: "x is undefined",
      stack:
        "TypeError: x is undefined\n    at https://app.example.test/assets/main.js:2:3",
    })
    expect(properties).toEqual({
      context: "window.error",
      route_group: "/plan",
    })
  })

  it("captures the app install events", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "app_install_guide_opened",
      source: "homeCard",
      platform: "ios",
      canPrompt: false,
    })
    result.current.captureEvent({
      type: "app_install_prompt_answered",
      source: "accountMenu",
      outcome: "accepted",
    })
    result.current.captureEvent({
      type: "app_install_card_dismissed",
      platform: "android",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "app_install_guide_opened",
      { source: "homeCard", platform: "ios", can_prompt: false }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "app_install_prompt_answered",
      { source: "accountMenu", outcome: "accepted" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "app_install_card_dismissed",
      { platform: "android" }
    )
  })

  it("captures the navigation search events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "navigation_search_opened",
      source: "shortcut",
      viewMode: "desktop",
    })
    result.current.captureEvent({
      type: "navigation_search_item_selected",
      itemKind: "characters",
      target: "ultraCalgar",
      group: "characters",
      position: 1,
      queryLength: 6,
      method: "keyboard",
      viewMode: "desktop",
    })
    result.current.captureEvent({
      type: "navigation_search_dismissed",
      queryLength: 0,
      resultCount: 12,
      viewMode: "mobile",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith(
      "navigation_search_opened",
      { source: "shortcut", view_mode: "desktop" }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "navigation_search_item_selected",
      {
        item_kind: "characters",
        target: "ultraCalgar",
        group: "characters",
        position: 1,
        query_length: 6,
        method: "keyboard",
        view_mode: "desktop",
      }
    )
    expect(sdk.client.capture).toHaveBeenCalledWith(
      "navigation_search_dismissed",
      { query_length: 0, result_count: 12, view_mode: "mobile" }
    )
  })

  it("captures a phone navigation tap with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "mobile_nav_tapped",
      target: "sync",
      navVersion: "v3",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("mobile_nav_tapped", {
      target: "sync",
      nav_version: "v3",
    })
  })

  it("captures the friction events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "rage_tap",
      control: "sync-button",
      controlKind: "button",
      isDisabled: true,
      xBand: 4,
      yBand: 9,
      routePattern: "/home",
      routeGroup: "home",
    })
    result.current.captureEvent({
      type: "api_error_shown",
      apiRoute: "/goals/{goalId}",
      status: 400,
      issueCode: "validation",
      invalidFields: ["goals[0].config.rank.start"],
      networkCause: null,
      kind: "mutation",
      routePattern: "/plan/goals",
      routeGroup: "plan",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("rage_tap", {
      control: "sync-button",
      control_kind: "button",
      is_disabled: true,
      x_band: 4,
      y_band: 9,
      route_pattern: "/home",
      route_group: "home",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("api_error_shown", {
      api_route: "/goals/{goalId}",
      status: 400,
      issue_code: "validation",
      invalid_fields: ["goals[0].config.rank.start"],
      network_cause: null,
      kind: "mutation",
      route_pattern: "/plan/goals",
      route_group: "plan",
    })
  })

  it("captures the phone Home's taps and carousel swipes with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({
      type: "home_item_tapped",
      section: "quickLink",
      target: "/my-game/collection",
      position: 0,
    })
    result.current.captureEvent({
      type: "home_carousel_scrolled",
      carousel: "events",
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("home_item_tapped", {
      section: "quickLink",
      target: "/my-game/collection",
      position: 0,
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("home_carousel_scrolled", {
      carousel: "events",
    })
  })

  it("captures the Link dialog events with only the declared properties", async () => {
    const { result } = await renderReady()

    result.current.captureEvent({ type: "link_dialog_opened", platform: "mac" })
    result.current.captureEvent({
      type: "link_status_checked",
      status: "ready",
      linkVersion: "0.1.2",
    })
    result.current.captureEvent({
      type: "link_sync_finished",
      source: "link",
      result: "done",
      linkVersion: "0.1.2",
      updatedSections: 2,
    })

    expect(sdk.client.capture).toHaveBeenCalledWith("link_dialog_opened", {
      platform: "mac",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("link_status_checked", {
      status: "ready",
      link_version: "0.1.2",
    })
    expect(sdk.client.capture).toHaveBeenCalledWith("link_sync_finished", {
      source: "link",
      result: "done",
      link_version: "0.1.2",
      updated_sections: 2,
    })
  })
})

// These re-import the provider after vi.resetModules(), which leaves the statically imported
// provider resolving a stale posthog-js mock. Keep them last so no test that relies on the shared
// mock runs after them.
describe("AnalyticsProvider SDK loading", () => {
  it("loads the SDK on identification, opted out, with no autocapture, replay, or default pageview capture, then identifies and opts in", async () => {
    // initOptions.api_host is a module-level constant baked in when analytics-provider is first
    // imported, before this stub runs - re-import fresh so this render picks up the stubbed host.
    vi.stubEnv("VITE_POSTHOG_HOST", "https://us.i.posthog.com")
    vi.resetModules()
    const fresh = await import("./analytics-provider")
    const { result } = renderHook(() => fresh.useAnalyticsActions(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <fresh.AnalyticsProvider>{children}</fresh.AnalyticsProvider>
      ),
    })

    act(() => result.current.identifyUser("analytics-id"))
    await waitFor(() => expect(result.current.isReady).toBe(true))

    expect(sdk.init).toHaveBeenCalledExactlyOnceWith(
      "test-token",
      expect.objectContaining({
        api_host: "https://us.i.posthog.com",
        opt_out_capturing_by_default: true,
        autocapture: false,
        capture_pageview: false,
        disable_session_recording: true,
        person_profiles: "identified_only",
        // opt_out_capturing_by_default alone only suppresses event capture - init() still makes
        // its own /flags and remote-config requests. These two keep the browser silent.
        advanced_disable_flags: true,
        disable_external_dependency_loading: true,
        // $pageleave only fires on tab close; $prev_pageview_duration covers time on page.
        capture_pageleave: false,
        // Web vitals are enabled client-side (remote config is off), with attribution, and their
        // extension is bundled.
        capture_performance: {
          web_vitals: true,
          web_vitals_attribution: ["CLS", "INP", "LCP"],
        },
        // Per-user sampling of high-volume streams, then URL redaction.
        before_send: [expect.any(Function), expect.any(Function)],
      })
    )
    expect(sdk.client.identify).toHaveBeenCalledWith("analytics-id")
    expect(sdk.client.opt_in_capturing).toHaveBeenCalledExactlyOnceWith({
      captureEventName: false,
    })
  })

  it("stays silent and inert when the SDK download is blocked", async () => {
    vi.resetModules()
    vi.doMock("posthog-js", () => {
      throw new Error("blocked by the client")
    })
    const fresh = await import("./analytics-provider")
    const { result } = renderHook(() => fresh.useAnalyticsActions(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <fresh.AnalyticsProvider>{children}</fresh.AnalyticsProvider>
      ),
    })

    act(() => result.current.identifyUser("analytics-id"))
    await new Promise((resolve) => setTimeout(resolve, 0))
    result.current.captureEvent({
      type: "page_view",
      routePattern: "/home",
      routeGroup: "/home",
      viewMode: "desktop",
    })

    expect(result.current.isReady).toBe(false)
    expect(sdk.init).not.toHaveBeenCalled()
    vi.doMock("posthog-js", () => ({ default: { init: sdk.init } }))
  })
})
