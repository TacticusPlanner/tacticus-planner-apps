import { beforeEach, describe, expect, it, vi } from "vitest"
import { rankIndex } from "@workspace/game-domain"
import { globalValuesFixture } from "@workspace/game-catalog/testing"

import { compareCodeUnits } from "@/shared/lib"
import { renderHook, waitFor } from "@/test/render"
import { seedGameCatalog, seedPlayerData } from "@/test/seed"

import type { HseRaidRule } from "./home-screen-event-rules"
import { useDailyRaids } from "./use-daily-raids"
import { useHomeScreenEventLocations } from "./use-home-screen-event-locations"

const { api, goal } = vi.hoisted(() => ({
  api: { preferences: [] as string[], projects: [] as unknown[] },
  goal: {
    goalId: "g1",
    status: "Active",
    goalType: "Rank",
    entityType: "Character",
    entityId: "ultraCato",
    globalPriority: 1,
    projectIds: ["event"],
    config: {} as Record<string, unknown>,
  },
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
        : call.path === "/api/v1/projects"
          ? { projects: api.projects }
          : { battles: [], progress: [], revision: 1 }
    ),
  }
})
vi.mock("@/entities/player-data-override", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/entities/player-data-override")>()),
  onslaughtProgressQueries: {
    current: () => ({
      queryKey: ["onslaught"],
      queryFn: async () => ({ revision: 1 }),
    }),
  },
}))
vi.mock("./use-scoped-goal-plan", () => ({
  useScopedGoalPlan: () => ({
    entries: [{ goal }],
    loading: false,
    isError: false,
  }),
}))

const battle = (id: string, battleIndex: number) => ({
  id,
  campaignGroupId: "elite2",
  type: "Elite",
  challenge: false,
  nodeNumber: battleIndex + 1,
  battleIndex,
  energyCost: 10,
  dailyAttempts: 6,
  rawEnemyTypes: [],
  enemies: [],
  detailedEnemyTypes: [{ id: "ork", count: 5 }],
  enemiesFactions: [],
  enemiesAlliances: [],
  alliesFactions: [],
  rewards: {
    guaranteed: [],
    potential: [{ id: "mat1", effectiveRate: 0.428 }],
  },
})
const drop = (battleId: string) => ({
  battleId,
  guaranteed: true,
  numerator: null,
  denominator: null,
  effectiveRate: null,
  isMythic: false,
})

// N1 is beaten; N2 is the frontier, so it must be fought by hand. Both drop the goal's material.
beforeEach(async () => {
  goal.config = {
    farmingStrategy: "TotalUpgrades",
    rank: {
      start: rankIndex("Stone1"),
      startPointFive: false,
      startAppliedUpgrades: 0,
      end: rankIndex("Stone2"),
      endPointFive: false,
      endAppliedUpgrades: 0,
    },
  }
  await seedPlayerData({
    characters: [],
    mows: [],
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
    "onslaught-rewards": [
      { id: "Stone-1", sector: "Stone", tier: 1, regular: [], mythic: {} },
    ],
    "campaign-battles": [battle("N1", 0), battle("N2", 1), battle("N3", 2)],
    "campaign-definitions": [],
    npcs: [{ id: "ork", factionId: "Orks", alliance: "Xenos", traits: [] }],
    mows: [],
    shops: [],
    "ascension-costs": [],
    "unlock-shard-costs": [],
    characters: [
      {
        id: "ultraCato",
        name: "Cato",
        faction: "Ultramarines",
        alliance: "Imperial",
        initialRarity: "Common",
        shardLocations: [],
        rankUpUpgrades: [
          { rank: "Stone1", upgradeIds: new Array(20).fill("mat1") },
        ],
      },
    ],
    upgrades: [
      {
        id: "mat1",
        label: "Material One",
        rarity: "Common",
        stat: "health",
        crafted: false,
        recipe: [],
        farmLocations: [drop("N2"), drop("N1")],
      },
    ],
  })
})

async function plan() {
  const { result } = renderHook(() => useDailyRaids(), {
    auth: { authenticated: true },
  })
  await waitFor(() => expect(result.current.status).toBe("ready"))
  if (result.current.status !== "ready") throw new Error("not ready")
  const battles = (entries: readonly { battleId: string }[]) =>
    [...new Set(entries.map((entry) => entry.battleId))].toSorted(
      compareCodeUnits
    )
  return {
    today: battles(result.current.today.entries),
    schedule: battles(result.current.planDays.flatMap((day) => day.entries)),
    reached: [...result.current.eligibleBattleIds],
  }
}

describe("Raidable only in the raid plan (Today, Schedule, Home)", () => {
  it("raids the manual battle too while the setting is off", async () => {
    api.preferences = []
    expect(await plan()).toMatchObject({
      today: ["N1", "N2"],
      schedule: ["N1", "N2"],
    })
  })

  it("raids only the raidable battle while it is on, and keeps the other as reached", async () => {
    api.preferences = ["PlanRaidableOnly"]
    expect(await plan()).toEqual({
      today: ["N1"],
      schedule: ["N1"],
      reached: ["N1", "N2"],
    })
  })
})

describe("Raid order of the account, a project and the visit's chip", () => {
  // Combined is one list; the plan's only goal is in the project.
  const combined = async (
    account: "ByPriority" | "Combined",
    project: "Account" | "ByPriority" | "Combined",
    chipOn = false
  ) => {
    api.preferences = account === "Combined" ? ["PlanCombineGoals"] : []
    api.projects = [
      {
        projectId: "event",
        name: "Event",
        color: null,
        status: "Active",
        isDefault: false,
        raidOrder: project,
      },
    ]
    const quickFilters = {
      fewerRaids: false,
      raidableOnly: false,
      combineGoals: account !== "Combined",
    }
    const { result, unmount } = renderHook(
      () => useDailyRaids(undefined, chipOn ? { quickFilters } : undefined),
      { auth: { authenticated: true } }
    )
    await waitFor(() => expect(result.current.status).toBe("ready"))
    if (result.current.status !== "ready") throw new Error("not ready")
    const value = result.current.combineGoals
    unmount()
    return value
  }

  it("farms a project in its own order, whatever the account's is", async () => {
    expect(await combined("ByPriority", "Account")).toBe(false)
    expect(await combined("ByPriority", "Combined")).toBe(true)
    expect(await combined("Combined", "ByPriority")).toBe(false)
  })

  it("plans the project the chip's way for the visit", async () => {
    expect(await combined("ByPriority", "ByPriority", true)).toBe(true)
    expect(await combined("Combined", "Combined", true)).toBe(false)
  })
})

describe("Raidable only in the HSE list that ignores goals", () => {
  const rule: HseRaidRule = {
    trackers: [
      {
        kind: "KillUnits",
        points: 1,
        pointsByRarity: null,
        gameModes: null,
        enemy: null,
      } as unknown as HseRaidRule["trackers"][number],
    ],
  }
  const locations = async () => {
    const { result } = renderHook(() => useHomeScreenEventLocations(rule), {
      auth: { authenticated: true },
    })
    await waitFor(() => expect(result.current.status).toBe("ready"))
    if (result.current.status !== "ready") throw new Error("not ready")
    return result.current.locations
      .map((l) => l.battleId)
      .toSorted(compareCodeUnits)
  }

  it("lists the manual battle only while the setting is off", async () => {
    api.preferences = []
    expect(await locations()).toEqual(["N1", "N2"])
    api.preferences = ["PlanRaidableOnly"]
    expect(await locations()).toEqual(["N1"])
  })
})
