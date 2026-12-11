// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}))

const status = vi.hoisted(() => ({
  current: {
    status: "error",
    lastSyncedAt: null as string | null,
    error: "PlayerData sync request failed with status 422." as string | null,
    requiresReauth: false,
    keyRejected: false,
    syncBlockedUntil: null as number | null,
    syncNow: () => {},
  },
}))
vi.mock("@/shared/player-data-status", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/player-data-status")>()),
  usePlayerDataStatus: () => status.current,
  usePlayerDataProgress: () => null,
}))

import { usePlayerDataSyncStatus } from "./use-player-data-sync-status"

describe("usePlayerDataSyncStatus", () => {
  beforeEach(() => {
    status.current = { ...status.current, keyRejected: false }
  })

  it("names a refused Tacticus key instead of the raw sync error", () => {
    status.current = { ...status.current, keyRejected: true }

    const { result } = renderHook(() => usePlayerDataSyncStatus())

    expect(result.current.errorText).toBe(
      "manageAccount.playerData.keyRejected"
    )
    expect(result.current.statusText).toBe(
      "manageAccount.playerData.keyRejected"
    )
  })

  it("keeps any other sync error as it is", () => {
    const { result } = renderHook(() => usePlayerDataSyncStatus())

    expect(result.current.errorText).toBe(
      "PlayerData sync request failed with status 422."
    )
  })
})
