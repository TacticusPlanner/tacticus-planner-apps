import { render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

const { outlet } = vi.hoisted(() => ({ outlet: { guild: null as unknown } }))

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useOutletContext: () => ({ guild: outlet.guild, onGuildUpdated: vi.fn() }),
}))

vi.mock("@/features/guild-players", () => ({
  GuildPlayersCard: () => <div data-testid="guild-players" />,
}))

vi.mock("@/features/guild-access", () => ({
  ReplaceGuildApiKeyCard: () => <div data-testid="guild-api-key-card" />,
}))

vi.mock("./guild.tutorial", () => ({ useGuildTutorial: vi.fn() }))

import { GuildSettingsRoute } from "./guild-settings-route"

const guild: RegisteredGuild = {
  guildId: "guild-1",
  tacticusGuildId: "tacticus-guild-1",
  tag: "TAG",
  name: "My Guild",
  level: 5,
  lastSyncSucceededAt: "2026-09-11T10:00:00.000Z",
  callerRole: "Leader",
  canSynchronize: true,
  callerClaimState: "verified",
  canManageMembers: true,
  pendingClaimCount: 0,

  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },

  callerRaidAccess: "WholeGuild",
  members: [],
}

describe("GuildSettingsRoute", () => {
  it("shows the Players card to a caller who can manage members", () => {
    outlet.guild = guild
    render(<GuildSettingsRoute />)

    expect(screen.getByTestId("guild-players")).toBeInTheDocument()
    expect(screen.getByTestId("guild-api-key-card")).toBeInTheDocument()
  })

  it("leaves the Players card, and so its request, out for everyone else", () => {
    outlet.guild = {
      ...guild,
      callerClaimState: "pending",
      canManageMembers: false,
    }
    render(<GuildSettingsRoute />)

    expect(screen.queryByTestId("guild-players")).toBeNull()
    expect(screen.getByTestId("guild-api-key-card")).toBeInTheDocument()
  })
})
