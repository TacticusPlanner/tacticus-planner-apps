import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/auth", () => ({
  acquireAccessToken: () => Promise.resolve("access-token"),
}))
vi.mock("@/shared/config", () => ({
  getRequiredEnvironmentValue: () => "https://api.example",
}))

import { lastRequest } from "@/test/last-request"

import { defaultPlanningSettings } from "../model/types"
import {
  getPlanningSettings,
  updatePlanningSettings,
} from "./planning-settings.api"

const respond = (body: unknown) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
    )

describe("planning settings API", () => {
  beforeEach(() => vi.restoreAllMocks())

  it("reads the settings", async () => {
    const settings = {
      dailyEnergy: 378,
      xpBookRarity: "Epic",
      revision: 2,
      guildRaidTokens: { colourBy: "Gradient", fullSpendAt: 25, warnBelow: 20 },
    }
    const fetch = respond(settings)

    // A saved Tokens view is read as it is, not replaced by the default.
    expect(await getPlanningSettings()).toEqual(settings)
    expect((await lastRequest(fetch)).url).toBe(
      "https://api.example/api/v1/settings"
    )
  })

  it("reads the default Tokens view from an API that predates it", async () => {
    respond({ dailyEnergy: 288, xpBookRarity: "Legendary", revision: 1 })

    expect((await getPlanningSettings()).guildRaidTokens).toEqual({
      colourBy: "Thresholds",
      fullSpendAt: null,
      warnBelow: null,
    })
  })

  it("keeps the default Tokens view after a save to an API that predates it", async () => {
    respond({ dailyEnergy: 378, xpBookRarity: "Legendary", revision: 2 })

    const saved = await updatePlanningSettings(defaultPlanningSettings)

    expect(saved).toMatchObject({
      revision: 2,
      guildRaidTokens: defaultPlanningSettings.guildRaidTokens,
    })
  })

  it("writes the settings", async () => {
    const settings = {
      dailyEnergy: 288,
      xpBookRarity: "Epic" as const,
      preferences: ["LegendaryEventSkipDailyAds" as const],
      revision: 1,
      legendaryEventTileHidden: ["Name" as const],
      guildRaidTokens: {
        colourBy: "Gradient" as const,
        fullSpendAt: 25,
        warnBelow: 20,
      },
    }
    const fetch = respond({ ...settings, revision: 2 })

    expect(await updatePlanningSettings(settings)).toEqual({
      ...settings,
      revision: 2,
    })
    expect(await lastRequest(fetch)).toMatchObject({
      method: "PUT",
      url: "https://api.example/api/v1/settings",
      body: settings,
    })
  })
})
