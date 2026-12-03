import { render, screen } from "@/test/render"
import { describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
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

  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },

  callerRaidAccess: "WholeGuild",
  members: [],
}

const renderNotice = (overrides: Partial<RegisteredGuild>) =>
  render(<GuildClaimNotice guild={{ ...guild, ...overrides }} />, {
    route: "/guild/members",
  })

describe("GuildClaimNotice", () => {
  it("tells a waiting Member that syncing can confirm them", () => {
    renderNotice({ callerClaimState: "pending" })

    const notice = screen.getByTestId("guild-claim-pending")
    expect(notice).toHaveTextContent("guild.claim.pending")
    expect(notice).toHaveTextContent("guild.claim.pendingMember")
  })

  it.each(["Leader", "CoLeader"] as const)(
    "tells a waiting %s when the key confirms them",
    (callerRole) => {
      renderNotice({
        callerClaimState: "pending",
        callerRole,
        canSynchronize: true,
      })

      expect(screen.getByTestId("guild-claim-pending")).toHaveTextContent(
        "guild.claim.pendingLeader"
      )
    }
  )

  it("tells a rejected caller to contact a leader", () => {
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
