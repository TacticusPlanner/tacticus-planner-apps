import { useContext, useMemo } from "react"
import { useIsAuthenticated } from "@azure/msal-react"
import type {
  CampaignDefinitionStorageModel,
  CampaignBattleStorageModel,
} from "@workspace/game-catalog"
import { MINUTE_MS, useNow } from "@/shared/lib"
import { usePlayerChunk } from "@/shared/local-data"
import { PlayerDataContext } from "@/shared/player-data-status"
import {
  availableCampaignBattles,
  buildCampaignProgressByKey,
  progressReachedCampaignBattles,
  manualBattleIds,
  planFarmableBattles,
} from "./campaign-event-eligibility"
import { useQuery } from "@tanstack/react-query"
import { useStoredPlanRaidSettings } from "@/entities/planning-setting/@x/player-data-override"
import { battleProgressQueries } from "../api/battle-progress.queries"
import { campaignEventProgressQueries } from "../api/campaign-event-progress.queries"
import { buildEffectiveCampaignEventProgress } from "./campaign-event-progress"
import {
  lastDailyResetAt,
  todaysBattleAttempts,
} from "./todays-battle-attempts"

/**
 * The single place that reads the live-progress, campaign-events-progress (with the player's
 * manual overrides merged over it) and campaign-progress chunks and applies
 * `availableCampaignBattles`, so Today, Raids Plan and the Goals catalog choose farm nodes from the
 * same set. `manualBattleIds` are the eligible battles that must be played, not raided (the standing
 * and event frontiers plus the player's battle progress overrides below 3 medals); a failed override load
 * leaves only the frontiers manual rather than blocking planning. Until a chunk loads it counts as empty: event nodes are ineligible and only the first
 * standing node of each track is reachable (no false date before hydration). Planners farm
 * `farmableBattles`, which applies the account's "Raidable only". `liveProgress`
 * (undefined until read, null before its first sync), `ready` and `isError` (a failed chunk read or
 * override load) let callers tell whether hydration finished. `todaysBattleAttempts` are the synced
 * battle attempts that count for today: none while they are a previous day's (see
 * `todaysBattleAttempts`), so energy spent and attempts left start fresh after the daily reset.
 */
export function useEligibleCampaignBattles(
  battles: CampaignBattleStorageModel[] | undefined,
  campaignDefinitions: CampaignDefinitionStorageModel[] | undefined,
  options?: {
    /** Replaces the account's "Raidable only" (Raids' chip for this visit). */
    raidableOnly?: boolean
  }
) {
  const isAuthenticated = useIsAuthenticated()
  const liveProgressRead = usePlayerChunk("live-progress")
  const campaignEventProgress =
    useEffectiveCampaignEventProgress(isAuthenticated)
  const campaignProgressRead = usePlayerChunk("campaign-progress")
  const battleOverridesQuery = useQuery({
    ...battleProgressQueries.current(),
    enabled: isAuthenticated,
  })
  const liveProgress =
    liveProgressRead.status === "ready" ? liveProgressRead.data : undefined
  // Read without usePlayerDataStatus, which throws outside PlayerDataProvider: with no provider there
  // is no known sync time, and only the sync's own stale flag applies.
  const lastSyncedAt = useContext(PlayerDataContext)?.lastSyncedAt ?? null
  // Re-read on the shared minute clock (which catches up as soon as a hidden tab is shown again), so a
  // page or installed app left open across the reset drops yesterday's attempts without a reload.
  const lastResetAt = useNow(MINUTE_MS, lastDailyResetAt)
  const todaysAttempts = useMemo(
    () => todaysBattleAttempts(liveProgress, lastSyncedAt, lastResetAt),
    [liveProgress, lastSyncedAt, lastResetAt]
  )
  const campaignProgress =
    campaignProgressRead.status === "ready"
      ? campaignProgressRead.data
      : undefined
  const eventCampaignIds = useMemo(
    () =>
      new Set(
        (campaignDefinitions ?? [])
          .filter((definition) => definition.releaseType === "event")
          .map((definition) => definition.groupId)
      ),
    [campaignDefinitions]
  )
  const campaignEventProgressByKey = campaignEventProgress.byKey
  const campaignProgressByKey = useMemo(
    () => buildCampaignProgressByKey(campaignProgress ?? []),
    [campaignProgress]
  )
  const reachedBattles = useMemo(
    () =>
      availableCampaignBattles(
        battles ?? [],
        eventCampaignIds,
        liveProgress?.activeCampaignEventId,
        campaignEventProgressByKey,
        campaignProgressByKey
      ),
    [
      battles,
      eventCampaignIds,
      liveProgress,
      campaignEventProgressByKey,
      campaignProgressByKey,
    ]
  )
  // Reached by progress, events included while they are not running (Plan > Insights only).
  const progressReachedBattles = useMemo(
    () =>
      progressReachedCampaignBattles(
        battles ?? [],
        eventCampaignIds,
        campaignEventProgressByKey,
        campaignProgressByKey
      ),
    [
      battles,
      eventCampaignIds,
      campaignEventProgressByKey,
      campaignProgressByKey,
    ]
  )
  const { raid, ready: raidSettingsReady } = useStoredPlanRaidSettings()
  const raidableOnly = options?.raidableOnly ?? raid.raidableOnly
  const battleOverrides = battleOverridesQuery.data?.battles
  const manualIds = useMemo(
    () =>
      manualBattleIds(
        reachedBattles,
        eventCampaignIds,
        campaignProgressByKey,
        campaignEventProgressByKey,
        battleOverrides ?? []
      ),
    [
      reachedBattles,
      eventCampaignIds,
      campaignProgressByKey,
      campaignEventProgressByKey,
      battleOverrides,
    ]
  )
  const farmableBattles = useMemo(
    () => planFarmableBattles(reachedBattles, manualIds, raidableOnly),
    [reachedBattles, manualIds, raidableOnly]
  )
  return {
    /** What every plan and estimate farms: the reached battles, without the manual ones while the
     *  plan's "Raidable only" is on, else with each marked `manual` so it loses ties. */
    farmableBattles,
    /** Every reached battle, manual ones included: for lists of places, never for planning. */
    availableBattles: reachedBattles,
    progressReachedBattles,
    manualBattleIds: manualIds,
    campaignProgressByKey,
    liveProgress,
    todaysBattleAttempts: todaysAttempts,
    ready:
      liveProgressRead.status === "ready" &&
      campaignProgressRead.status === "ready" &&
      campaignEventProgress.ready &&
      raidSettingsReady &&
      (!isAuthenticated ||
        battleOverridesQuery.isSuccess ||
        battleOverridesQuery.isError),
    isError:
      liveProgressRead.status === "error" ||
      campaignProgressRead.status === "error" ||
      campaignEventProgress.isError,
    /** Re-reads whatever failed, so a caller's error state can offer a retry. */
    retry: () => {
      if (liveProgressRead.status === "error") liveProgressRead.retry()
      if (campaignProgressRead.status === "error") campaignProgressRead.retry()
      campaignEventProgress.retry()
    },
  }
}

/**
 * Event-campaign progress for raid eligibility: the player's manual overrides from the Progress
 * page merged over synced `campaign-events-progress` (daily-raids-today, "Only the active campaign
 * event is farmable"). `ready` waits for synced progress and, when signed in, for the override load
 * to settle; a failed load falls back to synced-only and is reported through `isError`, as is a
 * failed local read of the synced chunk (which never becomes `ready`).
 * `useDailyRaids` treats it as an error, so Today, Raids Plan and the Home raids widget and
 * event-farm section show their error state; only the Home event tab
 * (`useHomeScreenEventLocations`), which has no error state, keeps the synced-only view.
 */
export function useEffectiveCampaignEventProgress(isAuthenticated: boolean) {
  const synced = usePlayerChunk("campaign-events-progress")
  const syncedProgress = synced.status === "ready" ? synced.data : undefined
  const overridesQuery = useQuery({
    ...campaignEventProgressQueries.current(),
    enabled: isAuthenticated,
  })
  const byKey = useMemo(
    () =>
      buildEffectiveCampaignEventProgress(
        syncedProgress ?? [],
        overridesQuery.data?.progress ?? []
      ),
    [syncedProgress, overridesQuery.data]
  )
  return {
    byKey,
    ready:
      synced.status === "ready" &&
      (!isAuthenticated || overridesQuery.isSuccess || overridesQuery.isError),
    isError: overridesQuery.isError || synced.status === "error",
    /** Re-reads whatever failed: the synced chunk and the override load. */
    retry: () => {
      if (synced.status === "error") synced.retry()
      if (overridesQuery.isError) void overridesQuery.refetch()
    },
  }
}
