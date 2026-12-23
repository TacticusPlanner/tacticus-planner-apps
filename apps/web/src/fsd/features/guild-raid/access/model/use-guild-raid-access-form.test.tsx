import { act, renderHook, waitFor } from "@/test/render"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { RegisteredGuild } from "@/entities/guild"

const { api } = vi.hoisted(() => ({
  api: { setAccess: vi.fn(), revision: 4 },
}))

vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) => {
      if (call.method === "PUT" && call.path === "/api/v1/guild/raid-access")
        return api.setAccess(call.body)
      if (call.method === "GET" && call.path === "/api/v1/guild/raid/settings")
        return { revision: api.revision }
      throw new Error(`Unexpected call ${call.method} ${call.path}`)
    }),
  }
})

import { ApiError } from "@/shared/api"

import { useGuildRaidAccessForm } from "./use-guild-raid-access-form"

const guild: RegisteredGuild = {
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

function setup() {
  const onGuildUpdated = vi.fn()
  const hook = renderHook(() => useGuildRaidAccessForm(guild, onGuildUpdated))
  return { ...hook, onGuildUpdated }
}

describe("useGuildRaidAccessForm", () => {
  beforeEach(() => {
    api.setAccess.mockReset()
    api.revision = 4
  })

  it("saves a choice at once with both levels and hands the stored ones to the guild", async () => {
    api.setAccess.mockResolvedValue({
      raidAccess: { officer: "Own", member: "OwnAndAggregates" },
      callerRaidAccess: "WholeGuild",
      revision: 5,
    })
    const { result, onGuildUpdated } = setup()

    act(() => result.current.choose("officer", "Own"))

    expect(result.current.levels.officer).toBe("Own")
    await waitFor(() =>
      expect(api.setAccess).toHaveBeenCalledWith({
        officer: "Own",
        member: "OwnAndAggregates",
        revision: 4,
      })
    )
    await waitFor(() =>
      expect(onGuildUpdated).toHaveBeenCalledWith({
        ...guild,
        raidAccess: { officer: "Own", member: "OwnAndAggregates" },
      })
    )
  })

  it("saves nothing when the choice is the stored level", () => {
    const { result } = setup()

    act(() => result.current.choose("member", "OwnAndAggregates"))

    expect(api.setAccess).not.toHaveBeenCalled()
  })

  it("asks before opening the whole guild to Members, and saves only once confirmed", async () => {
    api.setAccess.mockResolvedValue({
      raidAccess: { officer: "WholeGuild", member: "WholeGuild" },
      callerRaidAccess: "WholeGuild",
      revision: 5,
    })
    const { result } = setup()

    act(() => result.current.choose("member", "WholeGuild"))
    expect(result.current.confirming).toBe(true)
    expect(api.setAccess).not.toHaveBeenCalled()

    act(() => result.current.confirm())
    expect(result.current.confirming).toBe(false)
    await waitFor(() =>
      expect(api.setAccess).toHaveBeenCalledWith({
        officer: "WholeGuild",
        member: "WholeGuild",
        revision: 4,
      })
    )
    await waitFor(() => expect(result.current.pending).toBe(false))
  })

  it("cancelling the confirmation keeps the previous level and saves nothing", () => {
    const { result } = setup()

    act(() => result.current.choose("member", "WholeGuild"))
    act(() => result.current.cancel())

    expect(result.current.confirming).toBe(false)
    expect(result.current.levels.member).toBe("OwnAndAggregates")
    expect(api.setAccess).not.toHaveBeenCalled()
  })

  it("puts the previous level back and reports a failed save", async () => {
    api.setAccess.mockRejectedValue(new ApiError(500, "down"))
    const { result, onGuildUpdated } = setup()

    act(() => result.current.choose("officer", "None"))

    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.levels.officer).toBe("WholeGuild")
    expect(onGuildUpdated).not.toHaveBeenCalled()
  })

  it("reports a conflict and reads the settings again when another leader saved first", async () => {
    api.setAccess.mockRejectedValue(
      new ApiError(409, "changed", { issueCode: "concurrency" })
    )
    const { result, queryClient } = setup()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    act(() => result.current.choose("officer", "Own"))

    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.levels.officer).toBe("WholeGuild")
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["guild-raid-settings", "settings"],
    })
  })

  it("refreshes the guild instead of reporting an error when the caller is no longer a confirmed leader", async () => {
    api.setAccess.mockRejectedValue(
      new ApiError(403, "not confirmed", {
        issueCode: "guildVerificationRequired",
      })
    )
    const { result, queryClient } = setup()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    act(() => result.current.choose("officer", "Own"))

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["guild", "current"],
      })
    )
    expect(result.current.failed).toBe(false)
  })
})
