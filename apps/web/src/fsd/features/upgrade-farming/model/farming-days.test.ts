import { describe, expect, it, vi } from "vitest"
import type {
  AscensionCostStorageModel,
  CharacterStorageModel,
  GameCatalogShop,
  OnslaughtRewardStorageModel,
  UnlockShardCostStorageModel,
} from "@workspace/game-catalog"
import {
  battleIdSchema,
  campaignIdSchema,
  rankIndex,
  unitIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"

import type { LegendaryEventRosterUnit } from "@/entities/legendary-event"
import type { OnslaughtProgress } from "@/entities/player-data-override"
import type { Battle, FarmingCharacter } from "@/entities/goal-farming"
import type { UpgradeWithFarmLocations } from "@/entities/rank-lookup"

import {
  createFarmingDaysEstimator,
  upgradeChainGoalSpecs,
} from "./farming-days"
import type { FarmingDaysInputs } from "./farming-days"

const unitId = unitIdSchema.parse
const upgradeId = upgradeIdSchema.parse
const battleId = battleIdSchema.parse

const owned = (
  overrides: Partial<LegendaryEventRosterUnit> = {}
): LegendaryEventRosterUnit => ({
  unitId: unitId("hero1"),
  rank: "Stone1",
  progressionIndex: "Common:OneStar",
  ...overrides,
})

describe("upgradeChainGoalSpecs", () => {
  it("chains Unlock, Ascension and Rank for an unowned unit, each depending on the earlier ones", () => {
    const specs = upgradeChainGoalSpecs(
      {
        unitId: "hero1",
        from: undefined,
        progressionEnd: "Rare:FourStars",
        rankEnd: "Iron1",
      },
      "Uncommon:TwoStars"
    )

    expect(specs).toEqual([
      { goalType: "Unlock", config: {}, dependsOnIndex: [] },
      {
        goalType: "Ascension",
        config: {
          progression: { start: "Uncommon:TwoStars", end: "Rare:FourStars" },
        },
        dependsOnIndex: [0],
      },
      {
        goalType: "Rank",
        config: {
          farmingStrategy: "TotalUpgrades",
          rank: {
            start: 0,
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex("Iron1"),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
        },
        dependsOnIndex: [0, 1],
      },
    ])
  })

  it("starts an owned unit's chain at its current rank and progression", () => {
    const specs = upgradeChainGoalSpecs({
      unitId: "hero1",
      from: owned({ rank: "Bronze1", progressionIndex: "Rare:FourStars" }),
      progressionEnd: "Epic:RedOneStar",
      rankEnd: "Silver1",
    })

    expect(specs.map((spec) => spec.goalType)).toEqual(["Ascension", "Rank"])
    expect(specs[0]?.config.progression).toEqual({
      start: "Rare:FourStars",
      end: "Epic:RedOneStar",
    })
    expect(specs[0]?.dependsOnIndex).toEqual([])
    expect(specs[1]?.config.rank?.start).toBe(rankIndex("Bronze1"))
    expect(specs[1]?.dependsOnIndex).toEqual([0])
  })

  it("saves the shard sources the estimate counted on the Unlock and Ascension goals", () => {
    const shop = { kind: "Shop" as const, ids: ["guild:shards_hero1"] }
    const onslaught = { kind: "Onslaught" as const, ids: [] }
    const specs = upgradeChainGoalSpecs(
      {
        unitId: "hero1",
        from: undefined,
        progressionEnd: "Rare:FourStars",
        rankEnd: "Iron1",
      },
      "Uncommon:TwoStars",
      { unlock: [shop], ascension: [onslaught, shop] }
    )

    expect(specs.map((spec) => spec.config.acquisitionSources)).toEqual([
      [shop],
      [onslaught, shop],
      undefined,
    ])
  })

  it("skips targets that are not above the current state", () => {
    expect(
      upgradeChainGoalSpecs({
        unitId: "hero1",
        from: owned({ rank: "Iron1" }),
        progressionEnd: "Common:OneStar",
        rankEnd: "Stone3",
      })
    ).toEqual([])
    expect(
      upgradeChainGoalSpecs({
        unitId: "hero1",
        from: owned(),
        rankEnd: "Stone2",
      }).map((spec) => spec.dependsOnIndex)
    ).toEqual([[]])
  })
})

describe("createFarmingDaysEstimator", () => {
  const character: FarmingCharacter = {
    id: unitId("hero1"),
    name: "Hero One",
    rankUpUpgrades: [
      { rank: "Stone1", upgradeIds: new Array(6).fill(upgradeId("mat1")) },
    ],
  }
  const characterView = {
    id: "hero1",
    name: "Hero One",
    initialRarity: "Common",
    alliance: "Xenos",
    shardLocations: [{ battleId: "S1", guaranteed: true }],
  } as unknown as CharacterStorageModel

  const upgrade: UpgradeWithFarmLocations = {
    id: upgradeId("mat1"),
    label: "Material One",
    rarity: "Common",
    stat: "health",
    crafted: false,
    recipe: [],
    farmLocations: [
      {
        battleId: battleId("B1"),
        guaranteed: true,
        numerator: null,
        denominator: null,
        effectiveRate: null,
        isMythic: false,
      },
    ],
  }

  const battle: Battle = {
    campaignGroupId: campaignIdSchema.parse("campaign1"),
    type: "Normal",
    challenge: false,
    nodeNumber: 1,
    battleIndex: 0,
    energyCost: 10,
    dailyAttempts: 1,
  }

  const inputs = (
    overrides: Partial<FarmingDaysInputs> = {}
  ): FarmingDaysInputs => ({
    charactersById: new Map([["hero1", characterView]]),
    getCharacter: (id: UnitId) => (id === character.id ? character : undefined),
    upgradesById: new Map([[upgrade.id, upgrade]]),
    battlesById: new Map([
      [battleId("B1"), battle],
      [battleId("S1"), battle],
    ]),
    ascensionCostsById: new Map<string, AscensionCostStorageModel>(),
    unlockShardCostsById: new Map<string, UnlockShardCostStorageModel>([
      ["Common", { id: "Common", shards: 3 } as UnlockShardCostStorageModel],
    ]),
    playerCharacterById: new Map(),
    inventoryShardById: new Map(),
    inventoryUpgrades: [],
    dailyEnergy: 288,
    referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  })

  const rankUp = { unitId: "hero1", from: owned(), rankEnd: "Stone2" } as const

  it("estimates a Rank chain from the farmable materials", () => {
    const result = createFarmingDaysEstimator(inputs())(rankUp)

    // Six guaranteed drops at one raid a day, the completion day counted inclusively.
    expect(result).toEqual({ days: 6, date: "2026-01-06" })
  })

  it("nets the account's inventory before farming", () => {
    const estimate = createFarmingDaysEstimator(
      inputs({ inventoryUpgrades: [{ upgradeId: "mat1", amount: 6 }] })
    )

    expect(estimate(rankUp)).toEqual({ days: 0, date: "2026-01-01" })
  })

  it("adds the unlock to an unowned unit's chain", () => {
    const estimate = createFarmingDaysEstimator(inputs())
    const ranked = estimate({ ...rankUp, from: undefined })
    const unlocked = estimate({ unitId: "hero1", from: undefined })

    expect(unlocked?.days).toBeGreaterThan(0)
    expect(ranked?.days).toBeGreaterThanOrEqual(unlocked?.days ?? Infinity)
  })

  it("returns no days for a chain with nothing to do", () => {
    const estimate = createFarmingDaysEstimator(inputs())

    expect(estimate({ unitId: "hero1", from: owned() })).toEqual({
      days: 0,
      date: "2026-01-01",
    })
  })

  it("farms chains together in order, so shared stock and raids count once", () => {
    const hero2 = { ...character, id: unitId("hero2") }
    const estimate = createFarmingDaysEstimator(
      inputs({
        charactersById: new Map([
          ["hero1", characterView],
          ["hero2", { ...characterView, id: unitId("hero2") }],
        ]),
        getCharacter: (id: UnitId) => (id === hero2.id ? hero2 : character),
        inventoryUpgrades: [{ upgradeId: "mat1", amount: 6 }],
      })
    )
    const second = {
      unitId: "hero2",
      from: owned({ unitId: unitId("hero2") }),
      rankEnd: "Stone2",
    } as const

    // Alone each is covered by the stock; together only the first one is.
    expect(estimate(rankUp)?.days).toBe(0)
    expect(estimate(second)?.days).toBe(0)
    expect(estimate.together([rankUp, second])).toEqual([
      { days: 0, date: "2026-01-01", energy: 0, scarcest: null },
      {
        days: 6,
        date: "2026-01-06",
        energy: 60,
        scarcest: expect.objectContaining({
          kind: "upgrade",
          id: "mat1",
          missing: 6,
        }),
      },
    ])
    expect(
      estimate.together([second, rankUp]).map((chain) => chain?.days)
    ).toEqual([0, 6])
  })

  it("never has a unit's later upgrade ready before the one it builds on", () => {
    // The unlock is farmed; the rank behind it is covered by the stock.
    const estimate = createFarmingDaysEstimator(
      inputs({ inventoryUpgrades: [{ upgradeId: "mat1", amount: 6 }] })
    )
    const [unlocked, ranked] = estimate.together([
      { unitId: "hero1", from: undefined },
      rankUp,
    ])
    expect(unlocked?.days).toBeGreaterThan(0)
    expect(ranked).toMatchObject({
      days: unlocked?.days,
      date: unlocked?.date,
      energy: 0,
    })
    // Nor at all when the first one cannot be farmed.
    const noNodes = createFarmingDaysEstimator(
      inputs({
        battlesById: new Map(),
        inventoryUpgrades: [{ upgradeId: "mat1", amount: 6 }],
      })
    )
    expect(
      noNodes.together([{ unitId: "hero1", from: undefined }, rankUp])
    ).toEqual([null, null])
  })

  it("leaves a unit's second ascension the shards the first one did not need", () => {
    const step = (id: string, orbRarity: string) =>
      [
        id,
        { id, shards: 5, mythicShards: 0, orbs: 0, orbRarity },
      ] as unknown as [string, AscensionCostStorageModel]
    const synced = (shards: number) =>
      createFarmingDaysEstimator(
        inputs({
          ascensionCostsById: new Map([
            step("Common:TwoStars", "Common"),
            step("Uncommon:TwoStars", "Uncommon"),
          ]),
          playerCharacterById: new Map([
            [
              "hero1",
              {
                unitId: "hero1",
                rank: "Stone1",
                progressionIndex: "Common:OneStar",
                shards,
                mythicShards: 0,
              } as unknown as FarmingDaysInputs["playerCharacterById"] extends ReadonlyMap<
                string,
                infer T
              >
                ? T
                : never,
            ],
          ]),
        })
      )
    const chains = [
      {
        unitId: "hero1",
        from: owned(),
        progressionEnd: "Common:TwoStars",
      },
      {
        unitId: "hero1",
        from: owned({ progressionIndex: "Common:TwoStars" }),
        progressionEnd: "Uncommon:TwoStars",
      },
    ] as const
    expect(synced(10).together(chains)).toMatchObject([
      { days: 0, energy: 0 },
      { days: 0, energy: 0 },
    ])
    // Seven cover the first and leave two for the second.
    expect(synced(7).together(chains)[1]?.days).toBe(3)
  })

  it("keeps the other chains' figures when one cannot be farmed", () => {
    const estimate = createFarmingDaysEstimator(inputs())
    expect(
      estimate
        .together([{ ...rankUp, unitId: "nobody" }, rankUp])
        .map((chain) => chain?.days ?? null)
    ).toEqual([null, 6])
  })

  it("returns null when a need has no farmable node or the unit is unknown", () => {
    const estimate = createFarmingDaysEstimator(
      inputs({ battlesById: new Map() })
    )

    expect(estimate(rankUp)).toBeNull()
    expect(
      createFarmingDaysEstimator(inputs())({ ...rankUp, unitId: "nobody" })
    ).toBeNull()
  })

  describe("units left out by Raidable only", () => {
    const leftOut = new Map([[battleId("B1"), battle]])
    const raidable = new Map([[battleId("S1"), battle]])

    it("names a unit once when only a left-out battle drops its material", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({ battlesById: raidable, leftOutBattlesById: leftOut })
      )

      expect(estimate(rankUp)).toBeNull()
      expect(estimate({ ...rankUp, rankEnd: "Stone3" })).toBeNull()
      expect([...estimate.manualOnlyUnitIds]).toEqual(["hero1"])
    })

    it("does not count a material no reached battle drops", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({
          battlesById: raidable,
          leftOutBattlesById: new Map([[battleId("OTHER"), battle]]),
        })
      )

      expect(estimate(rankUp)).toBeNull()
      expect(estimate.manualOnlyUnitIds.size).toBe(0)
    })

    it("does not count a unit that also needs a locked material", () => {
      const locked: UpgradeWithFarmLocations = {
        ...upgrade,
        id: upgradeId("mat2"),
        farmLocations: upgrade.farmLocations.map((location) => ({
          ...location,
          battleId: battleId("LOCKED"),
        })),
      }
      const both: FarmingCharacter = {
        ...character,
        rankUpUpgrades: [
          {
            rank: "Stone1",
            upgradeIds: [
              ...new Array(3).fill(upgrade.id),
              ...new Array(3).fill(locked.id),
            ],
          },
        ],
      }
      const estimate = createFarmingDaysEstimator(
        inputs({
          getCharacter: () => both,
          upgradesById: new Map([
            [upgrade.id, upgrade],
            [locked.id, locked],
          ]),
          battlesById: raidable,
          leftOutBattlesById: leftOut,
        })
      )

      expect(estimate(rankUp)).toBeNull()
      expect(estimate.manualOnlyUnitIds.size).toBe(0)
    })
  })

  it("memoizes results by request", () => {
    const getCharacter = vi.fn(inputs().getCharacter)
    const estimate = createFarmingDaysEstimator(inputs({ getCharacter }))

    const first = estimate(rankUp)
    const calls = getCharacter.mock.calls.length
    const second = estimate({ ...rankUp, from: owned() })

    expect(second).toBe(first)
    expect(getCharacter).toHaveBeenCalledTimes(calls)
  })
  it("gives each request the same estimate whether or not it reuses the shared maps", () => {
    const requests = [
      rankUp,
      { ...rankUp, from: undefined },
      { unitId: "hero1", from: undefined },
      { unitId: "hero1", from: owned() },
    ] as const
    const shared = createFarmingDaysEstimator(inputs())

    for (const request of requests) {
      expect(shared(request)).toEqual(
        createFarmingDaysEstimator(inputs())(request)
      )
    }
  })

  describe("missing Mythic shards", () => {
    const mythicSteps = new Map<string, AscensionCostStorageModel>([
      [
        "Mythic:TwoBlueStars",
        {
          id: "Mythic:TwoBlueStars",
          shards: 0,
          mythicShards: 20,
          orbs: 0,
        } as unknown as AscensionCostStorageModel,
      ],
    ])
    const mythicUnit = owned({
      rank: "Diamond3",
      progressionIndex: "Mythic:OneBlueStar",
    })
    const ascend = {
      unitId: "hero1",
      from: mythicUnit,
      progressionEnd: "Mythic:TwoBlueStars",
    } as const
    const rewards = [
      {
        id: "Gold-3",
        sector: "Gold",
        tier: 3,
        regular: [],
        mythic: { min: 1, max: 1 },
      },
    ] as unknown as OnslaughtRewardStorageModel[]
    const xenosGold = {
      xenos: { sector: "Gold", tier: 3, isSet: true },
    } as unknown as OnslaughtProgress
    const synced = (mythicShards: number) =>
      new Map([
        [
          "hero1",
          {
            unitId: "hero1",
            rank: "Diamond3",
            progressionIndex: "Mythic:OneBlueStar",
            shards: 0,
            mythicShards,
            xp: 0,
            xpLevel: 1,
            abilities: [],
            equippedItems: [],
            appliedUpgradeSlots: [],
          },
        ],
      ]) as unknown as FarmingDaysInputs["playerCharacterById"]

    it("blocks the ascension instead of reporting it ready today without an Onslaught source", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({
          ascensionCostsById: mythicSteps,
          playerCharacterById: synced(1),
        })
      )

      expect(estimate(ascend)).toBeNull()
      expect([...estimate.missingOnslaughtAlliances]).toEqual(["Xenos"])
    })

    it("counts the Onslaught runs to farm the missing shards", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({
          ascensionCostsById: mythicSteps,
          playerCharacterById: synced(1),
          onslaughtProgress: xenosGold,
          onslaughtRewards: rewards,
          onslaughtRunsPerDay: 1.5,
        })
      )

      // 19 missing shards at one per run and 1.5 runs a day.
      expect(estimate(ascend)?.days).toBe(Math.ceil(19 / 1.5))
      expect(estimate.missingOnslaughtAlliances.size).toBe(0)
    })

    it("stays ready today once the Mythic shards are owned", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({
          ascensionCostsById: mythicSteps,
          playerCharacterById: synced(20),
        })
      )

      expect(estimate(ascend)).toEqual({ days: 0, date: "2026-01-01" })
    })
  })

  describe("regular shards beyond the campaign", () => {
    const steps = new Map<string, AscensionCostStorageModel>([
      [
        "Common:TwoStars",
        {
          id: "Common:TwoStars",
          shards: 12,
          mythicShards: 0,
          orbs: 0,
        } as unknown as AscensionCostStorageModel,
      ],
    ])
    const ascend = {
      unitId: "hero1",
      from: owned(),
      progressionEnd: "Common:TwoStars",
    } as const
    const unlock = { unitId: "hero1", from: undefined } as const
    const rewards = [
      {
        id: "Gold-3",
        sector: "Gold",
        tier: 3,
        regular: [{ rarity: "Common", min: 2, max: 2 }],
        mythic: null,
      },
    ] as unknown as OnslaughtRewardStorageModel[]
    const onslaught = {
      onslaughtProgress: {
        xenos: { sector: "Gold", tier: 3, isSet: true },
      } as unknown as OnslaughtProgress,
      onslaughtRewards: rewards,
      onslaughtRunsPerDay: 1.5,
    }
    const offer = (type: string) => ({
      variants: [
        {
          unitId: "hero1",
          days: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
          reward: { type, qty: 2 },
          cost: { currency: "guildCredits", amount: 100 },
          maxPurchasesPerDay: 1,
          weight: 1,
        },
      ],
    })
    const shops = [
      {
        id: "guild",
        slots: [offer("shards_hero1"), offer("mythicShards_hero1")],
      },
    ] as unknown as GameCatalogShop[]
    /** Only the material node: no eligible node drops the unit's shards. */
    const noShardNode = new Map([[battleId("B1"), battle]])
    const shop = { kind: "Shop", ids: ["guild:shards_hero1"] }
    const campaign = { kind: "Campaign", ids: [] }

    it("adds Onslaught to an ascension's campaign shards", () => {
      const campaignOnly = createFarmingDaysEstimator(
        inputs({ ascensionCostsById: steps })
      )
      const both = createFarmingDaysEstimator(
        inputs({ ascensionCostsById: steps, ...onslaught })
      )

      // One guaranteed shard a day, then three more a day from Onslaught.
      expect(campaignOnly(ascend)?.days).toBe(12)
      expect(both(ascend)?.days).toBe(3)
      expect(both.shardSources("hero1")).toEqual({
        unlock: null,
        ascension: [campaign, { kind: "Onslaught", ids: [] }],
      })
      expect(campaignOnly.missingOnslaughtAlliances.size).toBe(0)
    })

    it("counts shop offers when no reachable campaign node drops the shards", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({ ascensionCostsById: steps, battlesById: noShardNode, shops })
      )

      expect(estimate(ascend)?.days).toBe(6)
      expect(estimate(unlock)?.days).toBe(2)
      // Regular offers only: a Mythic offer never feeds these goals.
      expect(estimate.shardSources("hero1")).toEqual({
        unlock: [campaign, shop],
        ascension: [campaign, shop],
      })
      // The ascension would be faster with Onslaught, so the wizard asks for the sector.
      expect([...estimate.missingOnslaughtAlliances]).toEqual(["Xenos"])
    })

    it("leaves shops out while a campaign node drops the shards", () => {
      const estimate = createFarmingDaysEstimator(inputs({ shops }))

      expect(estimate.shardSources("hero1")).toEqual({
        unlock: null,
        ascension: null,
      })
    })

    it("still cannot estimate shards nothing supplies, and never farms an unlock in Onslaught", () => {
      const estimate = createFarmingDaysEstimator(
        inputs({
          ascensionCostsById: steps,
          battlesById: noShardNode,
          ...onslaught,
        })
      )

      expect(estimate(unlock)).toBeNull()
      expect(estimate(ascend)?.days).toBe(4)
      expect(estimate.shardSources("nobody")).toBeUndefined()
    })
  })
})
