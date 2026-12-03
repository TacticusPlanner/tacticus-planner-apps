import { afterEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { QueryClient } from "@tanstack/react-query"

import type { RegisteredGuild } from "@/entities/guild"

const setDevelopmentGuildRole = vi.fn()

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock("@/entities/guild", () => ({
  setDevelopmentGuildRole: (...args: unknown[]) =>
    setDevelopmentGuildRole(...args),
  invalidateGuildMembers: () => Promise.resolve(),
}))

import { GuildDevelopmentRoleSwitch } from "./guild-development-role-switch"

const guild = { callerRole: "Officer" } as RegisteredGuild

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  setDevelopmentGuildRole.mockReset()
})

describe("GuildDevelopmentRoleSwitch", () => {
  it("renders nothing outside a dev build", () => {
    vi.stubEnv("DEV", false)

    render(<GuildDevelopmentRoleSwitch guild={guild} onChanged={vi.fn()} />)

    expect(
      screen.queryByTestId("guild-development-role-switch")
    ).not.toBeInTheDocument()
  })

  it("shows the caller's role and stores the picked one", async () => {
    const user = userEvent.setup()
    const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries")
    const onChanged = vi.fn()
    const updated = { callerRole: "Leader" } as RegisteredGuild
    setDevelopmentGuildRole.mockResolvedValue(updated)
    render(<GuildDevelopmentRoleSwitch guild={guild} onChanged={onChanged} />)

    const select = screen.getByTestId("guild-development-role-select")
    expect(select).toHaveTextContent("guild.roles.officer")
    await user.click(select)
    await user.click(screen.getByRole("option", { name: "guild.roles.leader" }))

    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(updated))
    expect(setDevelopmentGuildRole.mock.calls[0]?.[0]).toBe("Leader")
    // The new role changes the raid access, so the Guild Raid figures are read again.
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["guild-raid-performance"],
    })
  })

  it("sends null for the game role", async () => {
    const user = userEvent.setup()
    setDevelopmentGuildRole.mockResolvedValue(guild)
    render(<GuildDevelopmentRoleSwitch guild={guild} onChanged={vi.fn()} />)

    await user.click(screen.getByTestId("guild-development-role-select"))
    await user.click(
      screen.getByRole("option", { name: "guild.developmentRole.gameRole" })
    )

    await waitFor(() =>
      expect(setDevelopmentGuildRole.mock.calls[0]?.[0]).toBeNull()
    )
  })
})
