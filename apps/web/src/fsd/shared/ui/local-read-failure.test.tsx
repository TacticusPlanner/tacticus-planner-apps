import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { LocalReadFailure } from "./local-read-failure"

const reset = vi.hoisted(() => ({
  resetLocalData: vi.fn(),
  reloadPage: vi.fn(),
}))
vi.mock("../local-data/reset-local-data", () => reset)

beforeEach(() => {
  reset.resetLocalData.mockReset()
  reset.reloadPage.mockReset()
})

describe("LocalReadFailure", () => {
  it("shows Retry, then Reset local data", async () => {
    const user = userEvent.setup()
    const retry = vi.fn()
    render(<LocalReadFailure retry={retry} />)

    expect(
      screen.getByText("We couldn't read this data from your device.")
    ).toBeVisible()
    // The reset action loads on demand.
    await screen.findByRole("button", { name: "Reset local data" })
    const buttons = screen.getAllByRole("button")
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Retry",
      "Reset local data",
    ])
    await user.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it("resets and reloads only after the user confirms", async () => {
    const user = userEvent.setup()
    reset.resetLocalData.mockResolvedValue({ status: "deleted" })
    render(<LocalReadFailure retry={vi.fn()} />)

    await user.click(
      await screen.findByRole("button", { name: "Reset local data" })
    )
    expect(
      screen.getByText(
        "This clears the planner's data stored on this device and reloads it from the server. You stay signed in."
      )
    ).toBeVisible()
    expect(reset.resetLocalData).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(reset.resetLocalData).not.toHaveBeenCalled()

    await user.click(
      await screen.findByRole("button", { name: "Reset local data" })
    )
    await user.click(screen.getByRole("button", { name: "Reset and reload" }))

    expect(reset.resetLocalData).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(reset.reloadPage).toHaveBeenCalledOnce())
  })

  it("asks to close other tabs when they block the reset, and reloads once they do", async () => {
    const user = userEvent.setup()
    let unblock!: () => void
    const finished = new Promise<void>((resolve) => {
      unblock = resolve
    })
    reset.resetLocalData.mockResolvedValue({ status: "blocked", finished })
    render(<LocalReadFailure retry={vi.fn()} />)

    await user.click(
      await screen.findByRole("button", { name: "Reset local data" })
    )
    await user.click(screen.getByRole("button", { name: "Reset and reload" }))

    expect(
      await screen.findByText(/Close your other planner tabs/)
    ).toBeVisible()
    expect(reset.reloadPage).not.toHaveBeenCalled()

    unblock()
    await vi.waitFor(() => expect(reset.reloadPage).toHaveBeenCalledOnce())
  })

  it("offers Reload now when the reset is blocked or stuck", async () => {
    const user = userEvent.setup()
    reset.resetLocalData.mockResolvedValue({
      status: "stuck",
      finished: new Promise(() => {}),
    })
    render(<LocalReadFailure retry={vi.fn()} />)

    await user.click(
      await screen.findByRole("button", { name: "Reset local data" })
    )
    await user.click(screen.getByRole("button", { name: "Reset and reload" }))
    await user.click(await screen.findByRole("button", { name: "Reload now" }))

    expect(reset.reloadPage).toHaveBeenCalledOnce()
  })
})
