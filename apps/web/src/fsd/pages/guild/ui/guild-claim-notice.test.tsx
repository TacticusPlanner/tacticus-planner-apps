import { render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
  }),
}))

import { GuildClaimNotice } from "./guild-claim-notice"

const guild: RegisteredGuild = {
  guildId: "guild-1",
  tacticusGuildId: "tacticus-guild-1",
  tag: "TAG",
  name: "My Guild",
  level: 5,
  lastSyncSucceededAt: "2026-09-11T10:00:00.000Z",
  callerRole: "Member",
  canSynchronize: false,
  callerClaimState: "verified",
  canManageMembers: false,
  pendingClaimCount: 0,
  confirmedLeaderMemberIds: [],

  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },

  callerRaidAccess: "WholeGuild",
  members: [
    {
      guildMemberId: "member-leader",
      maskedTacticusUserId: "••••1111",
      linkedPlayerName: "Bob",
      isLinked: true,
      role: "Leader",
      level: 50,
      lastActiveInGameOn: null,
      lastActiveInPlannerOn: null,
      displayLabel: "Bob",
      assignedName: null,
    },
    {
      guildMemberId: "member-co-leader",
      maskedTacticusUserId: "••••2222",
      linkedPlayerName: null,
      isLinked: true,
      role: "CoLeader",
      level: 40,
      lastActiveInGameOn: null,
      lastActiveInPlannerOn: null,
      displayLabel: "Alice",
      assignedName: "Alice",
    },
  ],
}

const confirmed = {
  confirmedLeaderMemberIds: ["member-leader", "member-co-leader"],
}

const renderNotice = (overrides: Partial<RegisteredGuild>) =>
  render(<GuildClaimNotice guild={{ ...guild, ...overrides }} />, {
    route: "/guild/members",
  })

describe("GuildClaimNotice", () => {
  it("tells a waiting Member who can confirm them and that syncing can too", () => {
    renderNotice({ callerClaimState: "pending", ...confirmed })

    const notice = screen.getByTestId("guild-claim-pending")
    expect(notice).toHaveTextContent("guild.claim.pending")
    expect(notice).toHaveTextContent(
      'guild.claim.askLeaders {"names":"Bob or Alice"}'
    )
    expect(notice).toHaveTextContent("guild.claim.pendingMember")
  })

  it.each(["Leader", "CoLeader"] as const)(
    "tells a waiting %s which confirmed leaders can confirm them",
    (callerRole) => {
      renderNotice({
        callerClaimState: "pending",
        callerRole,
        canSynchronize: true,
        confirmedLeaderMemberIds: ["member-leader"],
      })

      const notice = screen.getByTestId("guild-claim-pending")
      expect(notice).toHaveTextContent('guild.claim.askLeaders {"names":"Bob"}')
      expect(notice).not.toHaveTextContent("guild.claim.pendingMember")
      expect(notice).not.toHaveTextContent("guild.claim.noConfirmedLeader")
      expect(
        screen.getByTestId("guild-claim-confirm-with-key")
      ).toHaveTextContent("guild.claim.orConfirmWithKey")
      expect(
        screen.getByRole("link", { name: "guild.claim.openSettings" })
      ).toHaveAttribute("href", "/guild/settings/general")
    }
  )

  it("tells a waiting leader of a guild without a confirmed leader that the key confirms them", () => {
    renderNotice({
      callerClaimState: "pending",
      callerRole: "CoLeader",
      canSynchronize: true,
    })

    expect(screen.getByTestId("guild-claim-pending")).toHaveTextContent(
      "guild.claim.noConfirmedLeader"
    )
    expect(
      screen.getByRole("link", { name: "guild.claim.openSettings" })
    ).toHaveAttribute("href", "/guild/settings/general")
  })

  it("tells a waiting Member of a guild without a confirmed leader how the first one is confirmed", () => {
    renderNotice({ callerClaimState: "pending" })

    const notice = screen.getByTestId("guild-claim-pending")
    expect(notice).toHaveTextContent("guild.claim.noConfirmedLeaderMember")
    expect(notice).toHaveTextContent("guild.claim.pendingMember")
    expect(screen.queryByTestId("guild-claim-confirm-with-key")).toBeNull()
  })

  it("tells a rejected caller which leaders to ask", () => {
    renderNotice({ callerClaimState: "rejected", ...confirmed })

    expect(screen.getByTestId("guild-claim-rejected")).toHaveTextContent(
      'guild.claim.rejectedAskLeaders {"names":"Bob or Alice"}'
    )
  })

  it("tells a rejected caller to contact a leader when none is confirmed", () => {
    renderNotice({ callerClaimState: "rejected" })

    expect(screen.getByTestId("guild-claim-rejected")).toHaveTextContent(
      "guild.claim.rejected"
    )
  })

  it("shows a verified leader how many claims wait, with a link to Settings", () => {
    renderNotice({
      callerRole: "Leader",
      canManageMembers: true,
      pendingClaimCount: 3,
    })

    expect(screen.getByTestId("guild-claims-waiting")).toHaveTextContent(
      'guild.claim.waiting {"count":3}'
    )
    expect(
      screen.getByRole("link", { name: "guild.claim.review" })
    ).toHaveAttribute("href", "/guild/settings/general")
  })

  it("shows nothing to a verified caller with nothing waiting", () => {
    const { container } = renderNotice({
      callerRole: "Leader",
      canManageMembers: true,
    })

    expect(container).toBeEmptyDOMElement()
  })
})
