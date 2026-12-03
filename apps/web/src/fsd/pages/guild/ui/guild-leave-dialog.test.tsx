import { render, screen } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const leaveGuild = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}))

vi.mock("@/entities/guild", () => ({
  leaveGuild: (...args: unknown[]) => leaveGuild(...args),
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

import { GuildLeaveDialog } from "./guild-leave-dialog"

beforeEach(() => {
  leaveGuild.mockReset()
})

describe("GuildLeaveDialog", () => {
  it("says what leaving keeps and changes", () => {
    render(<GuildLeaveDialog onLeft={vi.fn()} onOpenChange={vi.fn()} open />)

    expect(screen.getByTestId("guild-leave-dialog")).toHaveTextContent(
      "guild.leave.title"
    )
    expect(screen.getByTestId("guild-leave-dialog")).toHaveTextContent(
      "guild.leave.description"
    )
  })

  it("leaves the guild, closes the dialog and calls onLeft", async () => {
    leaveGuild.mockResolvedValue(undefined)
    const onOpenChange = vi.fn()
    const onLeft = vi.fn()
    const user = userEvent.setup()

    render(
      <GuildLeaveDialog onLeft={onLeft} onOpenChange={onOpenChange} open />
    )
    await user.click(screen.getByTestId("guild-leave-submit"))

    await vi.waitFor(() => {
      expect(onLeft).toHaveBeenCalledTimes(1)
    })
    expect(leaveGuild).toHaveBeenCalledOnce()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("explains a concurrency conflict and stays open", async () => {
    const { ApiError } = await import("@/shared/api")
    leaveGuild.mockRejectedValue(
      new ApiError(409, "server text", { issueCode: "concurrency" })
    )
    const onOpenChange = vi.fn()
    const onLeft = vi.fn()
    const user = userEvent.setup()

    render(
      <GuildLeaveDialog onLeft={onLeft} onOpenChange={onOpenChange} open />
    )
    await user.click(screen.getByTestId("guild-leave-submit"))

    expect(await screen.findByTestId("guild-leave-error")).toHaveTextContent(
      "guild.leave.errors.concurrency"
    )
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(onLeft).not.toHaveBeenCalled()
  })

  it("shows a generic message for a non-API failure", async () => {
    leaveGuild.mockRejectedValue(new Error("network"))
    const user = userEvent.setup()

    render(<GuildLeaveDialog onLeft={vi.fn()} onOpenChange={vi.fn()} open />)
    await user.click(screen.getByTestId("guild-leave-submit"))

    expect(await screen.findByTestId("guild-leave-error")).toHaveTextContent(
      "guild.leave.genericError"
    )
  })
})
