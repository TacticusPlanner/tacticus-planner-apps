import { fireEvent, render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const purgeGuild = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
}))

vi.mock("@/entities/guild", () => ({
  purgeGuild: (...args: unknown[]) => purgeGuild(...args),
}))

vi.mock("@/shared/api", () => ({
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

import { GuildPurgeDialog } from "./guild-purge-dialog"

beforeEach(() => {
  purgeGuild.mockReset()
})

describe("GuildPurgeDialog", () => {
  it("keeps the submit button disabled until 'Confirm' is typed exactly", () => {
    render(<GuildPurgeDialog onOpenChange={vi.fn()} onPurged={vi.fn()} open />)

    const submit = screen.getByTestId("guild-purge-submit")
    const input = screen.getByTestId("guild-purge-confirmation-input")

    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: "confirm" } })
    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: "Confirm" } })
    expect(submit).toBeEnabled()
  })

  it("purges the guild, closes the dialog, and calls onPurged on success", async () => {
    purgeGuild.mockResolvedValue(undefined)
    const onOpenChange = vi.fn()
    const onPurged = vi.fn()
    const user = userEvent.setup()

    render(
      <GuildPurgeDialog onOpenChange={onOpenChange} onPurged={onPurged} open />
    )

    fireEvent.change(screen.getByTestId("guild-purge-confirmation-input"), {
      target: { value: "Confirm" },
    })
    await user.click(screen.getByTestId("guild-purge-submit"))

    await vi.waitFor(() => {
      expect(purgeGuild).toHaveBeenCalledOnce()
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onPurged).toHaveBeenCalledTimes(1)
  })

  it("shows an ApiError's message and does not close the dialog on failure", async () => {
    const { ApiError } = await import("@/shared/api")
    purgeGuild.mockRejectedValue(
      new ApiError(403, "Only the Leader can do that.")
    )
    const onOpenChange = vi.fn()
    const onPurged = vi.fn()
    const user = userEvent.setup()

    render(
      <GuildPurgeDialog onOpenChange={onOpenChange} onPurged={onPurged} open />
    )

    fireEvent.change(screen.getByTestId("guild-purge-confirmation-input"), {
      target: { value: "Confirm" },
    })
    await user.click(screen.getByTestId("guild-purge-submit"))

    expect(await screen.findByTestId("guild-purge-error")).toHaveTextContent(
      "Only the Leader can do that."
    )
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(onPurged).not.toHaveBeenCalled()
  })

  it.each([
    [403, "forbidden", "guild.purge.errors.forbidden"],
    [
      403,
      "guildVerificationRequired",
      "guild.purge.errors.guildVerificationRequired",
    ],
    [400, "validation", "guild.purge.errors.roleCheckFailed"],
    [503, "upstreamUnavailable", "guild.purge.errors.upstreamUnavailable"],
    [409, "concurrency", "guild.purge.errors.concurrency"],
    [429, "rateLimited", "guild.purge.errors.rateLimited"],
  ])(
    "explains a %i %s refusal with its own message",
    async (status, issueCode, key) => {
      const { ApiError } = await import("@/shared/api")
      purgeGuild.mockRejectedValue(
        new ApiError(status, "server text", { issueCode })
      )
      const user = userEvent.setup()

      render(
        <GuildPurgeDialog onOpenChange={vi.fn()} onPurged={vi.fn()} open />
      )

      fireEvent.change(screen.getByTestId("guild-purge-confirmation-input"), {
        target: { value: "Confirm" },
      })
      await user.click(screen.getByTestId("guild-purge-submit"))

      expect(await screen.findByTestId("guild-purge-error")).toHaveTextContent(
        key
      )
    }
  )

  it.each([
    [400, "validation", true],
    [403, "forbidden", true],
    [503, "upstreamUnavailable", false],
  ])(
    "points to Leave guild after a %i %s refusal: %s",
    async (status, issueCode, shown) => {
      const { ApiError } = await import("@/shared/api")
      purgeGuild.mockRejectedValue(
        new ApiError(status, "server text", { issueCode })
      )
      const user = userEvent.setup()

      render(
        <GuildPurgeDialog onOpenChange={vi.fn()} onPurged={vi.fn()} open />
      )

      fireEvent.change(screen.getByTestId("guild-purge-confirmation-input"), {
        target: { value: "Confirm" },
      })
      await user.click(screen.getByTestId("guild-purge-submit"))

      await screen.findByTestId("guild-purge-error")
      if (shown) {
        expect(screen.getByTestId("guild-purge-leave-hint")).toHaveTextContent(
          "guild.purge.leaveHint"
        )
      } else {
        expect(
          screen.queryByTestId("guild-purge-leave-hint")
        ).not.toBeInTheDocument()
      }
    }
  )

  it("does not allow closing the dialog while a purge is in flight", async () => {
    let resolvePurge!: () => void
    purgeGuild.mockReturnValue(
      new Promise<void>((resolve) => {
        resolvePurge = resolve
      })
    )
    const onOpenChange = vi.fn()
    const user = userEvent.setup()

    render(
      <GuildPurgeDialog onOpenChange={onOpenChange} onPurged={vi.fn()} open />
    )

    fireEvent.change(screen.getByTestId("guild-purge-confirmation-input"), {
      target: { value: "Confirm" },
    })
    await user.click(screen.getByTestId("guild-purge-submit"))

    // Simulate the Dialog's own onOpenChange firing (e.g. Escape key) while submitting is in flight.
    fireEvent.keyDown(document.body, { key: "Escape" })
    expect(onOpenChange).not.toHaveBeenCalled()

    resolvePurge()
  })
})
