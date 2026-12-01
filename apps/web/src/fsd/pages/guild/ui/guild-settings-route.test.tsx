import { render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

const { outlet, flags } = vi.hoisted(() => ({
  outlet: { guild: null as unknown },
  flags: { raid: true },
}))

vi.mock("@/shared/feature-flags", () => ({
  useFeatureFlag: () => flags.raid,
}))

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

import {
  GuildSettingsGeneral,
  GuildSettingsPersonal,
  GuildSettingsRaid,
  GuildSettingsRoute,
} from "./guild-settings-route"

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
  it("shows the General, Raid and Personal tabs with the URL's category selected", () => {
    outlet.guild = guild
    flags.raid = true
    render(<GuildSettingsRoute />, { route: "/guild/settings/raid" })

    expect(
      screen.getAllByRole("tab").map((tab) => tab.getAttribute("data-testid"))
    ).toEqual([
      "guild-settings-tab-general",
      "guild-settings-tab-raid",
      "guild-settings-tab-personal",
    ])
    expect(screen.getByTestId("guild-settings-tab-raid")).toHaveAttribute(
      "aria-selected",
      "true"
    )
  })

  it("shows no tabs while GuildRaidPerformance is off, General being the only category", () => {
    outlet.guild = guild
    flags.raid = false
    render(<GuildSettingsRoute />, { route: "/guild/settings/general" })

    expect(screen.queryByTestId("guild-settings-tabs")).not.toBeInTheDocument()
    expect(screen.getByTestId("guild-settings")).toBeInTheDocument()
  })
})

describe("GuildSettingsGeneral", () => {
  it("shows a caller who can manage members the Players card and the Guild API key", () => {
    outlet.guild = guild
    render(<GuildSettingsGeneral />)

    expect(screen.getByTestId("guild-players")).toBeInTheDocument()
    expect(screen.getByTestId("guild-api-key-card")).toBeInTheDocument()
  })

  it("leaves the Players card, and so its request, out for everyone else", () => {
    outlet.guild = {
      ...guild,
      callerClaimState: "pending",
      canManageMembers: false,
    }
    render(<GuildSettingsGeneral />)

    expect(screen.queryByTestId("guild-players")).toBeNull()
    expect(screen.getByTestId("guild-api-key-card")).toBeInTheDocument()
  })
})

describe("GuildSettingsRaid", () => {
  it("shows a confirmed Leader the Raid defaults and modifiers cards below Raid access", () => {
    outlet.guild = guild
    render(<GuildSettingsRaid />)

    const order = [
      ...screen
        .getByTestId("guild-settings-raid")
        .querySelectorAll("[data-testid]"),
    ].map((element) => element.getAttribute("data-testid"))
    expect(order).toEqual([
      "guild-raid-access",
      "guild-raid-defaults",
      "guild-raid-modifiers",
    ])
  })

  it.each(["Officer", "Member"] as const)(
    "shows a %s the Raid access card without the defaults and modifiers",
    (callerRole) => {
      outlet.guild = { ...guild, callerRole, canManageMembers: false }
      render(<GuildSettingsRaid />)

      expect(screen.getByTestId("guild-raid-access")).toBeInTheDocument()
      expect(screen.queryByTestId("guild-raid-defaults")).toBeNull()
      expect(screen.queryByTestId("guild-raid-modifiers")).toBeNull()
    }
  )
})

describe("GuildSettingsPersonal", () => {
  it("shows every linked member their Raid readiness switch", () => {
    outlet.guild = { ...guild, canManageMembers: false, callerRole: "Member" }
    render(<GuildSettingsPersonal />)

    expect(screen.getByTestId("guild-raid-readiness")).toBeInTheDocument()
  })
})
