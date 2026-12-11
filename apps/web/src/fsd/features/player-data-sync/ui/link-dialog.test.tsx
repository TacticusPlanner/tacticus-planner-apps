import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      [key, ...Object.values(options ?? {})].join(" "),
    i18n: { language: "en" },
  }),
}))

const readGameFileFromLink = vi.fn()
const checkLink = vi.fn()
vi.mock("../model/link-client", () => ({
  LINK_DOWNLOAD_URL: "https://example.test/link",
  TACTICUS_PC_DOWNLOAD_URL: "https://example.test/tacticus",
  GAME_FOLDER_PATHS: { windows: "C:\\Game", mac: "~/Game" },
  checkLink: () => checkLink(),
  readGameFileFromLink: () => readGameFileFromLink(),
}))

const latestRelease = vi.hoisted(() => ({ version: null as string | null }))
vi.mock("../model/use-latest-link-version", () => ({
  useLatestLinkVersion: (enabled: boolean) => ({
    data: enabled ? latestRelease.version : undefined,
  }),
}))

const ready = (fileWrittenAt: string | null = new Date().toISOString()) => ({
  status: "ready",
  linkVersion: "0.1.0",
  fileWrittenAt,
})

const postLinkSync = vi.fn()
vi.mock("@/entities/player-data-override", () => ({
  playerDataOverrideKey: ["player-data-overrides"],
  postLinkSync: (...args: unknown[]) => postLinkSync(...args),
  linkSyncQueries: {
    current: () => ({
      queryKey: ["player-data-overrides", "link-sync", "current"],
      queryFn: () => null,
    }),
  },
}))

const syncedName = vi.hoisted(() => ({ value: "Fixture Player" }))
vi.mock("@/shared/local-data", () => ({
  usePlayerChunk: (
    _key: string,
    select: (chunk: { name: string } | null) => unknown
  ) => ({
    status: "ready",
    data: select({ name: syncedName.value }),
  }),
}))

const captureEvent = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", () => ({
  useAnalyticsActions: () => ({ captureEvent }),
}))

import { LinkDialog } from "./link-dialog"

const gameFile = JSON.stringify({
  player: { name: "Fixture Player" },
  onslaught: {
    data: { Imperial: { battlesWonProgress: { "1": { unlocked: true } } } },
  },
})

const response = {
  syncedAt: "2026-12-10T12:00:00Z",
  revision: 3,
  sections: {
    incursion: null,
    campaigns: null,
    onslaught: { status: "updated", written: 1, skipped: 0 },
  },
}

const button = (name: string) => screen.getByRole("button", { name })

function renderDialog(
  onOpenChange: (open: boolean) => void = () => {},
  platform: "windows" | "mac" = "windows"
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return render(
    <LinkDialog onOpenChange={onOpenChange} open platform={platform} />,
    {
      wrapper,
    }
  )
}

/** Sync waits for the open-time check, like a player would. */
async function clickSync() {
  await screen.findByTestId("link-connected")
  fireEvent.click(button("link.sync"))
}

describe("LinkDialog", () => {
  beforeEach(() => {
    readGameFileFromLink.mockReset()
    checkLink.mockReset()
    checkLink.mockResolvedValue(ready())
    postLinkSync.mockReset()
    syncedName.value = "Fixture Player"
    latestRelease.version = null
    captureEvent.mockReset()
  })

  it("checks Link's status on open but reads the file only on Sync", async () => {
    renderDialog()

    expect(await screen.findByTestId("link-connected")).toHaveTextContent(
      "link.connected 0.1.0"
    )
    expect(checkLink).toHaveBeenCalledTimes(1)
    expect(readGameFileFromLink).not.toHaveBeenCalled()
    expect(screen.getByTestId("link-get-game")).toHaveAttribute(
      "href",
      "https://example.test/tacticus"
    )
  })

  it("asks to start the game when its file is over a day old", async () => {
    checkLink.mockResolvedValue(ready("2020-01-01T00:00:00Z"))
    renderDialog()

    expect(await screen.findByTestId("link-stale")).toBeInTheDocument()
  })

  it("points to a newer Link release", async () => {
    latestRelease.version = "0.2.0"
    renderDialog()

    const update = await screen.findByTestId("link-update")
    expect(update).toHaveTextContent("link.update.available 0.2.0")
    expect(
      screen.getByRole("link", { name: "link.update.download" })
    ).toHaveAttribute("href", "https://example.test/link")
  })

  it("says nothing about updates when Link is current", async () => {
    latestRelease.version = "0.1.0"
    renderDialog()

    await screen.findByTestId("link-connected")
    expect(screen.queryByTestId("link-update")).not.toBeInTheDocument()
  })

  it("shows the not-running help on open and checks again on request", async () => {
    checkLink.mockResolvedValue({ status: "notRunning" })
    renderDialog()

    expect(await screen.findByTestId("link-not-running")).toHaveTextContent(
      "link.notRunning.download"
    )
    expect(
      screen.queryByRole("button", { name: "link.sync" })
    ).not.toBeInTheDocument()

    checkLink.mockResolvedValue(ready())
    fireEvent.click(button("link.checkAgain"))

    expect(
      await screen.findByRole("button", { name: "link.sync" })
    ).toBeEnabled()
    expect(checkLink).toHaveBeenCalledTimes(2)
    expect(captureEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: "link_status_checked", status: "notRunning", linkVersion: null },
      { type: "link_status_checked", status: "ready", linkVersion: "0.1.0" },
    ])
  })

  it("says when Link runs but finds no game file", async () => {
    checkLink.mockResolvedValue({ status: "noGameFile", linkVersion: "0.1.0" })
    renderDialog()

    expect(await screen.findByTestId("link-no-game-file")).toBeInTheDocument()
    expect(button("link.checkAgain")).toBeEnabled()
  })

  it("shows the not-running help when Link stops before Sync", async () => {
    readGameFileFromLink.mockResolvedValue({ status: "notRunning" })
    renderDialog()

    await clickSync()

    expect(await screen.findByTestId("link-not-running")).toBeInTheDocument()
    expect(button("link.upload")).toBeEnabled()
    expect(postLinkSync).not.toHaveBeenCalled()
  })

  it("sends the file right away and shows what changed", async () => {
    readGameFileFromLink.mockResolvedValue({
      status: "ok",
      text: gameFile,
      fileWrittenAt: "2026-12-10T11:00:00Z",
      linkVersion: "0.1.0",
    })
    postLinkSync.mockResolvedValue(response)
    renderDialog()

    await clickSync()

    expect(
      await screen.findByTestId("link-summary-onslaught")
    ).toHaveTextContent("link.outcome.updated 1")
    expect(postLinkSync).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "link",
        linkVersion: "0.1.0",
        fileWrittenAt: "2026-12-10T11:00:00Z",
      })
    )
    expect(screen.getByTestId("link-summary-incursion")).toHaveTextContent(
      "link.outcome.absent"
    )
    expect(captureEvent).toHaveBeenCalledWith({
      type: "link_sync_finished",
      source: "link",
      result: "done",
      linkVersion: "0.1.0",
      updatedSections: 1,
    })
  })

  it("asks before sending another account's file", async () => {
    syncedName.value = "Someone Else"
    readGameFileFromLink.mockResolvedValue({
      status: "ok",
      text: gameFile,
      fileWrittenAt: "2026-12-10T11:00:00Z",
      linkVersion: "0.1.0",
    })
    postLinkSync.mockResolvedValue(response)
    renderDialog()

    await clickSync()

    expect(await screen.findByTestId("link-other-account")).toHaveTextContent(
      "Fixture Player"
    )
    expect(postLinkSync).not.toHaveBeenCalled()

    fireEvent.click(button("link.syncAnyway"))

    await screen.findByTestId("link-summary")
    expect(postLinkSync).toHaveBeenCalledTimes(1)
  })

  it("explains where the file is before the file picker", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    })
    renderDialog()

    fireEvent.click(button("link.upload"))

    expect(screen.getByTestId("link-upload-help")).toHaveTextContent(
      "link.uploadHelp.intro"
    )
    expect(screen.getByTestId("link-path-windows")).toHaveTextContent(
      "C:\\Game"
    )
    expect(screen.getByTestId("link-path-mac")).toHaveTextContent("~/Game")
    fireEvent.click(button("link.uploadHelp.copyFor Windows"))
    expect(writeText).toHaveBeenCalledWith("C:\\Game")
    fireEvent.click(button("link.uploadHelp.copyFor Mac"))
    expect(writeText).toHaveBeenLastCalledWith("~/Game")

    fireEvent.click(button("link.back"))
    expect(screen.queryByTestId("link-upload-help")).not.toBeInTheDocument()
  })

  it("offers only the upload on a Mac and never calls Link", async () => {
    postLinkSync.mockResolvedValue(response)
    renderDialog(() => {}, "mac")

    const help = screen.getByTestId("link-upload-help")
    expect(help).toHaveTextContent("link.uploadHelp.macIntro")
    // The Mac path comes first.
    const text = help.textContent
    expect(text.indexOf("~/Game")).toBeLessThan(text.indexOf("C:\\Game"))
    expect(
      screen.queryByRole("button", { name: "link.sync" })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "link.back" })
    ).not.toBeInTheDocument()
    expect(button("link.uploadHelp.choose")).toBeEnabled()

    fireEvent.change(screen.getByTestId("link-upload-input"), {
      target: { files: [new File([gameFile], "user_progression.json")] },
    })

    await screen.findByTestId("link-summary")
    expect(postLinkSync).toHaveBeenCalledWith(
      expect.objectContaining({ source: "upload" })
    )
    expect(checkLink).not.toHaveBeenCalled()
    expect(readGameFileFromLink).not.toHaveBeenCalled()
  })

  it("sends an uploaded file through the same parser", async () => {
    postLinkSync.mockResolvedValue(response)
    renderDialog()

    fireEvent.change(screen.getByTestId("link-upload-input"), {
      target: {
        files: [
          new File([gameFile], "user_progression.json", {
            lastModified: Date.parse("2026-12-10T09:00:00Z"),
          }),
        ],
      },
    })

    await screen.findByTestId("link-summary")
    expect(readGameFileFromLink).not.toHaveBeenCalled()
    expect(postLinkSync).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "upload",
        linkVersion: null,
        fileWrittenAt: "2026-12-10T09:00:00.000Z",
      })
    )
  })

  it("reports a failure when the picked file can't be read", async () => {
    renderDialog()
    const unreadable = new File([gameFile], "user_progression.json")
    unreadable.text = () =>
      Promise.reject(new DOMException("Busy", "NotReadableError"))

    fireEvent.change(screen.getByTestId("link-upload-input"), {
      target: { files: [unreadable] },
    })

    expect(await screen.findByTestId("link-failed")).toBeInTheDocument()
    expect(postLinkSync).not.toHaveBeenCalled()
  })

  it("closes while a sync is still running", async () => {
    readGameFileFromLink.mockReturnValue(new Promise(() => {}))
    const onOpenChange = vi.fn()
    renderDialog(onOpenChange)

    await clickSync()
    expect(button("link.upload")).toBeDisabled()
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("refuses a file that is not a game file", async () => {
    renderDialog()

    fireEvent.change(screen.getByTestId("link-upload-input"), {
      target: { files: [new File(["not json"], "notes.txt")] },
    })

    expect(await screen.findByTestId("link-bad-file")).toBeInTheDocument()
    expect(postLinkSync).not.toHaveBeenCalled()
    expect(captureEvent).toHaveBeenCalledWith({
      type: "link_sync_finished",
      source: "upload",
      result: "badFile",
      linkVersion: null,
      updatedSections: 0,
    })
  })

  it("shows a failure when the upload to the planner fails", async () => {
    readGameFileFromLink.mockResolvedValue({
      status: "ok",
      text: gameFile,
      fileWrittenAt: "2026-12-10T11:00:00Z",
      linkVersion: "0.1.0",
    })
    postLinkSync.mockRejectedValue(new Error("offline"))
    renderDialog()

    await clickSync()

    expect(await screen.findByTestId("link-failed")).toBeInTheDocument()
  })
})
