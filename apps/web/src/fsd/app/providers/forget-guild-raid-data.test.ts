import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import {
  guildRaidStatusRefreshKey,
  raidStatusGuild,
  refreshedRecently,
  storeRefreshedStatus,
} from "@/entities/guild-raid-status"
import { forgetGuildRaidDataOnGuildChange } from "./forget-guild-raid-data"

const current = ["guild", "current"]
const summary = ["guild-raid-performance", "summary", "latest", "auto"]
const status = ["guild-raid-status", "current"]
const settings = ["guild-raid-settings", "settings"]

function registered(guildId: string) {
  return { state: "registered", guild: { guildId } }
}

function setup() {
  const queryClient = new QueryClient()
  forgetGuildRaidDataOnGuildChange(queryClient)
  queryClient.setQueryData(current, registered("guild-a"))
  queryClient.setQueryData(summary, { season: 114 })
  queryClient.setQueryData(settings, { revision: 3 })
  queryClient.setQueryData(status, { kind: "neverObserved" })
  return queryClient
}

describe("forgetGuildRaidDataOnGuildChange", () => {
  it("keeps the Guild Raid reads while the guild stays the same", () => {
    const queryClient = setup()

    queryClient.setQueryData(current, registered("guild-a"))

    expect(queryClient.getQueryData(summary)).toEqual({ season: 114 })
    expect(queryClient.getQueryData(settings)).toEqual({ revision: 3 })
  })

  it("drops them when another guild becomes the caller's", () => {
    const queryClient = setup()

    queryClient.setQueryData(current, registered("guild-b"))

    expect(queryClient.getQueryData(summary)).toBeUndefined()
    expect(queryClient.getQueryData(settings)).toBeUndefined()
  })

  it("drops the raid status too, and one a refresh for the former guild still brings", async () => {
    const queryClient = setup()
    const refreshed = { state: "noActiveSeason" } as never
    const former = raidStatusGuild(queryClient)

    queryClient.setQueryData(current, registered("guild-b"))
    await storeRefreshedStatus(queryClient, refreshed, former)
    expect(queryClient.getQueryData(status)).toBeUndefined()

    await storeRefreshedStatus(
      queryClient,
      refreshed,
      raidStatusGuild(queryClient)
    )
    expect(queryClient.getQueryData(status)).toEqual({
      kind: "observed",
      status: refreshed,
    })
  })

  it("lets the next guild refresh at once, whatever the former one asked for", async () => {
    const queryClient = setup()
    await queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationKey: guildRaidStatusRefreshKey,
        mutationFn: async () => null,
      })
      .execute(undefined)
    queryClient.setQueryData(current, registered("guild-a"))
    expect(refreshedRecently(queryClient)).toBe(true)

    queryClient.setQueryData(current, registered("guild-b"))
    expect(refreshedRecently(queryClient)).toBe(false)
  })

  it("drops them when the guild is deleted", () => {
    const queryClient = setup()

    queryClient.setQueryData(current, { state: "unregistered" })

    expect(queryClient.getQueryData(summary)).toBeUndefined()
  })
})
