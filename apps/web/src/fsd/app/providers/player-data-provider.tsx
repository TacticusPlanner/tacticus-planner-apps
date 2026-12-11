import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import type { ReactNode } from "react"

import { useIsAuthenticated } from "@azure/msal-react"
import { useQueryClient } from "@tanstack/react-query"
import type { QueryClient } from "@tanstack/react-query"

import {
  getManifestMetadata,
  getPlayerDataMetadata,
  PlayerDataKeyRejectedError,
  PlayerDataRateLimitError,
} from "@workspace/player-data"
import type {
  PlayerDataSyncProgress,
  PlayerDataSyncResult,
} from "@workspace/player-data"

import {
  isAccountSetupComplete,
  readSetupCompleteHint,
  useCurrentUser,
} from "@/entities/account"
import { refreshServerReadsAfterSync } from "@/features/player-data-sync"
import { reportError } from "@/shared/lib"
import {
  createProgressStore,
  refreshLocalDataAfterSync,
  writtenKeys,
} from "@/shared/local-data"
import {
  acquireAccessToken,
  isInteractionRequired,
  requestInteraction,
  useActiveAccountId,
} from "@/shared/auth"
import {
  autoSyncCheckIntervalMs,
  autoSyncIntervalMs,
  PlayerDataContext,
  PlayerDataProgressContext,
} from "@/shared/player-data-status"
import type {
  PlayerDataContextValue,
  PlayerDataStatus,
} from "@/shared/player-data-status"

const progressStore = createProgressStore<PlayerDataSyncProgress>()

/** Used when a 429 carries no readable Retry-After, as with an API build that doesn't expose it yet. */
const defaultRateLimitCooldownSeconds = 60

type SyncBlock = { accountId: string; until: number }

const isPageHidden = () => document.visibilityState === "hidden"

async function runPlayerDataSync(
  baseUrl: string,
  queryClient: QueryClient
): Promise<PlayerDataSyncResult> {
  // Loaded on demand so the HTTP client and the zod schemas stay out of the entry bundle.
  const { PlayerDataHttpClient, syncPlayerData } =
    await import("@workspace/player-data/sync")
  progressStore.set(null)
  try {
    const result = await syncPlayerData(
      new PlayerDataHttpClient(baseUrl, acquireAccessToken),
      { onProgress: progressStore.set }
    )
    refreshLocalDataAfterSync(queryClient, "player", writtenKeys(result))
    return result
  } catch (error) {
    // A partly failed sync still stored some chunks; refresh those.
    refreshLocalDataAfterSync(queryClient, "player", writtenKeys(error))
    throw error
  }
}

/**
 * Runs a player-data sync for the account through the query client, which dedupes an in-flight run:
 * StrictMode double-mounts and the periodic staleness check firing close to a manual "sync now"
 * share one request. Every call past an in-flight one starts a fresh run (the staleness gate in the
 * provider decides when one is due).
 */
function fetchPlayerDataSync(
  queryClient: QueryClient,
  baseUrl: string,
  accountId: string
): Promise<PlayerDataSyncResult> {
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- one sync per account; the client is the cache and baseUrl is fixed per app
  return queryClient.query({
    queryKey: ["sync", "player", accountId],
    queryFn: () => runPlayerDataSync(baseUrl, queryClient),
    staleTime: 0,
    retry: false,
  })
}

export type PlayerDataProviderProps = {
  baseUrl: string
  children: ReactNode
}

/**
 * Non-blocking counterpart to GameCatalogProvider: player data is per-account and not required to
 * render the app shell, so this provider never gates children behind an init screen. It exposes sync
 * status via context for an optional small indicator/"Sync now" control instead.
 */
export function PlayerDataProvider({
  baseUrl,
  children,
}: PlayerDataProviderProps) {
  const isAuthenticated = useIsAuthenticated()
  const accountId = useActiveAccountId()

  const [status, setStatus] = useState<PlayerDataStatus>("idle")
  const progress = useSyncExternalStore(
    progressStore.subscribe,
    progressStore.get
  )
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [requiresReauth, setRequiresReauth] = useState(false)
  const [keyRejected, setKeyRejected] = useState(false)
  const hasRequestedApiAccess = useRef(false)
  const queryClient = useQueryClient()
  // The ref is what `runSync` checks, so it stays stable; the state is what the controls render from.
  const syncBlockRef = useRef<SyncBlock | null>(null)
  const [syncBlock, setSyncBlock] = useState<SyncBlock | null>(null)

  // An account that has not finished setup has no Tacticus key yet, so a sync could only fail (400,
  // or 404 before GET /account provisions it) and leave a "sync failed" badge where setup belongs.
  // It waits until the account is known to be set up: the device's hint, or GET /account's answer.
  const { state: userState } = useCurrentUser()
  const setupComplete =
    readSetupCompleteHint(accountId) ||
    (userState.status === "success" && isAccountSetupComplete(userState.user))

  // The account to sync for, or null while signed out or not set up yet.
  const syncAccountId = isAuthenticated && setupComplete ? accountId : null
  // The limit is per profile, so another account signing in on this tab isn't blocked by it.
  const syncBlockedUntil =
    syncBlock?.accountId === syncAccountId ? (syncBlock?.until ?? null) : null

  useEffect(() => {
    if (syncBlockedUntil === null) {
      return
    }

    const timeout = setTimeout(
      () => setSyncBlock(null),
      syncBlockedUntil - Date.now()
    )
    return () => clearTimeout(timeout)
  }, [syncBlockedUntil])

  const runSync = useCallback(
    async (activeAccountId: string) => {
      // Every trigger lands here (auto-sync, each Sync control, the keyboard shortcut, quick actions).
      const block = syncBlockRef.current
      if (block?.accountId === activeAccountId && Date.now() < block.until) {
        return
      }

      setStatus("syncing")
      setError(null)
      setRequiresReauth(false)
      setKeyRejected(false)

      try {
        const result = await fetchPlayerDataSync(
          queryClient,
          baseUrl,
          activeAccountId
        )
        hasRequestedApiAccess.current = false
        setLastSyncedAt(result.syncedAt)
        setStatus(result.status)
        // Manual and background syncs alike: refetch the server reads the sync can change (goals,
        // Legendary Event run records and plans) now that it has finished.
        void refreshServerReadsAfterSync(queryClient)
      } catch (caught) {
        if (caught instanceof PlayerDataRateLimitError) {
          const nextBlock = {
            accountId: activeAccountId,
            until:
              Date.now() +
              (caught.retryAfterSeconds ?? defaultRateLimitCooldownSeconds) *
                1000,
          }
          syncBlockRef.current = nextBlock
          setSyncBlock(nextBlock)
          // The stored data is untouched, so this is not a failed state; `syncBlockedUntil` says the rest.
          // A failed read must not leave the status stuck on "syncing".
          const metadata = await getPlayerDataMetadata().catch(() => null)
          setStatus(
            metadata && getManifestMetadata(metadata) ? "ready" : "idle"
          )
          return
        }

        const syncError =
          caught instanceof Error ? caught : new Error(String(caught))

        console.error("Player-data sync failed.", syncError)
        setError(syncError.message)
        setKeyRejected(caught instanceof PlayerDataKeyRejectedError)
        // Unlike the catalog, there is no "last known good, still usable" distinction to fall back to
        // here from the provider's point of view — cached chunks (if any) remain in IndexedDB regardless
        // and are read directly by feature hooks, independent of this status.
        setStatus("error")

        const requiresReauthNow = isInteractionRequired(caught)
        setRequiresReauth(requiresReauthNow)

        if (!requiresReauthNow) {
          hasRequestedApiAccess.current = false
          return
        }

        // Guarded to fire once per detected error — the periodic staleness check re-runs this
        // sync every few minutes while the account stays unauthorized, and each retry hits this
        // same catch block again without a redirect having resolved anything in between.
        if (!hasRequestedApiAccess.current) {
          hasRequestedApiAccess.current = true
          void requestInteraction().catch((redirectError: unknown) => {
            console.error(
              "[MSAL] player-data auto-reauth failed",
              redirectError
            )
          })
        }
      }
    },
    [queryClient, baseUrl]
  )

  // Auto-sync: only fires when the last successful sync is more than an hour old (or there has never
  // been one). Re-checked periodically so a long-lived tab still syncs without a reload. This effect
  // never runs a sync just because it re-ran — staleness is re-evaluated from stored metadata each time.
  // A hidden tab (another tab in front, the window minimized) never auto-syncs: the periodic check
  // stops while it is hidden, and showing it again re-checks at once, so a sync that came due while
  // it was away runs then. A sync another tab ran meanwhile is in the shared metadata, so none runs.
  useEffect(() => {
    let active = true

    async function checkAndSyncIfDue() {
      if (!syncAccountId) {
        if (active) {
          setStatus("idle")
        }
        return
      }

      const metadata = await getPlayerDataMetadata()
      const manifestMetadata = getManifestMetadata(metadata)
      const lastSynced = manifestMetadata
        ? Date.parse(manifestMetadata.updatedAt)
        : NaN
      const due =
        Number.isNaN(lastSynced) || Date.now() - lastSynced > autoSyncIntervalMs

      if (!active) {
        return
      }

      if (manifestMetadata) {
        setLastSyncedAt(manifestMetadata.updatedAt)
        setStatus("ready")
      }

      // Checked after the metadata read, so a tab hidden while it ran doesn't start a sync either.
      if (due && !isPageHidden()) {
        await runSync(syncAccountId)
      }
    }

    // Expected sync failures are handled in runSync; this only catches what escapes (e.g. a failing
    // metadata read), so one bad check never stops the interval.
    const check = () =>
      checkAndSyncIfDue().catch((error: unknown) =>
        reportError(error, "player-data sync")
      )

    let interval: ReturnType<typeof setInterval> | undefined
    const stopChecking = () => {
      clearInterval(interval)
      interval = undefined
    }
    // Not `??=`: React Compiler can't lower it, and would skip this whole component.
    const startChecking = () => {
      if (interval !== undefined) return
      interval = setInterval(() => {
        void check()
      }, autoSyncCheckIntervalMs)
    }
    const onVisibilityChange = () => {
      if (isPageHidden()) {
        stopChecking()
        return
      }
      void check()
      startChecking()
    }

    // Still runs in a tab opened in the background: it reads the last sync time for the controls,
    // and only the sync itself waits until the tab is shown.
    void check()
    if (!isPageHidden()) {
      startChecking()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      active = false
      stopChecking()
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [syncAccountId, runSync])

  // Manual trigger: always syncs immediately, bypassing the one-hour staleness gate above.
  const syncNow = useCallback(() => {
    if (!syncAccountId) {
      return
    }

    runSync(syncAccountId).catch((error: unknown) =>
      reportError(error, "player-data sync")
    )
  }, [syncAccountId, runSync])

  const value = useMemo<PlayerDataContextValue>(
    () => ({
      status,
      lastSyncedAt,
      error,
      requiresReauth,
      keyRejected,
      syncBlockedUntil,
      syncNow,
    }),
    [
      status,
      lastSyncedAt,
      error,
      requiresReauth,
      keyRejected,
      syncBlockedUntil,
      syncNow,
    ]
  )

  return (
    <PlayerDataContext.Provider value={value}>
      <PlayerDataProgressContext.Provider value={progress}>
        {children}
      </PlayerDataProgressContext.Provider>
    </PlayerDataContext.Provider>
  )
}
