import { render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

const { outlet } = vi.hoisted(() => ({
  outlet: { guild: null as unknown },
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
  GuildRaidTokensCard: () => <div data-testid="guild-raid-tokens" />,
}))

vi.mock("@/features/guild-access", () => ({
  ConfirmWithGuildKeyCard: () => <div data-testid="guild-confirm-key-card" />,
  ReplaceGuildApiKeyCard: () => <div data-testid="guild-api-key-card" />,
}))

vi.mock("./guild.tutorial", () => ({ useGuildTutorial: vi.fn() }))

import {
  GuildSettingsGeneral,
  GuildSettingsPersonal,
  GuildSettingsRaid,
  GuildSettingsRoute,
  GuildSettingsTokens,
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
  confirmedLeaderMemberIds: [],

  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },

  callerRaidAccess: "WholeGuild",
  members: [],
}

describe("GuildSettingsRoute", () => {
  it("shows a confirmed leader the General, Raid, Tokens and Personal tabs with the URL's category selected", () => {
    outlet.guild = guild
    render(<GuildSettingsRoute />, { route: "/guild/settings/raid" })

    expect(
      screen.getAllByRole("tab").map((tab) => tab.getAttribute("data-testid"))
    ).toEqual([
      "guild-settings-tab-general",
      "guild-settings-tab-raid",
      "guild-settings-tab-tokens",
      "guild-settings-tab-personal",
    ])
    expect(screen.getByTestId("guild-settings-tab-raid")).toHaveAttribute(
      "aria-selected",
      "true"
    )
  })
})

describe("GuildSettingsRoute for a member", () => {
  it("leaves the Tokens tab out", () => {
    outlet.guild = { ...guild, callerRole: "Member", canManageMembers: false }
    render(<GuildSettingsRoute />, { route: "/guild/settings/general" })

    expect(
      screen.getAllByRole("tab").map((tab) => tab.getAttribute("data-testid"))
    ).toEqual([
      "guild-settings-tab-general",
      "guild-settings-tab-raid",
      "guild-settings-tab-personal",
    ])
  })
})

describe("GuildSettingsTokens", () => {
  it("shows a confirmed leader the Tokens card", () => {
    outlet.guild = guild
    render(<GuildSettingsTokens />, { route: "/guild/settings/tokens" })

    expect(screen.getByTestId("guild-raid-tokens")).toBeInTheDocument()
  })

  it("sends a member to General instead", () => {
    outlet.guild = { ...guild, callerRole: "Member", canManageMembers: false }
    render(<GuildSettingsTokens />, { route: "/guild/settings/tokens" })

    expect(screen.queryByTestId("guild-settings-tokens")).toBeNull()
    expect(screen.queryByTestId("guild-raid-tokens")).toBeNull()
  })
})

describe("GuildSettingsRoute pending claims", () => {
  it("counts the claims waiting on the General tab for a confirmed leader", () => {
    outlet.guild = { ...guild, pendingClaimCount: 2 }
    render(<GuildSettingsRoute />, { route: "/guild/settings/raid" })

    expect(screen.getByTestId("guild-settings-tab-general")).toContainElement(
      screen.getByTestId("guild-settings-pending-claims")
    )
    expect(
      screen.getByTestId("guild-settings-pending-claims")
    ).toHaveTextContent("2")
  })

  it("shows no count to a caller who can't manage members", () => {
    outlet.guild = { ...guild, canManageMembers: false, pendingClaimCount: 2 }
    render(<GuildSettingsRoute />, { route: "/guild/settings/raid" })

    expect(screen.queryByTestId("guild-settings-pending-claims")).toBeNull()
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

  it("offers a waiting Leader or Co-Leader to confirm themselves with a key, first", () => {
    outlet.guild = {
      ...guild,
      callerRole: "CoLeader",
      callerClaimState: "pending",
      canManageMembers: false,
    }
    render(<GuildSettingsGeneral />)

    const order = [
      ...screen
        .getByTestId("guild-settings-general")
        .querySelectorAll("[data-testid]"),
    ].map((element) => element.getAttribute("data-testid"))
    expect(order).toEqual([
      "guild-confirm-key-card",
      "guild-settings-api-key",
      "guild-api-key-card",
    ])
  })

  it.each([
    ["a confirmed leader", {}],
    [
      "a waiting Officer",
      {
        callerRole: "Officer",
        callerClaimState: "pending",
        canManageMembers: false,
      },
    ],
    [
      "a rejected Co-Leader",
      {
        callerRole: "CoLeader",
        callerClaimState: "rejected",
        canManageMembers: false,
      },
    ],
  ] as const)("offers no key confirmation to %s", (_, overrides) => {
    outlet.guild = { ...guild, ...overrides }
    render(<GuildSettingsGeneral />)

    expect(screen.queryByTestId("guild-confirm-key-card")).toBeNull()
  })
})

describe("GuildSettingsRaid", () => {
  it("shows a confirmed Leader the Raid defaults card below Raid access", () => {
    outlet.guild = guild
    render(<GuildSettingsRaid />)

    const order = [
      ...screen
        .getByTestId("guild-settings-raid")
        .querySelectorAll("[data-testid]"),
    ].map((element) => element.getAttribute("data-testid"))
    expect(order).toEqual(["guild-raid-access", "guild-raid-defaults"])
  })

  it.each(["Officer", "Member"] as const)(
    "shows a %s the Raid access card without the defaults",
    (callerRole) => {
      outlet.guild = { ...guild, callerRole, canManageMembers: false }
      render(<GuildSettingsRaid />)

      expect(screen.getByTestId("guild-raid-access")).toBeInTheDocument()
      expect(screen.queryByTestId("guild-raid-defaults")).toBeNull()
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
