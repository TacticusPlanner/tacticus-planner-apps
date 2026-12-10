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
vi.mock("../model/link-client", () => ({
  LINK_DOWNLOAD_URL: "https://example.test/link",
  readGameFileFromLink: () => readGameFileFromLink(),
}))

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

function renderDialog() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return render(<LinkDialog onOpenChange={() => {}} open />, { wrapper })
}

describe("LinkDialog", () => {
  beforeEach(() => {
    readGameFileFromLink.mockReset()
    postLinkSync.mockReset()
    syncedName.value = "Fixture Player"
  })

  it("calls nothing on localhost until Sync is clicked", () => {
    renderDialog()

    expect(screen.getByTestId("link-dialog")).toBeInTheDocument()
    expect(readGameFileFromLink).not.toHaveBeenCalled()
  })

  it("shows the not-running help when Link does not answer", async () => {
    readGameFileFromLink.mockResolvedValue({ status: "notRunning" })
    renderDialog()

    fireEvent.click(screen.getByTestId("link-sync"))

    expect(await screen.findByTestId("link-not-running")).toHaveTextContent(
      "link.notRunning.download"
    )
    expect(screen.getByTestId("link-upload")).toBeEnabled()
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

    fireEvent.click(screen.getByTestId("link-sync"))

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

    fireEvent.click(screen.getByTestId("link-sync"))

    expect(await screen.findByTestId("link-other-account")).toHaveTextContent(
      "Fixture Player"
    )
    expect(postLinkSync).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId("link-confirm-account"))

    await screen.findByTestId("link-summary")
    expect(postLinkSync).toHaveBeenCalledTimes(1)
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

  it("refuses a file that is not a game file", async () => {
    renderDialog()

    fireEvent.change(screen.getByTestId("link-upload-input"), {
      target: { files: [new File(["not json"], "notes.txt")] },
    })

    expect(await screen.findByTestId("link-bad-file")).toBeInTheDocument()
    expect(postLinkSync).not.toHaveBeenCalled()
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

    fireEvent.click(screen.getByTestId("link-sync"))

    expect(await screen.findByTestId("link-failed")).toBeInTheDocument()
  })
})
