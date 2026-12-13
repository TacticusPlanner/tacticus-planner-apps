import type { i18n as I18n } from "i18next"
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import userEvent from "@testing-library/user-event"

import type { ShareLink } from "@/entities/account"
import { ApiError } from "@/shared/api"
import { createTestI18n, i18nWrapper } from "@/test/i18n"
import { cleanup, render, screen, waitFor, within } from "@/test/render"

import { ShareRosterDialog } from "./share-roster-dialog"

const api = vi.hoisted(() => ({
  getShareLink: vi.fn(),
  replaceShareLink: vi.fn(),
  deleteShareLink: vi.fn(),
  getSharedRoster: vi.fn(),
}))
vi.mock("@/entities/account/api/share-link.api", () => api)

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock("@workspace/ui/lib/toast", () => ({ toast }))

const captureEvent = vi.hoisted(() => vi.fn())
vi.mock("@/shared/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/analytics")>()),
  useAnalyticsActions: () => ({ captureEvent }),
}))

const link = (token: string): ShareLink => ({
  kind: "Roster",
  token,
  createdAt: new Date().toISOString(),
})

let i18n: I18n

function renderDialog() {
  const onOpenChange = vi.fn()
  render(<ShareRosterDialog open onOpenChange={onOpenChange} />, {
    wrapper: i18nWrapper(i18n),
  })
  return { onOpenChange }
}

describe("ShareRosterDialog", () => {
  beforeAll(async () => {
    i18n = await createTestI18n("en")
  })

  beforeEach(() => {
    api.getShareLink.mockResolvedValue(null)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("creates a link and shows its URL without a token in the event", async () => {
    const user = userEvent.setup()
    api.replaceShareLink.mockResolvedValue(link("tok123"))
    renderDialog()

    await user.click(await screen.findByRole("button", { name: "Create link" }))

    const url = await screen.findByLabelText("Your link")
    expect(url).toHaveValue(`${window.location.origin}/shared/roster/tok123`)
    expect(api.replaceShareLink).toHaveBeenCalledWith("Roster")
    expect(captureEvent).toHaveBeenCalledWith({
      type: "roster_share_link_created",
      replaced: false,
    })
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument()
  })

  it("copies the link", async () => {
    const user = userEvent.setup()
    api.getShareLink.mockResolvedValue(link("tok123"))
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue()
    renderDialog()

    await user.click(await screen.findByRole("button", { name: "Copy link" }))

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/shared/roster/tok123`
    )
    expect(await screen.findByText("Copied")).toBeInTheDocument()
    expect(captureEvent).toHaveBeenCalledWith({
      type: "roster_share_link_copied",
      method: "copy",
    })
  })

  it("asks before replacing the link, then shows the new one", async () => {
    const user = userEvent.setup()
    api.getShareLink.mockResolvedValue(link("old"))
    api.replaceShareLink.mockResolvedValue(link("new"))
    renderDialog()

    await user.click(
      await screen.findByRole("button", { name: "Create new link" })
    )
    expect(api.replaceShareLink).not.toHaveBeenCalled()
    const confirm = await screen.findByRole("dialog", {
      name: "Create a new link?",
    })
    expect(
      within(confirm).getByText(/The current link stops working/)
    ).toBeInTheDocument()

    await user.click(
      within(confirm).getByRole("button", { name: "Create new link" })
    )

    await waitFor(() =>
      expect(screen.getByLabelText("Your link")).toHaveValue(
        `${window.location.origin}/shared/roster/new`
      )
    )
    expect(captureEvent).toHaveBeenCalledWith({
      type: "roster_share_link_created",
      replaced: true,
    })
  })

  it("asks before turning the link off, then offers Create link again", async () => {
    const user = userEvent.setup()
    api.getShareLink.mockResolvedValue(link("tok123"))
    api.deleteShareLink.mockResolvedValue(undefined)
    renderDialog()

    await user.click(
      await screen.findByRole("button", { name: "Turn off link" })
    )
    expect(api.deleteShareLink).not.toHaveBeenCalled()
    const confirm = await screen.findByRole("dialog", {
      name: "Turn off your link?",
    })
    await user.click(
      within(confirm).getByRole("button", { name: "Turn off link" })
    )

    expect(
      await screen.findByRole("button", { name: "Create link" })
    ).toBeInTheDocument()
    expect(screen.queryByLabelText("Your link")).toBeNull()
    expect(api.deleteShareLink).toHaveBeenCalledWith("Roster")
    expect(captureEvent).toHaveBeenCalledWith({
      type: "roster_share_link_turned_off",
    })
  })

  it("says to sync first when the roster was never synced", async () => {
    const user = userEvent.setup()
    api.replaceShareLink.mockRejectedValue(
      new ApiError(409, "Sync first", { issueCode: "playerDataNotSynced" })
    )
    renderDialog()

    await user.click(await screen.findByRole("button", { name: "Create link" }))

    expect(
      await screen.findByText("Sync your roster before sharing it.")
    ).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
    expect(captureEvent).not.toHaveBeenCalled()
  })

  it("tells a failed create in a toast and offers Close, not Cancel", async () => {
    const user = userEvent.setup()
    api.replaceShareLink.mockRejectedValue(new ApiError(500, "Boom"))
    renderDialog()

    await user.click(await screen.findByRole("button", { name: "Create link" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't update your link. Try again."
      )
    )
    // The footer's dismiss (the header's X is also named Close).
    expect(screen.getAllByRole("button", { name: "Close" })).toHaveLength(2)
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull()
  })

  it("shows a failed link read with Retry", async () => {
    const user = userEvent.setup()
    api.getShareLink
      .mockRejectedValueOnce(new ApiError(400, "Bad"))
      .mockResolvedValue(link("tok123"))
    renderDialog()

    expect(
      await screen.findByText("Couldn't load your link.")
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Retry" }))

    expect(await screen.findByLabelText("Your link")).toHaveValue(
      `${window.location.origin}/shared/roster/tok123`
    )
  })
})
