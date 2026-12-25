import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { cleanup, render, screen, waitFor } from "@/test/render"

import { ConnectAppPage } from "./connect-app-page"

const api = vi.hoisted(() => ({
  getConnectRequest: vi.fn(),
  answerConnectRequest: vi.fn(),
  getConnectedApps: vi.fn(),
  disconnectApp: vi.fn(),
}))
vi.mock("@/entities/account/api/connected-app.api", () => api)

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock("@workspace/ui/lib/toast", () => ({ toast }))

const CONTINUE_URL =
  "https://claude.ai/api/mcp/auth_callback?code=sealed&state=1"
const assign = vi.fn()

const REQUEST =
  "?client_id=https%3A%2F%2Fclaude.ai%2Fclient&redirect_uri=http%3A%2F%2Flocalhost%3A3118%2Fcallback&state=a%2Bb"

function renderPage(entry = `/connect${REQUEST}`) {
  return render(<ConnectAppPage />, {
    route: "/connect",
    initialEntries: [entry],
  })
}

describe("ConnectAppPage", () => {
  beforeEach(() => {
    vi.stubGlobal("location", { assign })
    api.getConnectRequest.mockResolvedValue({
      id: "claude",
      name: "Claude",
      redirectHost: "claude.ai",
    })
    api.answerConnectRequest.mockResolvedValue(CONTINUE_URL)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it("names the app, what it may read and where it returns to", async () => {
    renderPage()

    expect(
      await screen.findByRole("heading", {
        name: "Connect Claude to your planner?",
      })
    ).toBeVisible()
    expect(
      screen.getByText(/read your characters and Machines of War/)
    ).toBeVisible()
    expect(
      screen.getByText("You return to claude.ai afterwards.")
    ).toBeVisible()
    expect(screen.queryByText(/runs on this computer/)).toBeNull()
  })

  it.each([
    { button: "Connect Claude", approve: true },
    { button: "Cancel", approve: false },
  ])("sends $approve on $button and leaves", async ({ button, approve }) => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole("button", { name: button }))

    await waitFor(() => expect(assign).toHaveBeenCalledWith(CONTINUE_URL))
    expect(api.answerConnectRequest).toHaveBeenCalledWith({
      request: REQUEST,
      approve,
    })
    expect(
      screen.getByRole("button", { name: /Connect Claude/ })
    ).toBeDisabled()
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled()
  })

  it("lets the player try again when the answer could not be sent", async () => {
    const user = userEvent.setup()
    api.answerConnectRequest.mockRejectedValue(new TypeError("offline"))
    renderPage()

    const connect = await screen.findByRole("button", {
      name: "Connect Claude",
    })
    await user.click(connect)

    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce())
    expect(connect).toBeEnabled()
    expect(assign).not.toHaveBeenCalled()
  })

  it.each(["localhost:43123", "127.0.0.1:43123"])(
    "warns when the app is on this computer (%s)",
    async (redirectHost) => {
      api.getConnectRequest.mockResolvedValue({
        id: "claude-code",
        name: "Claude Code",
        redirectHost,
      })
      renderPage()

      expect(
        await screen.findByText(
          "Claude Code runs on this computer. Continue only if you started it yourself."
        )
      ).toBeVisible()
    }
  )

  it("says to start again when there is no request, without asking the API", () => {
    renderPage("/connect")

    expect(
      screen.getByRole("heading", { name: "This link doesn't work" })
    ).toBeVisible()
    expect(screen.getByRole("link", { name: /home/i })).toHaveAttribute(
      "href",
      "/home"
    )
    expect(api.getConnectRequest).not.toHaveBeenCalled()
  })

  it("says to start again when the request is not one of an app we know", async () => {
    api.getConnectRequest.mockResolvedValue(null)
    renderPage()

    expect(
      await screen.findByRole("heading", { name: "This link doesn't work" })
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: /Connect/ })).toBeNull()
  })

  it("says to start again when the answer is refused", async () => {
    const user = userEvent.setup()
    api.answerConnectRequest.mockResolvedValue(null)
    renderPage()

    await user.click(
      await screen.findByRole("button", { name: "Connect Claude" })
    )

    expect(
      await screen.findByRole("heading", { name: "This link doesn't work" })
    ).toBeVisible()
    expect(assign).not.toHaveBeenCalled()
  })

  it("offers to try again when the API cannot be reached", async () => {
    const user = userEvent.setup()
    api.getConnectRequest.mockRejectedValueOnce(new TypeError("offline"))
    renderPage()

    await user.click(await screen.findByRole("button", { name: "Retry" }))

    expect(
      await screen.findByRole("button", { name: "Connect Claude" })
    ).toBeVisible()
  })
})
