import { describe, expect, it } from "vitest"

import type { RegisteredGuild } from "../api/guild.api"
import { canConfirmWithKey } from "./can-confirm-with-key"

const guild = (
  callerRole: RegisteredGuild["callerRole"],
  callerClaimState: RegisteredGuild["callerClaimState"]
) => ({ callerRole, callerClaimState }) as RegisteredGuild

describe("canConfirmWithKey", () => {
  it.each([
    ["Leader", "pending", true],
    ["CoLeader", "pending", true],
    ["Officer", "pending", false],
    ["Member", "pending", false],
    ["CoLeader", "rejected", false],
    ["CoLeader", "verified", false],
  ] as const)("%s with a %s claim: %s", (role, state, expected) => {
    expect(canConfirmWithKey(guild(role, state))).toBe(expected)
  })
})
