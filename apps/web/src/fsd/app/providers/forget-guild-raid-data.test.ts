import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { forgetGuildRaidDataOnGuildChange } from "./forget-guild-raid-data"

const current = ["guild", "current"]
const summary = ["guild-raid-performance", "summary", "latest", "auto"]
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

  it("drops them when the guild is deleted", () => {
    const queryClient = setup()

    queryClient.setQueryData(current, { state: "unregistered" })

    expect(queryClient.getQueryData(summary)).toBeUndefined()
  })
})
