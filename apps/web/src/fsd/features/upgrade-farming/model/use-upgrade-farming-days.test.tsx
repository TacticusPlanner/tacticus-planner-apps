import { beforeEach, describe, expect, it, vi } from "vitest"
import { globalValuesFixture } from "@workspace/game-catalog/testing"

import { renderHook, waitFor } from "@/test/render"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"

import { useUpgradeFarmingDays } from "./use-upgrade-farming-days"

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

describe("useUpgradeFarmingDays with Raidable only", () => {
  const upgrade = {
    id: "mat1",
    label: "Material One",
    rarity: "Common",
    stat: "health",
    crafted: false,
    recipe: [],
    farmLocations: [
      {
        battleId: "N2",
        guaranteed: true,
        numerator: null,
        denominator: null,
        effectiveRate: null,
        isMythic: false,
      },
    ],
  }
  const request = {
    unitId: "hero1",
    from: {
      unitId: "hero1",
      rank: "Stone1",
      progressionIndex: "Common:OneStar",
    },
    rankEnd: "Stone2",
  } as Parameters<
    Extract<
      ReturnType<typeof useUpgradeFarmingDays>,
      { status: "ready" }
    >["estimate"]
  >[0]

  beforeEach(async () => {
    await seedGameCatalog({
      characters: [
        {
          id: "hero1",
          name: "Hero One",
          faction: "f",
          alliance: "Xenos",
          initialRarity: "Common",
          shardLocations: [],
          rankUpUpgrades: [
            { rank: "Stone1", upgradeIds: new Array(6).fill("mat1") },
          ],
        },
      ],
      upgrades: [upgrade],
      "ascension-costs": [{ id: "Common:TwoStars", shards: 1, orbs: 0 }],
      "unlock-shard-costs": [{ id: "Common", shards: 3 }],
      shops: [{ id: "shop", offers: [] }],
      "onslaught-rewards": [
        { id: "Stone-1", sector: "Stone", tier: 1, regular: [], mythic: {} },
      ],
    })
  })

  const estimator = async () => {
    const { result } = renderHook(() => useUpgradeFarmingDays(), {
      auth: { authenticated: true },
    })
    await waitFor(() => expect(result.current.status).toBe("ready"))
    if (result.current.status !== "ready") throw new Error("not ready")
    return result.current.estimate
  }

  it("dates the upgrade while off, and leaves the unit out while on", async () => {
    api.preferences = []
    const off = await estimator()
    expect(off(request)?.days).toBe(1)
    expect(off.manualOnlyUnitIds.size).toBe(0)

    api.preferences = ["PlanRaidableOnly"]
    const on = await estimator()
    expect(on(request)).toBeNull()
    expect([...on.manualOnlyUnitIds]).toEqual(["hero1"])
  })
})
