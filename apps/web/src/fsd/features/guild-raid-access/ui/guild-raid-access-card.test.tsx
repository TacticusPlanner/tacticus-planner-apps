import { render, screen, waitFor } from "@/test/render"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

const { api } = vi.hoisted(() => ({ api: { setAccess: vi.fn() } }))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.method === "PUT" && call.path === "/api/v1/guild/raid-access")
        return api.setAccess(call.body)
      if (call.method === "GET" && call.path === "/api/v1/guild/raid/settings")
        return { revision: 2 }
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { ApiError } from "@/shared/api"

import { GuildRaidAccessCard } from "./guild-raid-access-card"

const leader: RegisteredGuild = {
  guildId: "guild-1",
  tacticusGuildId: "tacticus-guild-1",
  tag: "TAG",
  name: "My Guild",
  level: 5,
  lastSyncSucceededAt: null,
  callerRole: "Leader",
  canSynchronize: true,
  callerClaimState: "verified",
  canManageMembers: true,
  pendingClaimCount: 0,
  confirmedLeaderMemberIds: [],
  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },
  callerRaidAccess: "WholeGuild",
  members: [],
}

const member: RegisteredGuild = {
  ...leader,
  callerRole: "Member",
  canSynchronize: false,
  canManageMembers: false,
  callerRaidAccess: "OwnAndAggregates",
}

function renderCard(guild: RegisteredGuild) {
  const onGuildUpdated = vi.fn()
  const view = render(
    <GuildRaidAccessCard guild={guild} onGuildUpdated={onGuildUpdated} />
  )
  return { ...view, onGuildUpdated }
}

describe("GuildRaidAccessCard", () => {
  beforeEach(() => {
    api.setAccess.mockReset()
  })

  it("shows a plain member the levels and their access, with no way to change them", () => {
    renderCard(member)

    expect(screen.getByTestId("guild-raid-access-officer")).toHaveTextContent(
      "guild.raidAccess.levels.WholeGuild"
    )
    expect(screen.getByTestId("guild-raid-access-member")).toHaveTextContent(
      "guild.raidAccess.levels.OwnAndAggregates"
    )
    expect(screen.getByTestId("guild-raid-access-caller")).toHaveTextContent(
      'guild.raidAccess.caller.level {"level":"guild.raidAccess.levels.OwnAndAggregates"}'
    )
    expect(screen.queryByRole("combobox")).toBeNull()
    expect(
      screen.getByText("guild.raidAccess.leadersAlways")
    ).toBeInTheDocument()
  })

  it("tells a pending caller they see guild totals until a leader confirms them", () => {
    renderCard({
      ...member,
      callerClaimState: "pending",
      callerRaidAccess: "GuildAggregates",
    })

    expect(screen.getByTestId("guild-raid-access-caller")).toHaveTextContent(
      "guild.raidAccess.caller.unconfirmed"
    )
  })

  it("tells a rejected caller they see nothing until a leader confirms them", () => {
    renderCard({
      ...member,
      callerClaimState: "rejected",
      callerRaidAccess: "None",
    })

    expect(screen.getByTestId("guild-raid-access-caller")).toHaveTextContent(
      "guild.raidAccess.caller.rejected"
    )
  })

  it("saves a leader's choice at once and hands the stored levels to the guild", async () => {
    const user = userEvent.setup()
    api.setAccess.mockResolvedValue({
      raidAccess: { officer: "Own", member: "OwnAndAggregates" },
      callerRaidAccess: "WholeGuild",
    })
    const { onGuildUpdated } = renderCard(leader)

    await user.click(screen.getByTestId("guild-raid-access-officer"))
    await user.click(
      screen.getByRole("option", { name: "guild.raidAccess.levels.Own" })
    )

    await waitFor(() =>
      expect(api.setAccess).toHaveBeenCalledWith({
        officer: "Own",
        member: "OwnAndAggregates",
        revision: 2,
      })
    )
    await waitFor(() =>
      expect(onGuildUpdated).toHaveBeenCalledWith(
        expect.objectContaining({
          raidAccess: { officer: "Own", member: "OwnAndAggregates" },
        })
      )
    )
  })

  it("asks before giving Members the whole guild, and cancelling saves nothing", async () => {
    const user = userEvent.setup()
    renderCard(leader)

    await user.click(screen.getByTestId("guild-raid-access-member"))
    await user.click(
      screen.getByRole("option", { name: "guild.raidAccess.levels.WholeGuild" })
    )

    expect(screen.getByTestId("guild-raid-access-confirm")).toBeInTheDocument()
    await user.click(
      screen.getByRole("button", {
        name: "guild.raidAccess.confirmWholeGuild.cancel",
      })
    )

    expect(api.setAccess).not.toHaveBeenCalled()
    expect(screen.getByTestId("guild-raid-access-member")).toHaveTextContent(
      "guild.raidAccess.levels.OwnAndAggregates"
    )
  })

  it("shows the error and the previous level when a save fails", async () => {
    const user = userEvent.setup()
    api.setAccess.mockRejectedValue(new ApiError(500, "down"))
    renderCard(leader)

    await user.click(screen.getByTestId("guild-raid-access-officer"))
    await user.click(
      screen.getByRole("option", { name: "guild.raidAccess.levels.None" })
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "guild.raidAccess.saveFailed"
    )
    expect(screen.getByTestId("guild-raid-access-officer")).toHaveTextContent(
      "guild.raidAccess.levels.WholeGuild"
    )
  })

  it("refreshes the guild on a 403 instead of showing an error", async () => {
    const user = userEvent.setup()
    api.setAccess.mockRejectedValue(
      new ApiError(403, "not confirmed", {
        issueCode: "guildVerificationRequired",
      })
    )
    const { queryClient } = renderCard(leader)
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    await user.click(screen.getByTestId("guild-raid-access-officer"))
    await user.click(
      screen.getByRole("option", { name: "guild.raidAccess.levels.Own" })
    )

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["guild", "current"],
      })
    )
    expect(screen.queryByRole("alert")).toBeNull()
  })
})
