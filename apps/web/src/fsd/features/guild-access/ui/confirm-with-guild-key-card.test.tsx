import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const confirmGuildClaimWithKey = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

vi.mock("@/entities/guild/api/guild.api", () => ({
  confirmGuildClaimWithKey: (...args: unknown[]) =>
    confirmGuildClaimWithKey(...args),
}))

vi.mock("@/shared/api", () => ({
  apiIssue: (error: unknown, ...codes: string[]) =>
    error instanceof Error &&
    codes.includes((error as { issueCode?: string }).issueCode ?? "")
      ? error
      : null,
  ApiError: class ApiError extends Error {
    status: number
    issueCode?: string
    constructor(
      status: number,
      message: string,
      problem: { issueCode?: string } = {}
    ) {
      super(message)
      this.status = status
      this.issueCode = problem.issueCode
    }
  },
}))

import { ApiError } from "@/shared/api"

import { ConfirmWithGuildKeyCard } from "./confirm-with-guild-key-card"

beforeEach(() => {
  confirmGuildClaimWithKey.mockReset()
})

const keyInput = () =>
  screen.getByLabelText("guild.settings.confirmWithKey.label", {
    selector: "input",
  })
const confirmButton = () =>
  screen.getByRole("button", { name: "guild.settings.confirmWithKey.confirm" })

describe("ConfirmWithGuildKeyCard", () => {
  it("checks the trimmed key and hands back the guild with the caller confirmed", async () => {
    const updated = { callerClaimState: "verified" }
    confirmGuildClaimWithKey.mockResolvedValue(updated)
    const onConfirmed = vi.fn()
    render(<ConfirmWithGuildKeyCard onConfirmed={onConfirmed} />)

    expect(confirmButton()).toBeDisabled()
    await userEvent.type(keyInput(), "  guild-key  ")
    await userEvent.click(confirmButton())

    expect(confirmGuildClaimWithKey.mock.calls[0]?.[0]).toEqual({
      guildApiToken: "guild-key",
    })
    expect(onConfirmed).toHaveBeenCalledWith(updated)
    expect(keyInput()).toHaveValue("")
  })

  it("explains that a rejected claim waits for a confirmed leader", async () => {
    confirmGuildClaimWithKey.mockRejectedValue(
      new ApiError(403, "server text", { issueCode: "guildClaimRejected" })
    )
    const onConfirmed = vi.fn()
    render(<ConfirmWithGuildKeyCard onConfirmed={onConfirmed} />)

    await userEvent.type(keyInput(), "guild-key")
    await userEvent.click(confirmButton())

    expect(
      await screen.findByText("guild.settings.confirmWithKey.rejected")
    ).toBeInTheDocument()
    expect(onConfirmed).not.toHaveBeenCalled()
    expect(keyInput()).toHaveValue("guild-key")
  })

  it("shows the API's message for any other refusal", async () => {
    confirmGuildClaimWithKey.mockRejectedValue(
      new ApiError(
        403,
        "Only the guild's current Leader or Co-Leader can confirm themselves with its key."
      )
    )
    render(<ConfirmWithGuildKeyCard onConfirmed={vi.fn()} />)

    await userEvent.type(keyInput(), "guild-key")
    await userEvent.click(confirmButton())

    expect(
      await screen.findByText(
        "Only the guild's current Leader or Co-Leader can confirm themselves with its key."
      )
    ).toBeInTheDocument()
  })
})
