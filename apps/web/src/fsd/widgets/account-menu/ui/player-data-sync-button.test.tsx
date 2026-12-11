import { fireEvent, render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"
import { MemoryRouter } from "react-router"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

import type { PlayerDataStatus } from "@/shared/player-data-status"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    i18n: { language: "en" },
    t: (key: string) => key,
  }),
}))

const { usePlayerDataStatusMock } = vi.hoisted(() => ({
  usePlayerDataStatusMock: vi.fn(),
}))

vi.mock("@/shared/player-data-status", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/player-data-status")>()),
  usePlayerDataStatus: () => usePlayerDataStatusMock(),
  usePlayerDataProgress: () => usePlayerDataStatusMock().progress,
}))

vi.mock("@/entities/goal", () => ({
  goalQueries: { all: () => ["goals"] },
}))
vi.mock("@/features/player-data-sync/model/refresh-after-sync", () => ({
  refreshServerReadsAfterSync: vi.fn(),
}))

import { PlayerDataSyncButton } from "./player-data-sync-button"

function mockStatus(
  status: PlayerDataStatus,
  overrides: Partial<{
    error: string | null
    lastSyncedAt: string | null
    progress: { downloaded: number; total: number } | null
    syncNow: () => void
  }> = {}
) {
  usePlayerDataStatusMock.mockReturnValue({
    status,
    progress: overrides.progress ?? null,
    lastSyncedAt: overrides.lastSyncedAt ?? null,
    error: overrides.error ?? null,
    syncBlockedUntil: null,
    syncNow: overrides.syncNow ?? vi.fn(),
  })
}

function renderButton() {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <PlayerDataSyncButton />
      </TooltipProvider>
    </MemoryRouter>
  )
}

describe("PlayerDataSyncButton", () => {
  it("triggers a sync on click and is enabled while idle", async () => {
    const syncNow = vi.fn()
    mockStatus("idle", { syncNow })
    renderButton()

    const button = screen.getByTestId("player-data-sync-button")
    expect(button).not.toBeDisabled()

    fireEvent.click(button)

    expect(syncNow).toHaveBeenCalledTimes(1)
  })

  it("shows a spinner and disables the button while a sync is in progress", () => {
    mockStatus("syncing", { progress: { downloaded: 2, total: 5 } })
    renderButton()

    const button = screen.getByTestId("player-data-sync-button")
    expect(button).toBeDisabled()
    expect(button.querySelector('[data-slot="spinner"]')).toBeInTheDocument()
  })

  it("shows no spinner and enables the button once a sync has completed", () => {
    mockStatus("ready")
    renderButton()

    const button = screen.getByTestId("player-data-sync-button")
    expect(button).not.toBeDisabled()
    expect(
      button.querySelector('[data-slot="spinner"]')
    ).not.toBeInTheDocument()
  })

  it("fills its icon badge with the elapsed share of the auto-sync interval", () => {
    mockStatus("ready", {
      lastSyncedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    })
    renderButton()

    expect(screen.getByTestId("auto-sync-fill")).toHaveAttribute(
      "data-progress",
      "25"
    )
  })

  it("shows no auto-sync fill when it has never synced", () => {
    mockStatus("idle")
    renderButton()

    expect(screen.queryByTestId("auto-sync-fill")).not.toBeInTheDocument()
  })

  it("shows its short label under the icon and announces the shortcut", () => {
    mockStatus("idle")
    renderButton()

    const button = screen.getByTestId("player-data-sync-button")
    expect(button).toHaveTextContent("nav.sync")
    expect(button).toHaveAttribute("aria-keyshortcuts", "Control+Shift+S")
    expect(button).toHaveAttribute("data-shape", "circle")
  })

  it("starts a sync on Ctrl/Cmd+Shift+S when not already syncing", () => {
    const syncNow = vi.fn()
    mockStatus("idle", { syncNow })
    renderButton()

    fireEvent.keyDown(window, { key: "S", ctrlKey: true, shiftKey: true })

    expect(syncNow).toHaveBeenCalledTimes(1)
  })

  it("is a no-op while a sync is already in progress", () => {
    const syncNow = vi.fn()
    mockStatus("syncing", { syncNow })
    renderButton()

    fireEvent.keyDown(window, { key: "S", ctrlKey: true, shiftKey: true })

    expect(syncNow).not.toHaveBeenCalled()
  })
})
