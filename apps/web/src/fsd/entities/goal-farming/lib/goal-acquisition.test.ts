import { describe, expect, it } from "vitest"
import type {
  GameCatalogShop,
  OnslaughtRewardStorageModel,
} from "@workspace/game-catalog"
import { Rarity } from "@workspace/game-domain"
import type { UpgradeId } from "@workspace/game-domain"

import type { GoalDetail } from "@/entities/goal/@x/goal-farming"
import type { OnslaughtProgress } from "@/entities/player-data-override/@x/goal-farming"

import {
  computeGoalAcquisition,
  pendingUnlockOf,
  unlockGoalIdsByUnit,
} from "./goal-acquisition"
import { NO_CAMPAIGN_NODES } from "./estimate-blocked"
import type { MythicMaterialCatalog, PendingUnlock } from "./goal-acquisition"

// Venerable Battle Mark has no recipe (shop-only); the Legendary material is farmable.
const upgradesById: MythicMaterialCatalog = new Map([
  ["upgHpM004" as UpgradeId, { rarity: Rarity.Mythic, recipe: [] }],
  ["upgDmgL202" as UpgradeId, { rarity: Rarity.Legendary, recipe: [] }],
])

// Venerable Battle Mark as the real Guild shop serves it: guaranteed on TUE, 1 of 4 on SAT/SUN.
const guild = {
  id: "guild",
  displayLocation: "guildMerchant",
  refreshWithAdWatch: true,
  allowedRefreshesPerDay: 1,
  slots: [
    {
      variants: (
        [
          ["upgHpM001", "WED"],
          ["upgHpM002", "THU"],
          ["upgHpM003", "FRI"],
          ["upgHpM004", "TUE"],
        ] as const
      ).map(([id, day]) => ({
        reward: { type: id, qty: 1 },
        days: [day, "SAT", "SUN"],
        cost: { currency: "guildCredits", amount: 900 },
        maxPurchasesPerDay: 2,
        weight: 1,
      })),
    },
  ],
} as unknown as GameCatalogShop

// 2026-10-05 is a Monday (UTC).
const monday = new Date(Date.UTC(2026, 9, 5))

function goal(
  goalType: string,
  entityType: string,
  acquisitionSources: GoalDetail["config"]["acquisitionSources"]
): GoalDetail {
  return {
    goalId: "goal-1",
    goalType,
    entityType,
    entityId: "spaceRagnar",
    config: { acquisitionSources, farmingLocationIds: ["node-1"] },
  } as unknown as GoalDetail
}

function acquisition(detail: GoalDetail, upgradeNeedIds = ["upgHpM004"]) {
  return computeGoalAcquisition({
    detail,
    need: {
      shards: 0,
      mythicShards: 0,
      upgrades: upgradeNeedIds.map((id) => ({ id })),
    },
    mowsById: new Map(),
    charactersById: new Map(),
    playerCharacterById: new Map(),
    playerMowById: new Map(),
    pendingUnlock: null,
    upgradesById,
    shops: [guild],
    referenceDate: monday,
  })
}

// Only the Gold tier-3 row (Gold tier 4 reads it) — the Onslaught scenarios below either include or
// omit it to show the missing-row fallback.
const goldRewards = [
  {
    id: "Gold-3",
    sector: "Gold",
    tier: 3,
    regular: [
      { min: 3, max: 4 },
      { min: 4, max: 5 },
      { min: 6, max: 7 },
      { min: 10, max: 11 },
      { min: 16, max: 18 },
    ],
    mythic: { min: 1, max: 1 },
  },
] as unknown as OnslaughtRewardStorageModel[]

function ascensionWithOnslaught(
  rewards: OnslaughtRewardStorageModel[],
  isSet = true,
  mythicShards = 0,
  pendingUnlock: PendingUnlock | null = null
) {
  return computeGoalAcquisition({
    detail: {
      ...goal("Ascension", "Character", [{ kind: "Onslaught", ids: [] }]),
      config: {
        acquisitionSources: [{ kind: "Onslaught", ids: [] }],
        progression: { start: "Legendary:0", target: "Legendary:3" },
      },
    } as unknown as GoalDetail,
    need: { shards: 100, mythicShards },
    mowsById: new Map(),
    charactersById: new Map(),
    playerCharacterById: new Map(),
    playerMowById: new Map(),
    pendingUnlock,
    upgradesById,
    onslaughtProgress: {
      imperial: { sector: "Gold", tier: 4, isSet },
    } as unknown as OnslaughtProgress,
    onslaughtRewards: rewards,
    onslaughtRunsPerDay: 1.5,
    referenceDate: monday,
  })
}

describe("computeGoalAcquisition — Onslaught source (harden-app-against-stale-builds)", () => {
  it("supplies the per-run yield when the sector/tier row exists", () => {
    const result = ascensionWithOnslaught(goldRewards)

    // Legendary at Gold 3: avg 17 shards/run → 100 shards is 6 runs.
    expect(result.onslaughtTokensDelta).toBe(6)
    expect(result.flatSuppliers.map((s) => s.key)).toEqual([
      "onslaught:regular",
    ])
    expect(result.mythicShardNeed).toBeUndefined()
  })

  it("adds a Mythic supplier and the Mythic shard need when the goal needs Mythic shards (share-onslaught-tokens-across-goals)", () => {
    const result = ascensionWithOnslaught(goldRewards, true, 4)

    expect(result.flatSuppliers.map((s) => s.key)).toEqual([
      "onslaught:regular",
      "onslaught:mythic",
    ])
    const mythic = result.flatSuppliers[1]!
    expect(mythic.shardsPerRun).toBe(1)
    expect(result.mythicShardNeed).toEqual({ id: mythic.resourceId, count: 4 })
    // 6 regular runs + 4 Mythic runs.
    expect(result.onslaughtTokensDelta).toBe(10)
  })

  it("supplies nothing, without throwing, when the row for the player's sector and tier is missing", () => {
    const result = ascensionWithOnslaught([])

    expect(result.onslaughtTokensDelta).toBe(0)
    expect(result.flatSuppliers).toEqual([])
    expect(result.campaignShardsEnabled).toBe(false)
  })

  it("supplies nothing when the unit's alliance has no saved Onslaught position", () => {
    const result = ascensionWithOnslaught(goldRewards, false)

    expect(result.onslaughtTokensDelta).toBe(0)
    expect(result.flatSuppliers).toEqual([])
  })
})

// Tyrith, Epic 3★ in the roster, with Onslaught at Gold · Sector complete (Epic 10.5/run, Legendary
// 17/run).
function tyrithWithOnslaught(
  start: string,
  need: { shards: number; shardsByRarity?: Record<string, number> }
) {
  return computeGoalAcquisition({
    detail: {
      ...goal("Ascension", "Character", [{ kind: "Onslaught", ids: [] }]),
      entityId: "tyrith",
      config: {
        acquisitionSources: [{ kind: "Onslaught", ids: [] }],
        progression: { start, end: "Legendary:OneBlueStar" },
      },
    } as unknown as GoalDetail,
    need: { ...need, mythicShards: 0 },
    mowsById: new Map(),
    charactersById: new Map(),
    playerCharacterById: new Map([
      ["tyrith", { unitId: "tyrith", progressionIndex: "Epic:RedThreeStars" }],
    ]) as unknown as Parameters<
      typeof computeGoalAcquisition
    >[0]["playerCharacterById"],
    playerMowById: new Map(),
    pendingUnlock: null,
    upgradesById,
    onslaughtProgress: {
      imperial: { sector: "Gold", tier: 4, isSet: true },
    } as unknown as OnslaughtProgress,
    onslaughtRewards: goldRewards,
    onslaughtRunsPerDay: 1.5,
    referenceDate: monday,
  })
}

describe("computeGoalAcquisition — Onslaught yield per farming rarity (apps#946)", () => {
  it("prices shards farmed after the promotion at the Legendary yield", () => {
    // The promotion shards are owned, so all 340 remaining shards are farmed while Legendary.
    const result = tyrithWithOnslaught("Epic:RedThreeStars", {
      shards: 340,
      shardsByRarity: { Legendary: 340 },
    })

    expect(result.onslaughtTokensDelta).toBe(20)
    expect(result.flatSuppliers[0]?.shardsPerRun).toBe(17)
  })

  it("adds up each rarity's tokens when the goal crosses a rarity", () => {
    const result = tyrithWithOnslaught("Epic:RedThreeStars", {
      shards: 55,
      shardsByRarity: { Epic: 21, Legendary: 34 },
    })

    // ceil(21 / 10.5) + ceil(34 / 17)
    expect(result.onslaughtTokensDelta).toBe(4)
    expect(result.flatSuppliers[0]?.shardsPerRun).toBeCloseTo(55 / 4)
  })

  it("uses a chained goal's own start rarity, not the roster's", () => {
    const result = tyrithWithOnslaught("Legendary:RedThreeStars", {
      shards: 102,
    })

    expect(result.onslaughtTokensDelta).toBe(6)
    expect(result.flatSuppliers[0]?.shardsPerRun).toBe(17)
  })

  it("keeps the roster's rarity for a goal that starts below it", () => {
    const result = tyrithWithOnslaught("Epic:RedOneStar", { shards: 21 })

    expect(result.onslaughtTokensDelta).toBe(2)
    expect(result.flatSuppliers[0]?.shardsPerRun).toBe(10.5)
  })
})

describe("computeGoalAcquisition — Onslaught for a locked unit (REQ-370)", () => {
  it("makes every Onslaught supplier wait for the unit's Unlock goal", () => {
    const result = ascensionWithOnslaught(goldRewards, true, 2, {
      goalId: "unlock-1",
    })

    expect(result.flatSuppliers.map((s) => [s.key, s.afterGoalId])).toEqual([
      ["onslaught:regular", "unlock-1"],
      ["onslaught:mythic", "unlock-1"],
    ])
    expect(result.onslaughtTokensDelta).toBe(8)
  })

  it("supplies nothing and costs no tokens when no goal unlocks the unit", () => {
    const result = ascensionWithOnslaught(goldRewards, true, 2, {
      goalId: undefined,
    })

    expect(result.flatSuppliers).toEqual([])
    expect(result.onslaughtTokensDelta).toBe(0)
    expect(result.mythicShardNeed).toBeUndefined()
  })
})

describe("computeGoalAcquisition — nodes the goal may farm", () => {
  it("allows none with the Campaign source off, and the source's own otherwise", () => {
    const idsOf = (sources: GoalDetail["config"]["acquisitionSources"]) =>
      acquisition(goal("Ascension", "Character", sources)).farmingLocationIds

    expect(idsOf([{ kind: "Onslaught", ids: [] }])).toBe(NO_CAMPAIGN_NODES)
    expect(idsOf([{ kind: "Campaign", ids: ["node-2"] }])).toEqual(["node-2"])
  })
})

describe("pendingUnlockOf", () => {
  const unlock = { ...goal("Unlock", "Character", null), goalId: "unlock-1" }
  const unlockGoalIdByUnit = unlockGoalIdsByUnit([
    goal("Ascension", "Character", null),
    unlock,
  ])
  const owned = new Map([["spaceRagnar", {} as never]])
  const none = new Map()

  it("is null once the unit is in the roster", () => {
    expect(
      pendingUnlockOf(goal("Ascension", "Character", null), {
        playerCharacterById: owned,
        playerMowById: none,
        unlockGoalIdByUnit,
      })
    ).toBeNull()
    expect(
      pendingUnlockOf(goal("Ascension", "Mow", null), {
        playerCharacterById: none,
        playerMowById: owned,
        unlockGoalIdByUnit: none,
      })
    ).toBeNull()
  })

  it("names a locked character's Unlock goal, and none for a locked Machine of War", () => {
    const locked = {
      playerCharacterById: none,
      playerMowById: none,
      unlockGoalIdByUnit,
    }

    expect(
      pendingUnlockOf(goal("Ascension", "Character", null), locked)
    ).toEqual({ goalId: "unlock-1" })
    // Its Unlock goal isn't costed, so it gives no unlock day.
    expect(pendingUnlockOf(goal("Ascension", "Mow", null), locked)).toEqual({
      goalId: undefined,
    })
  })
})

describe("computeGoalAcquisition — regular shard need", () => {
  function mowAscension(
    acquisitionSources: GoalDetail["config"]["acquisitionSources"]
  ) {
    return computeGoalAcquisition({
      detail: {
        ...goal("Ascension", "Mow", acquisitionSources),
        entityId: "mow1",
        config: {
          acquisitionSources,
          progression: { start: "Legendary:0", target: "Legendary:3" },
        },
      } as unknown as GoalDetail,
      need: { shardId: null, shards: 100, mythicShards: 0 },
      mowsById: new Map(),
      charactersById: new Map(),
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      pendingUnlock: null,
      upgradesById,
      onslaughtProgress: {
        imperial: { sector: "Gold", tier: 4, isSet: true },
      } as unknown as OnslaughtProgress,
      onslaughtRewards: goldRewards,
      onslaughtRunsPerDay: 1.5,
      referenceDate: monday,
    })
  }

  it("feeds a Machine of War's shards to the estimate when Onslaught supplies them", () => {
    expect(mowAscension([{ kind: "Onslaught", ids: [] }]).shardNeed).toEqual({
      id: "shard:mow1",
      count: 100,
    })
  })

  it("leaves a Machine of War's shards count-only without a supplying source", () => {
    expect(mowAscension(null).shardNeed).toBeUndefined()
  })

  it("passes a Character's campaign shard need through", () => {
    const result = computeGoalAcquisition({
      detail: goal("Ascension", "Character", null),
      need: { shardId: "shard:spaceRagnar", shards: 40, mythicShards: 0 },
      mowsById: new Map(),
      charactersById: new Map(),
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      pendingUnlock: null,
      upgradesById,
      referenceDate: monday,
    })

    expect(result.shardNeed).toEqual({ id: "shard:spaceRagnar", count: 40 })
  })
})

describe("computeGoalAcquisition — Mythic materials (add-mythic-material-shop-sources)", () => {
  it("uses every available offer when the goal has no saved selection", () => {
    const result = acquisition(goal("Rank", "Character", null))

    expect(result.shopOffers.map((offer) => offer.offerId)).toEqual([
      "guild:upgHpM004",
    ])
    const [supplier] = result.flatSuppliers
    expect(supplier!.resourceId).toBe("upgHpM004")
    expect(supplier!.supplyOnDay(1)).toBe(2) // Tuesday: 2 × 1 × 1
    // Rank's campaign override stays on farmingLocationIds.
    expect(result.farmingLocationIds).toEqual(["node-1"])
  })

  it("uses only the offers an explicit selection names", () => {
    const result = acquisition(
      goal("Upgrade", "Character", [
        { kind: "Shop", ids: ["crusade:upgHpM004"] },
      ])
    )

    expect(result.flatSuppliers).toEqual([])
  })

  it("supplies nothing for an explicit empty selection", () => {
    const result = acquisition(
      goal("Ability", "Mow", [{ kind: "Shop", ids: [] }])
    )

    expect(result.flatSuppliers).toEqual([])
  })

  it("serves a Machine-of-War ability goal but not a Character ability goal", () => {
    expect(
      acquisition(goal("Ability", "Mow", null)).flatSuppliers
    ).toHaveLength(1)
    expect(
      acquisition(goal("Ability", "Character", null)).flatSuppliers
    ).toEqual([])
  })

  it("ignores needs that are not Mythic materials", () => {
    expect(
      acquisition(goal("Rank", "Character", null), ["upgDmgL202"]).flatSuppliers
    ).toEqual([])
  })
})
