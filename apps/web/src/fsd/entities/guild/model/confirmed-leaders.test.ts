import { describe, expect, it } from "vitest"

import type { GuildMemberSummary, RegisteredGuild } from "../api/guild.api"

import { confirmedLeaderNames, confirmedLeadersOf } from "./confirmed-leaders"

const member = (
  guildMemberId: string,
  displayLabel: string,
  role: GuildMemberSummary["role"]
): GuildMemberSummary => ({
  guildMemberId,
  maskedTacticusUserId: "••••1234",
  linkedPlayerName: displayLabel,
  isLinked: true,
  role,
  level: 10,
  lastActiveInGameOn: null,
  lastActiveInPlannerOn: null,
  displayLabel,
  assignedName: null,
})

const guild = (confirmedLeaderMemberIds: string[]): RegisteredGuild => ({
  guildId: "guild-1",
  tacticusGuildId: "tacticus-guild-1",
  tag: "TAG",
  name: "My Guild",
  level: 5,
  lastSyncSucceededAt: null,
  callerRole: "CoLeader",
  canSynchronize: true,
  callerClaimState: "pending",
  canManageMembers: false,
  pendingClaimCount: 0,
  raidAccess: { officer: "WholeGuild", member: "OwnAndAggregates" },
  callerRaidAccess: "WholeGuild",
  members: [
    member("m-1", "Bob", "Leader"),
    member("m-2", "Alice", "CoLeader"),
    member("m-3", "Carol", "CoLeader"),
  ],
  confirmedLeaderMemberIds,
})

describe("confirmedLeadersOf", () => {
  it("resolves the ids to members in the order served and skips unknown ids", () => {
    expect(
      confirmedLeadersOf(guild(["m-2", "gone", "m-1"])).map(
        (leader) => leader.displayLabel
      )
    ).toEqual(["Alice", "Bob"])
  })
})

describe("confirmedLeaderNames", () => {
  it("joins the names with 'or' in the app language", () => {
    expect(confirmedLeaderNames(guild(["m-1", "m-2"]), "en")).toBe(
      "Bob or Alice"
    )
    expect(confirmedLeaderNames(guild(["m-1", "m-2"]), "de")).toBe(
      "Bob oder Alice"
    )
  })

  it("is null while no leader is confirmed", () => {
    expect(confirmedLeaderNames(guild([]), "en")).toBeNull()
  })
})
