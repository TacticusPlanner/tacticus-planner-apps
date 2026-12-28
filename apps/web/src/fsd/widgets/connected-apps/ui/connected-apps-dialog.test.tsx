import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { cleanup, render, screen, waitFor, within } from "@/test/render"

import { ConnectedAppsDialog } from "./connected-apps-dialog"

const api = vi.hoisted(() => ({
  getConnectRequest: vi.fn(),
  answerConnectRequest: vi.fn(),
  getConnectedApps: vi.fn(),
  disconnectApp: vi.fn(),
}))
vi.mock("@/entities/account/api/connected-app.api", () => api)

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock("@workspace/ui/lib/toast", () => ({ toast }))

const HOUR = 3_600_000
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString()

function renderDialog() {
  render(<ConnectedAppsDialog onOpenChange={vi.fn()} open />)
}

describe("ConnectedAppsDialog", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example/")
    api.getConnectedApps.mockResolvedValue([
      {
        id: "claude-code",
        name: "Claude Code",
        connectedAt: ago(1),
        lastUsedAt: ago(1),
      },
      {
        id: "claude",
        name: "Claude",
        connectedAt: ago(72),
        lastUsedAt: ago(2),
      },
    ])
    api.disconnectApp.mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it("copies the address to paste into an app", async () => {
    const user = userEvent.setup()
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue()
    renderDialog()

    expect(screen.getByLabelText("Planner address")).toHaveValue(
      "https://api.example/mcp"
    )
    await user.click(screen.getByRole("button", { name: "Copy" }))

    expect(writeText).toHaveBeenCalledWith("https://api.example/mcp")
    expect(await screen.findByRole("button", { name: "Copied" })).toBeVisible()
  })

  it("lists the connected apps with when each was connected and last used", async () => {
    renderDialog()

    const [, claude] = await screen.findAllByRole("listitem")
    expect(claude).toHaveTextContent("Claude")
    expect(claude).toHaveTextContent("Connected 3 days ago")
    expect(claude).toHaveTextContent("Last used 2 hours ago")
  })

  it("disconnects an app only after a confirmation", async () => {
    const user = userEvent.setup()
    renderDialog()

    await user.click(
      await screen.findByRole("button", { name: "Disconnect Claude" })
    )
    const confirm = within(screen.getByTestId("confirmation-dialog"))
    expect(confirm.getByText("Disconnect Claude?")).toBeVisible()
    expect(api.disconnectApp).not.toHaveBeenCalled()
    await user.click(confirm.getByRole("button", { name: "Disconnect" }))

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1))
    expect(api.disconnectApp.mock.calls[0]?.[0]).toBe("claude")
    expect(screen.getByRole("listitem")).toHaveTextContent("Claude Code")
    expect(toast.success).toHaveBeenCalledWith("Claude disconnected")
  })

  it("keeps the app in the list when disconnecting fails", async () => {
    const user = userEvent.setup()
    api.disconnectApp.mockRejectedValue(new TypeError("offline"))
    renderDialog()

    await user.click(
      await screen.findByRole("button", { name: "Disconnect Claude" })
    )
    await user.click(screen.getByTestId("confirmation-dialog-confirm"))

    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce())
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("says so when no app is connected and still shows the address", async () => {
    api.getConnectedApps.mockResolvedValue([])
    renderDialog()

    expect(await screen.findByText("No connected apps.")).toBeVisible()
    expect(screen.getByLabelText("Planner address")).toBeVisible()
  })
})
