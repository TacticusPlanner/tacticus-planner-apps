import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import type { LinkExtraction } from "@workspace/link-extractor"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { LinkSectionOutcome } from "./link-sync"

const readGameFileFromLink = vi.fn()
vi.mock("./link-client", () => ({
  readGameFileFromLink: () => readGameFileFromLink(),
}))

const parseGameFile = vi.fn()
const sendGameFile = vi.fn()
const afterGameFileSent = vi.fn()
vi.mock("./link-sync-run", () => ({
  parseGameFile: (...args: unknown[]) => parseGameFile(...args),
  sendGameFile: (...args: unknown[]) => sendGameFile(...args),
  afterGameFileSent: (...args: unknown[]) => afterGameFileSent(...args),
}))

// The synced in-game name: loading until a test settles it.
const name = vi.hoisted(() => ({
  state: { status: "ready", data: "Fixture Player" } as {
    status: "loading" | "ready"
    data?: string | null
  },
}))
vi.mock("@/shared/local-data", () => ({
  usePlayerChunk: () => ({ ...name.state, retry: () => {} }),
}))

const captureEvent = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent }),
}))

import { useLinkAutoSync } from "./use-link-auto-sync"

const guildWar = {
  hash: "g".repeat(64),
  gameWarId: "guild_war_20261211_0140",
  startsOn: "2026-12-10T21:30:00.000Z",
  endsOn: "2026-12-12T09:00:00.000Z",
  battlefieldLevel: 5,
  tokensLeft: 5,
  usedUnitIds: [],
  attacks: [],
}

const extraction = (
  playerName: string | null,
  war: "found" | "absent" | "formatChanged" = "found"
): LinkExtraction => ({
  playerName,
  sections: {
    incursion: null,
    campaigns: null,
    onslaught: {
      hash: "o".repeat(64),
      alliances: [{ alliance: "Imperial", highestUnlockedTier: 18 }],
    },
    guildWar: war === "found" ? guildWar : null,
  },
  guildWarMap: null,
  status: {
    incursion: "absent",
    campaigns: "absent",
    onslaught: "found",
    guildWar: war,
  },
})

const outcome = (kind: LinkSectionOutcome["kind"]): LinkSectionOutcome[] => [
  { section: "guildWar", kind, written: 0, skipped: 0 },
]

const okRead = {
  status: "ok",
  text: "{}",
  fileWrittenAt: "2026-12-11T10:00:00Z",
  linkVersion: "0.1.2",
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  name.state = { status: "ready", data: "Fixture Player" }
  readGameFileFromLink.mockResolvedValue(okRead)
  parseGameFile.mockResolvedValue(extraction("Fixture Player"))
  sendGameFile.mockResolvedValue(outcome("updated"))
  afterGameFileSent.mockResolvedValue(undefined)
})

describe("useLinkAutoSync", () => {
  it("syncs on open and sends only the Guild War section", async () => {
    const { result } = renderHook(() => useLinkAutoSync(true), { wrapper })

    await waitFor(() => expect(result.current.status).toBe("synced"))
    const sent = sendGameFile.mock.calls[0]?.[0] as {
      extraction: LinkExtraction
    }
    expect(sent.extraction.sections).toEqual({
      incursion: null,
      campaigns: null,
      onslaught: null,
      guildWar,
    })
    expect(result.current.checkedAt).not.toBeNull()
    expect(result.current.syncing).toBe(false)
  })

  it("waits for the synced name before the first sync, so another account's file is never sent", async () => {
    name.state = { status: "loading" }
    parseGameFile.mockResolvedValue(extraction("Someone else"))
    const { result, rerender } = renderHook(() => useLinkAutoSync(true), {
      wrapper,
    })

    expect(readGameFileFromLink).not.toHaveBeenCalled()
    name.state = { status: "ready", data: "Fixture Player" }
    rerender()

    await waitFor(() => expect(result.current.status).toBe("otherAccount"))
    expect(sendGameFile).not.toHaveBeenCalled()
    expect(captureEvent).not.toHaveBeenCalled()
  })

  it("does nothing while disabled", () => {
    renderHook(() => useLinkAutoSync(false), { wrapper })

    expect(readGameFileFromLink).not.toHaveBeenCalled()
  })

  it.each([
    ["notRunning", { status: "notRunning" }],
    ["noGameFile", { status: "noGameFile" }],
    ["failed", { status: "failed" }],
  ] as const)(
    "reports %s when Link can't give the file",
    async (status, read) => {
      readGameFileFromLink.mockResolvedValue(read)
      const { result } = renderHook(() => useLinkAutoSync(true), { wrapper })

      await waitFor(() => expect(result.current.status).toBe(status))
      expect(sendGameFile).not.toHaveBeenCalled()
    }
  )

  it("reports a file that isn't a game file, and a failed upload", async () => {
    parseGameFile.mockResolvedValueOnce(null)
    const { result } = renderHook(() => useLinkAutoSync(true), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("badFile"))

    sendGameFile.mockResolvedValueOnce(null)
    await act(() => result.current.syncNow())
    expect(result.current.status).toBe("failed")
    expect(afterGameFileSent).not.toHaveBeenCalled()
  })

  it("takes the status from the war: no live war, or a war it couldn't write", async () => {
    parseGameFile.mockResolvedValueOnce(extraction("Fixture Player", "absent"))
    sendGameFile.mockResolvedValueOnce(outcome("absent"))
    const { result } = renderHook(() => useLinkAutoSync(true), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("noLiveWar"))

    parseGameFile.mockResolvedValueOnce(
      extraction("Fixture Player", "formatChanged")
    )
    sendGameFile.mockResolvedValueOnce(outcome("formatChanged"))
    await act(() => result.current.syncNow())
    expect(result.current.status).toBe("warUnreadable")

    // Found, but no season: the section was left out and the API wrote nothing.
    sendGameFile.mockResolvedValueOnce(outcome("absent"))
    await act(() => result.current.syncNow())
    expect(result.current.status).toBe("warUnreadable")
    expect(result.current.checkedAt).toBeNull()

    sendGameFile.mockResolvedValueOnce(outcome("unchanged"))
    await act(() => result.current.syncNow())
    expect(result.current.status).toBe("synced")
    expect(result.current.checkedAt).not.toBeNull()
  })

  it("keeps the last result while a sync runs", async () => {
    readGameFileFromLink.mockResolvedValueOnce({ status: "notRunning" })
    const { result } = renderHook(() => useLinkAutoSync(true), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("notRunning"))

    let finish: ((value: unknown) => void) | undefined
    readGameFileFromLink.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      })
    )
    let running: Promise<void> = Promise.resolve()
    act(() => {
      running = result.current.syncNow()
    })
    expect(result.current.syncing).toBe(true)
    expect(result.current.status).toBe("notRunning")

    await act(async () => {
      finish?.(okRead)
      await running
    })
    expect(result.current.syncing).toBe(false)
    expect(result.current.status).toBe("synced")
  })

  it("syncs again when the tab comes back after a minute, not sooner", async () => {
    const now = vi.spyOn(Date, "now")
    now.mockReturnValue(1_000_000)
    const { result } = renderHook(() => useLinkAutoSync(true), { wrapper })
    await waitFor(() => expect(result.current.status).toBe("synced"))
    expect(readGameFileFromLink).toHaveBeenCalledTimes(1)

    now.mockReturnValue(1_030_000)
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    expect(readGameFileFromLink).toHaveBeenCalledTimes(1)

    now.mockReturnValue(1_061_000)
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    await waitFor(() => expect(readGameFileFromLink).toHaveBeenCalledTimes(2))
    now.mockRestore()
  })
})
