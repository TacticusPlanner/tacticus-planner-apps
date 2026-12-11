import { useTranslation } from "react-i18next"
import { formatRelativeTime, useNow } from "@/shared/lib"
import {
  getAutoSyncProgress,
  usePlayerDataProgress,
  usePlayerDataStatus,
} from "@/shared/player-data-status"
import type { PlayerDataStatus } from "@/shared/player-data-status"

// Reuses the existing manageAccount.playerData.* labels (idle/syncing/ready/stale/error) instead of
// introducing a duplicate i18n group — those keys already read fine standalone ("Up to date", "Sync
// failed", etc.), the same wording the old standalone status badge showed.
const statusLabelKeys = {
  idle: "manageAccount.playerData.statusIdle",
  syncing: "manageAccount.playerData.statusSyncing",
  ready: "manageAccount.playerData.statusReady",
  stale: "manageAccount.playerData.statusStale",
  error: "manageAccount.playerData.statusError",
} as const satisfies Record<PlayerDataStatus, string>

const relativeTimeRefreshMs = 30 * 1000

/** The sync error to show: a refused key is the one failure the player must fix in the game, so it
 *  gets its own text instead of the raw message. */
function syncErrorText(
  error: string | null,
  keyRejected: boolean,
  keyRejectedText: string
): string | null {
  return error !== null && keyRejected ? keyRejectedText : error
}

/**
 * The status text/disabled-state logic shared by every "Sync with Tacticus" control (the desktop
 * sidebar button and mobile bottom-nav action in `app`, the quick action, and a page's own "sync to
 * see this" prompt such as My Game Collection's) — one source of truth for "what does the current
 * status say, and should the control be disabled right now" so the presentations can't drift apart.
 */
export function usePlayerDataSyncStatus() {
  const { i18n, t } = useTranslation()
  const {
    error: rawError,
    keyRejected,
    lastSyncedAt,
    requiresReauth,
    status,
    syncBlockedUntil,
    syncNow,
  } = usePlayerDataStatus()
  // Subscribes to every progress tick: call this only from a control that shows the status text.
  const progress = usePlayerDataProgress()
  const error = syncErrorText(
    rawError,
    keyRejected,
    t("manageAccount.playerData.keyRejected")
  )
  // Shared clock for the relative times; pauses while the tab is hidden and catches up when shown.
  const relativeTimeTick = useNow(relativeTimeRefreshMs)
  const isSyncing = status === "syncing"
  const statusLabel = t(statusLabelKeys[status])
  const relativeLastSync = lastSyncedAt
    ? formatRelativeTime(
        Date.parse(lastSyncedAt),
        i18n.language,
        relativeTimeTick
      )
    : null
  const lastSyncText = relativeLastSync
    ? t("manageAccount.playerData.lastSynced", { time: relativeLastSync })
    : t("manageAccount.playerData.neverSynced")
  const progressText = progress
    ? t("manageAccount.playerData.syncProgress", {
        downloaded: progress.downloaded,
        total: progress.total,
      })
    : statusLabel
  // Counts towards the provider's next background sync; only meaningful once the last sync has
  // settled (a running or failed sync has no countdown to show). Re-evaluated on the relative-time tick.
  const autoSyncProgress =
    status === "ready" || status === "stale"
      ? getAutoSyncProgress(lastSyncedAt, relativeTimeTick)
      : null
  // Once overdue the sync fires on the provider's next check, so there is no future time to name.
  const relativeNextAutoSync =
    autoSyncProgress && autoSyncProgress.fraction < 1
      ? formatRelativeTime(
          autoSyncProgress.nextSyncAt,
          i18n.language,
          relativeTimeTick
        )
      : null
  const nextAutoSyncText = relativeNextAutoSync
    ? t("manageAccount.playerData.nextAutoSync", {
        time: relativeNextAutoSync,
      })
    : null
  const isCoolingDown = syncBlockedUntil !== null
  const statusText =
    status === "syncing"
      ? progressText
      : isCoolingDown
        ? t("manageAccount.playerData.rateLimited", {
            time: formatRelativeTime(
              syncBlockedUntil,
              i18n.language,
              relativeTimeTick
            ),
          })
        : status === "error"
          ? requiresReauth
            ? t("manageAccount.playerData.reauthRequired")
            : (error ?? t("manageAccount.playerData.retrySync"))
          : status === "stale"
            ? t("manageAccount.playerData.refreshRequired", {
                lastSync: lastSyncText,
              })
            : lastSyncText

  return {
    status,
    isSyncing,
    // A control that can't start a sync right now: one is running, or the rate limit is in force.
    syncDisabled: isSyncing || isCoolingDown,
    cooldownMinutes: isCoolingDown
      ? Math.max(1, Math.ceil((syncBlockedUntil - relativeTimeTick) / 60_000))
      : null,
    lastSyncedAt,
    lastSyncText,
    statusText,
    autoSyncProgress,
    nextAutoSyncText,
    errorText: error,
    requiresReauth,
    // The provider refreshes the server reads once the sync completes (refreshServerReadsAfterSync).
    syncNow,
  }
}
