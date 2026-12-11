import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  PlayerDataKeyRejectedError,
  PlayerDataRateLimitError,
} from "@workspace/player-data"
import { replacePlayerDataChunk } from "@workspace/player-data/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  usePlayerDataProgress,
  usePlayerDataStatus,
} from "@/shared/player-data-status"
import { setTestAuth, testAccount } from "@/test/auth"
import { act, render, renderHook, screen, waitFor } from "@/test/render"

const sync = vi.hoisted(() => ({
  run: vi.fn(),
  refresh: vi.fn(async () => {}),
}))

// Kept (targeted): these tests are about what the provider does around `syncPlayerData`, so the
// sync itself (a network round-trip) is the one export replaced; the metadata reads stay real.
vi.mock("@workspace/player-data/sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/player-data/sync")>()),
  syncPlayerData: sync.run,
}))
vi.mock("@/features/player-data-sync", () => ({
  refreshServerReadsAfterSync: sync.refresh,
}))

import { PlayerDataProvider } from "./player-data-provider"

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <PlayerDataProvider baseUrl="https://api.test">
        {children}
      </PlayerDataProvider>
    </QueryClientProvider>
  )
}

async function markSyncedAgo(ms: number) {
  await replacePlayerDataChunk(
    "player-details",
    { name: "Tester" },
    {
      key: "__manifest",
      hash: `manifest-${ms}`,
      schemaVersion: 1,
      updatedAt: new Date(Date.now() - ms).toISOString(),
    }
  )
}

beforeEach(async () => {
  setTestAuth({ authenticated: true })
  // This device already saw the account finish setup, so syncing is allowed without GET /account.
  localStorage.setItem("tp.account.setupComplete", testAccount.homeAccountId)
  // Synced a minute ago: no background sync on mount.
  await replacePlayerDataChunk(
    "player-details",
    { name: "Tester" },
    {
      key: "__manifest",
      hash: "manifest-test",
      schemaVersion: 1,
      updatedAt: new Date(Date.now() - 60_000).toISOString(),
    }
  )
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("PlayerDataProvider", () => {
  it("does not sync an account that has not finished setup", async () => {
    localStorage.removeItem("tp.account.setupComplete")
    sync.run.mockClear()
    // Never synced: an account that had finished setup would sync straight away.
    await replacePlayerDataChunk("player-details", null, {
      key: "__manifest",
      hash: "manifest-none",
      schemaVersion: 1,
      updatedAt: "not a date",
    })
    const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })

    await waitFor(() => expect(result.current.status).toBe("idle"))
    act(() => result.current.syncNow())
    expect(sync.run).not.toHaveBeenCalled()
  })

  it("refreshes the server reads (run records, plans, goals) once a sync completes, not before", async () => {
    let finish!: (value: unknown) => void
    sync.run.mockReturnValueOnce(new Promise((done) => (finish = done)))
    const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("ready"))

    act(() => result.current.syncNow())
    await waitFor(() => expect(result.current.status).toBe("syncing"))
    expect(sync.refresh).not.toHaveBeenCalled()

    await act(async () =>
      finish({ status: "ready", syncedAt: new Date().toISOString() })
    )
    await waitFor(() => expect(sync.refresh).toHaveBeenCalledOnce())
  })

  it("treats a 429 as a cooldown, not a failure, and starts no sync until it lifts", async () => {
    sync.run.mockClear()
    sync.run.mockRejectedValueOnce(new PlayerDataRateLimitError(0.2))
    const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("ready"))

    act(() => result.current.syncNow())
    await waitFor(() => expect(result.current.syncBlockedUntil).not.toBeNull())
    expect(result.current.status).toBe("ready")
    expect(result.current.error).toBeNull()

    act(() => result.current.syncNow())
    expect(sync.run).toHaveBeenCalledOnce()

    await waitFor(() => expect(result.current.syncBlockedUntil).toBeNull())
    sync.run.mockResolvedValueOnce({
      status: "ready",
      syncedAt: new Date().toISOString(),
    })
    act(() => result.current.syncNow())
    await waitFor(() => expect(sync.run).toHaveBeenCalledTimes(2))
  })

  it("flags a sync that failed because Tacticus refused the saved key", async () => {
    sync.run.mockRejectedValueOnce(new PlayerDataKeyRejectedError())
    const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("ready"))

    act(() => result.current.syncNow())

    await waitFor(() => expect(result.current.status).toBe("error"))
    expect(result.current.keyRejected).toBe(true)
    expect(result.current.requiresReauth).toBe(false)
  })

  it("falls back to a default cooldown when the 429 has no readable Retry-After", async () => {
    sync.run.mockRejectedValueOnce(new PlayerDataRateLimitError())
    const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("ready"))

    act(() => result.current.syncNow())

    await waitFor(() =>
      expect(result.current.syncBlockedUntil).toBeGreaterThan(Date.now())
    )
  })

  it("shares one in-flight sync between mounted providers and repeated clicks", async () => {
    sync.run.mockClear()
    let finish!: (value: unknown) => void
    sync.run.mockReturnValueOnce(new Promise((done) => (finish = done)))
    const queryClient = new QueryClient()
    function sharedWrapper({ children }: { children: ReactNode }) {
      return (
        <QueryClientProvider client={queryClient}>
          <PlayerDataProvider baseUrl="https://api.test">
            <PlayerDataProvider baseUrl="https://api.test">
              {children}
            </PlayerDataProvider>
          </PlayerDataProvider>
        </QueryClientProvider>
      )
    }
    const inner = renderHook(() => usePlayerDataStatus(), {
      wrapper: sharedWrapper,
    })
    await waitFor(() => expect(inner.result.current.status).toBe("ready"))

    act(() => inner.result.current.syncNow())
    act(() => inner.result.current.syncNow())
    await waitFor(() => expect(inner.result.current.status).toBe("syncing"))

    expect(sync.run).toHaveBeenCalledOnce()
    await act(async () =>
      finish({ status: "ready", syncedAt: new Date().toISOString() })
    )
  })

  it("re-renders a status-only reader on status changes, not on progress ticks", async () => {
    let finish!: (value: unknown) => void
    let report!: (progress: { downloaded: number; total: number }) => void
    sync.run.mockImplementationOnce(
      (_client: unknown, options: { onProgress: typeof report }) => {
        report = options.onProgress
        return new Promise((done) => (finish = done))
      }
    )
    let statusRenders = 0
    let status!: ReturnType<typeof usePlayerDataStatus>
    function StatusReader() {
      statusRenders++
      status = usePlayerDataStatus()
      return null
    }
    function ProgressReader() {
      const progress = usePlayerDataProgress()
      return <span data-testid="progress">{progress?.downloaded ?? "-"}</span>
    }
    render(
      <>
        <StatusReader />
        <ProgressReader />
      </>,
      { wrapper }
    )
    await waitFor(() => expect(status.status).toBe("ready"))
    act(() => status.syncNow())
    await waitFor(() => expect(status.status).toBe("syncing"))
    // The value is memoised, so this re-render count is stable once a status settles.
    const before = statusRenders
    const valueBefore = status

    act(() => report({ downloaded: 1, total: 3 }))
    act(() => report({ downloaded: 2, total: 3 }))

    expect(screen.getByTestId("progress")).toHaveTextContent("2")
    expect(statusRenders).toBe(before)
    expect(status).toBe(valueBefore)

    await act(async () =>
      finish({ status: "ready", syncedAt: new Date().toISOString() })
    )
    await waitFor(() => expect(status.status).toBe("ready"))
    expect(status).not.toBe(valueBefore)
  })

  it("does not refresh after a failed sync", async () => {
    sync.refresh.mockClear()
    vi.spyOn(console, "error").mockImplementation(() => {})
    sync.run.mockRejectedValueOnce(new Error("boom"))
    const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("ready"))

    act(() => result.current.syncNow())
    await waitFor(() => expect(result.current.status).toBe("error"))
    expect(sync.refresh).not.toHaveBeenCalled()
  })

  describe("while the tab is hidden", () => {
    let hidden: boolean

    function setHidden(next: boolean) {
      hidden = next
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"))
      })
    }

    beforeEach(() => {
      hidden = true
      vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
        hidden ? "hidden" : "visible"
      )
      sync.run.mockClear()
      sync.run.mockResolvedValue({
        status: "ready",
        syncedAt: new Date().toISOString(),
      })
    })

    afterEach(() => {
      sync.run.mockReset()
      vi.useRealTimers()
    })

    it("does not sync a stale account in a tab opened in the background, and syncs once it is shown", async () => {
      await markSyncedAgo(2 * 60 * 60 * 1000)
      const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })

      // The local read still runs, so the controls show the last sync time.
      await waitFor(() => expect(result.current.status).toBe("ready"))
      expect(sync.run).not.toHaveBeenCalled()

      setHidden(false)

      await waitFor(() => expect(sync.run).toHaveBeenCalledOnce())
    })

    it("stops the periodic check while hidden and catches up when shown", async () => {
      // Only the check interval is faked: the IndexedDB fake runs on the real timer queue, and
      // vi.waitFor polls on real timers where Testing Library's waitFor would use the faked one.
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
      hidden = false
      const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
      await vi.waitFor(() => expect(result.current.status).toBe("ready"))

      setHidden(true)
      // The last sync goes stale while the tab is away; several check intervals pass.
      await markSyncedAgo(2 * 60 * 60 * 1000)
      await act(() => vi.advanceTimersByTimeAsync(20 * 60 * 1000))
      expect(sync.run).not.toHaveBeenCalled()

      setHidden(false)

      await vi.waitFor(() => expect(sync.run).toHaveBeenCalledOnce())
    })

    it("does not sync on showing the tab when the last sync is still fresh", async () => {
      const { result } = renderHook(() => usePlayerDataStatus(), { wrapper })
      await waitFor(() => expect(result.current.status).toBe("ready"))

      setHidden(false)
      await act(async () => {})

      expect(sync.run).not.toHaveBeenCalled()
    })
  })

  describe("when a background check fails outside the sync", () => {
    afterEach(() => vi.useRealTimers())

    it("reports it and keeps checking on the interval", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      const log = vi.spyOn(console, "error").mockImplementation(() => {})
      // The first metadata read fails (as if IndexedDB closed); later ones read the real store.
      const getAll = IDBObjectStore.prototype.getAll
      let metadataReads = 0
      vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementation(function (
        this: IDBObjectStore,
        ...args
      ) {
        if (this.name === "metadata" && metadataReads++ === 0) {
          throw new Error("indexeddb closed")
        }
        return getAll.apply(this, args)
      })
      renderHook(() => usePlayerDataStatus(), { wrapper })

      await waitFor(() =>
        expect(log).toHaveBeenCalledWith(
          "Unhandled error (player-data sync)",
          expect.objectContaining({ message: "indexeddb closed" })
        )
      )
      await act(() => vi.advanceTimersByTimeAsync(10 * 60 * 1000))

      await waitFor(() => expect(metadataReads).toBeGreaterThan(1))
    })
  })
})
