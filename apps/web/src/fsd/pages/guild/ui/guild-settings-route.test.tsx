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

vi.mock("@/features/guild-raid-access", () => ({
  GuildRaidAccessCard: () => <div data-testid="guild-raid-access" />,
  GuildRaidReadinessSwitch: () => <div data-testid="guild-raid-readiness" />,
}))

vi.mock("@/features/guild-raid-filters", () => ({
  GuildRaidDefaultsCard: () => <div data-testid="guild-raid-defaults" />,
}))

vi.mock("@/features/guild-raid-modifiers", () => ({
  GuildRaidModifiersCard: () => <div data-testid="guild-raid-modifiers" />,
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

  it("shows every linked member the Raid access card and the Raid readiness switch", () => {
    outlet.guild = { ...guild, canManageMembers: false, callerRole: "Member" }
    render(<GuildSettingsRoute />)

    expect(screen.getByTestId("guild-raid-access")).toBeInTheDocument()
    expect(screen.getByTestId("guild-raid-readiness")).toBeInTheDocument()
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

  it("shows a confirmed Leader the Raid defaults and modifiers cards below Raid access", () => {
    outlet.guild = guild
    render(<GuildSettingsRoute />)

    const order = [
      ...screen.getByTestId("guild-settings").querySelectorAll("[data-testid]"),
    ].map((element) => element.getAttribute("data-testid"))
    expect(order).toEqual([
      "guild-players",
      "guild-raid-access",
      "guild-raid-defaults",
      "guild-raid-modifiers",
      "guild-raid-readiness",
      "guild-api-key-card",
    ])
  })

  it.each(["Officer", "Member"] as const)(
    "leaves the Raid defaults and modifiers cards out for a %s",
    (callerRole) => {
      outlet.guild = { ...guild, callerRole, canManageMembers: false }
      render(<GuildSettingsRoute />)

      expect(screen.queryByTestId("guild-raid-defaults")).toBeNull()
      expect(screen.queryByTestId("guild-raid-modifiers")).toBeNull()
    }
  )
})
