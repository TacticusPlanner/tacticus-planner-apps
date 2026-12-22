import { beforeEach, describe, expect, it, vi } from "vitest"
import { globalValuesFixture } from "@workspace/game-catalog/testing"

import { renderHook, waitFor } from "@/test/render"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"

import { useGoalCatalog } from "./use-goal-catalog"

const { api } = vi.hoisted(() => ({
  api: { preferences: [] as string[] },
}))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient((call) =>
      call.path === "/api/v1/settings"
        ? {
            dailyEnergy: 288,
            xpBookRarity: "Legendary",
            preferences: api.preferences,
            revision: 1,
          }
        : { battles: [], progress: [], revision: 1 }
    ),
  }
})

const battle = (id: string, battleIndex: number) => ({
  id,
  campaignGroupId: "elite2",
  type: "Elite",
  challenge: false,
  nodeNumber: battleIndex + 1,
  battleIndex,
  energyCost: 10,
  dailyAttempts: 6,
  rewards: { guaranteed: [], potential: [] },
})

// N1 is beaten; N2 is the frontier, so it must be fought by hand.
beforeEach(async () => {
  await seedPlayerData({
    characters: [],
    "inventory-shards": [],
    "inventory-upgrades": [],
    "live-progress": { battleAttempts: [], activeCampaignEventId: null },
    "campaign-events-progress": [],
    "campaign-progress": [
      {
        tacticusCampaignId: "elite2",
        type: "Elite",
        highestCompletedBattleIndex: 1,
      },
    ],
  })
  await seedGameCatalog({
    "global-values": [globalValuesFixture],
    "campaign-battles": [battle("N1", 0), battle("N2", 1), battle("N3", 2)],
    "campaign-definitions": [],
  })
})

const farmable = async () => {
  const { result } = renderHook(() => useGoalCatalog(), {
    auth: { authenticated: true },
  })
  await waitFor(() => expect(result.current.battlesReady).toBe(true))
  return [...result.current.battlesById].map(([id, { manual }]) => [id, manual])
}

describe("Raidable only in the goals catalog", () => {
  it("keeps the manual battle, marked, while off and leaves it out while on", async () => {
    api.preferences = []
    expect(await farmable()).toEqual([
      ["N1", undefined],
      ["N2", true],
    ])
    api.preferences = ["PlanRaidableOnly"]
    expect(await farmable()).toEqual([["N1", undefined]])
  })
})
