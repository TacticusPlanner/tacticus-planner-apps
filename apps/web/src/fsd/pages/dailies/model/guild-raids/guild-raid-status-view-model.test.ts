import { describe, expect, it } from "vitest"

import { buildGuildRaidResourcesView } from "./guild-raid-status-view-model"

const NOW = new Date("2026-07-12T12:00:00.000Z").getTime()

describe("buildGuildRaidResourcesView", () => {
  it("is unavailable when the player has no synced Guild Raid token record", () => {
    expect(
      buildGuildRaidResourcesView({
        guildRaidTokens: null,
        observedAtMs: NOW,
        nowMs: NOW,
      })
    ).toEqual({ kind: "unavailable" })
  })

  it("is unavailable when the observation time is missing even if tokens are present", () => {
    expect(
      buildGuildRaidResourcesView({
        guildRaidTokens: {
          tokens: { current: 1, max: 5, nextTokenInSeconds: 100 },
          bombTokens: { current: 5, max: 5, nextTokenInSeconds: 0 },
        },
        observedAtMs: undefined,
        nowMs: NOW,
      })
    ).toEqual({ kind: "unavailable" })
  })

  it("maps both buckets independently, including a full bucket alongside a counting one", () => {
    const result = buildGuildRaidResourcesView({
      guildRaidTokens: {
        tokens: { current: 2, max: 5, nextTokenInSeconds: 300 },
        bombTokens: { current: 5, max: 5, nextTokenInSeconds: 0 },
      },
      observedAtMs: NOW,
      nowMs: NOW,
    })
    expect(result).toEqual({
      kind: "available",
      observedAtMs: NOW,
      tokens: {
        current: 2,
        max: 5,
        countdown: { kind: "pending", targetMs: NOW + 300_000 },
      },
      bombs: { current: 5, max: 5, countdown: { kind: "full" } },
    })
  })
})
