import { describe, expect, it } from "vitest"

import type { GuildPlayer, GuildPlayerClaim } from "@/entities/guild"

import {
  isDuplicateName,
  needsSecondLeader,
  toRow,
  toRows,
} from "./guild-player-rows"

function claim(overrides: Partial<GuildPlayerClaim> = {}): GuildPlayerClaim {
  return {
    profileClaimId: "claim-1",
    state: "pending",
    method: null,
    tacticusName: "Bob",
    nameMatch: "noAssignedName",
    isCaller: false,
    canReject: true,
    ...overrides,
  }
}

function player(
  overrides: Partial<GuildPlayer> = {},
  memberClaim: GuildPlayerClaim | null = claim(),
  role: "Leader" | "CoLeader" | "Officer" | "Member" = "Member"
): GuildPlayer {
  return {
    playerId: "player-1",
    maskedTacticusUserId: "••••••••3bc4",
    assignedName: null,
    lastHitAt: null,
    member: { guildMemberId: "member-1", role, level: 40, claim: memberClaim },
    ...overrides,
  }
}

describe("toRow", () => {
  it("shows a member without a Planner account", () => {
    const row = toRow(player({}, null))
    expect(row).toMatchObject({
      status: "noAccount",
      label: "••••••••3bc4",
      canConfirm: false,
      canReject: false,
      reference: null,
    })
  })

  it("labels a player by the assigned name, then the synced name, then the masked id", () => {
    expect(toRow(player({ assignedName: "Dark" })).label).toBe("Dark")
    expect(toRow(player()).label).toBe("Bob")
    expect(toRow(player({}, claim({ tacticusName: null }))).label).toBe(
      "••••••••3bc4"
    )
  })

  it("never labels a player by a rejected claimant's name", () => {
    expect(toRow(player({}, claim({ state: "rejected" }))).label).toBe(
      "••••••••3bc4"
    )
  })

  it("treats a player without a membership as former", () => {
    const row = toRow(
      player({ member: null, lastHitAt: "2026-11-01T00:00:00Z" })
    )
    expect(row).toMatchObject({
      status: "former",
      role: null,
      canConfirm: false,
    })
  })

  it("keeps an unknown player, with no masked id, unlabelled", () => {
    expect(
      toRow(player({ member: null, maskedTacticusUserId: null })).label
    ).toBeNull()
  })

  it.each([
    ["noAssignedName", "Bob", "Member", "setsName", null],
    ["noAssignedName", null, "Member", "unknownUntilSync", null],
    ["noTacticusName", null, "Member", "unknownUntilSync", null],
    ["matches", "Dark", "CoLeader", "namesMatch", null],
    ["differs", "Bob", "Member", null, "differs"],
    ["duplicate", "Bob", "Member", null, "duplicate"],
  ] as const)(
    "explains a pending %s claim (%s, %s)",
    (nameMatch, tacticusName, role, hint, warning) => {
      const row = toRow(player({}, claim({ nameMatch, tacticusName }), role))
      expect(row.hint).toBe(hint)
      expect(row.warning).toBe(warning)
      expect(row.confirmAsks).toBe(warning !== null)
    }
  )

  it("offers confirm on a rejected claim and nothing on a verified one", () => {
    expect(toRow(player({}, claim({ state: "rejected" }))).canConfirm).toBe(
      true
    )
    const verified = toRow(
      player(
        {},
        claim({ state: "verified", method: "nameMatch", nameMatch: "matches" })
      )
    )
    expect(verified).toMatchObject({
      canConfirm: false,
      warning: null,
      hint: null,
    })
  })

  it("never offers a decision on the caller's own claim", () => {
    const row = toRow(player({}, claim({ isCaller: true, canReject: false })))
    expect(row).toMatchObject({
      canConfirm: false,
      canReject: false,
      inConfirmAll: false,
    })
  })

  it("puts only pending claims without an assigned name into Confirm all", () => {
    expect(toRow(player()).inConfirmAll).toBe(true)
    expect(
      toRow(player({}, claim({ nameMatch: "differs" }))).inConfirmAll
    ).toBe(false)
    expect(toRow(player({}, claim({ state: "rejected" }))).inConfirmAll).toBe(
      false
    )
  })
})

describe("toRows", () => {
  it("splits current members from former players, keeping order", () => {
    const { current, former } = toRows([
      player({ playerId: "a" }),
      player({ playerId: "b", member: null }),
      player({ playerId: "c" }),
    ])
    expect(current.map((row) => row.playerId)).toEqual(["a", "c"])
    expect(former.map((row) => row.playerId)).toEqual(["b"])
  })
})

describe("isDuplicateName", () => {
  const { current } = toRows([
    player({ playerId: "a", assignedName: "Dark" }),
    player({ playerId: "b" }),
    player({ playerId: "c", assignedName: "Former", member: null }),
  ])

  it("matches another current member ignoring case and spaces", () => {
    expect(isDuplicateName(current, "b", " dark ")).toBe(true)
  })

  it("ignores the player itself, former players and blank names", () => {
    expect(isDuplicateName(current, "a", "Dark")).toBe(false)
    expect(isDuplicateName(current, "b", "Former")).toBe(false)
    expect(isDuplicateName(current, "b", "  ")).toBe(false)
  })
})

describe("needsSecondLeader", () => {
  it("is true while the caller is the only verified leader", () => {
    const own = player(
      { playerId: "own" },
      claim({ state: "verified", isCaller: true }),
      "Leader"
    )
    const pendingCoLeader = player({ playerId: "co" }, claim(), "CoLeader")
    expect(needsSecondLeader(toRows([own, pendingCoLeader]).current)).toBe(true)

    const verifiedCoLeader = player(
      { playerId: "co" },
      claim({ state: "verified" }),
      "CoLeader"
    )
    expect(needsSecondLeader(toRows([own, verifiedCoLeader]).current)).toBe(
      false
    )
  })
})
