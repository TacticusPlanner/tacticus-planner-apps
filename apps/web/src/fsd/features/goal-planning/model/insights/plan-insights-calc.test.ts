import { describe, expect, it } from "vitest"
import type {
  AscensionCostStorageModel,
  CampaignDescriptor,
  CharacterStorageModel,
  GameCatalogShop,
  MowStorageModel,
  OnslaughtRewardStorageModel,
  UnlockShardCostStorageModel,
} from "@workspace/game-catalog"
import {
  battleIdSchema,
  campaignIdSchema,
  Rank,
  rankIndex,
  rankOrder,
  unitIdSchema,
  upgradeIdSchema,
} from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"

import type {
  Character,
  UpgradeWithFarmLocations,
} from "@/entities/rank-lookup"
import type { GoalDetail, ProgressionTarget } from "@/entities/goal"

type Progression = ProgressionTarget["start"]

import type { Battle } from "@/entities/goal-farming"
import { upgradeNeedsBehind } from "./goal-materials"
import { computePlanInsights } from "./plan-insights-calc"
import { levelRules } from "@/test/fixtures/level-rules"

const unitId = unitIdSchema.parse
const upgradeId = upgradeIdSchema.parse
const battleId = battleIdSchema.parse
const campaignId = campaignIdSchema.parse

function goalDetail(overrides: Partial<GoalDetail>): GoalDetail {
  return {
    goalId: "goal-1",
    entityType: "Character",
    entityId: "hero1",
    goalType: "Rank",
    status: "Active",
    notes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    globalPriority: 1,
    config: {
      rank: null,
      progression: null,
      ability: null,
      farmingStrategy: "TotalUpgrades",
      acquisitionSources: null,
      farmingLocationIds: null,
      upgrade: null,
    },
    snapshot: null,
    dependsOn: [],
    linkedGoalIds: [],
    projectIds: [],
    revision: 1,
    ...overrides,
  }
}

describe("computePlanInsights", () => {
  const character: Character = {
    id: unitId("hero1"),
    name: "Hero One",
    rankUpUpgrades: [
      { rank: Rank.Stone1, upgradeIds: [upgradeId("mat1")] },
      { rank: Rank.Stone2, upgradeIds: [upgradeId("mat2")] },
    ],
  }
  const characterView = {
    id: "hero1",
    name: "Hero One",
    initialRarity: "Common",
    alliance: "Xenos",
    shardLocations: [],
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
  const secondUpgrade: UpgradeWithFarmLocations = {
    ...upgrade,
    id: upgradeId("mat2"),
    label: "Material Two",
  }

  const battle: Battle = {
    campaignGroupId: campaignId("campaign1"),
    type: "Normal",
    challenge: false,
    nodeNumber: 1,
    battleIndex: 0,
    energyCost: 10,
    dailyAttempts: 999,
  }

  const baseParams = {
    playerCharacterById: new Map(),
    playerMowById: new Map(),
    inventoryShardById: new Map(),
    inventoryUpgrades: [],
    upgradesById: new Map([
      [upgrade.id, upgrade],
      [secondUpgrade.id, secondUpgrade],
    ]),
    battlesById: new Map([[battleId("B1"), battle]]),
    charactersById: new Map([["hero1", characterView]]),
    mowsById: new Map<string, MowStorageModel>(),
    ascensionCostsById: new Map<string, AscensionCostStorageModel>(),
    unlockShardCostsById: new Map<string, UnlockShardCostStorageModel>(),
    releaseTypeByGroupId: new Map([[campaignId("campaign1"), "standard"]]),
    getCharacter: (id: UnitId) => (id === character.id ? character : undefined),
    campaignName: (descriptor: Pick<CampaignDescriptor, "nameKey">) =>
      descriptor.nameKey,
    campaignFullLabel: (descriptor: CampaignDescriptor) => descriptor.nameKey,
  }

  it("aggregates a Rank goal's material need by rarity and derives an energy/completion estimate", () => {
    const details = [
      goalDetail({
        goalType: "Rank",
        config: {
          rank: {
            start: rankIndex(Rank.Stone1),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(Rank.Stone2),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
          progression: null,
          ability: null,
          farmingStrategy: "TotalUpgrades",
          acquisitionSources: null,
          farmingLocationIds: null,
          upgrade: null,
        },
      }),
    ]

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      priorityByGoalId: new Map([["goal-1", 1]]),
    })

    expect(result.totals.upgradesByRarity).toEqual({ Common: 1 })
    expect(result.energyTotal).toBe(10)
    expect(result.completionDate).not.toBeNull()
    expect(result.bottlenecks).toHaveLength(1)
    expect(result.bottlenecks[0]?.label).toBe("Material One")
  })

  describe("net of inventory, with the goal's own node choice", () => {
    const rankGoal = (overrides: Partial<GoalDetail["config"]> = {}) =>
      goalDetail({
        goalType: "Rank",
        config: {
          rank: {
            start: rankIndex(Rank.Stone1),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(Rank.Stone2),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
          progression: null,
          ability: null,
          farmingStrategy: "TotalUpgrades",
          acquisitionSources: null,
          farmingLocationIds: null,
          upgrade: null,
          ...overrides,
        },
      })

    it("counts nothing to farm when owned base materials cover the need", () => {
      const result = computePlanInsights({
        levelRules,
        ...baseParams,
        details: [rankGoal()],
        inventoryUpgrades: [{ upgradeId: "mat1", amount: 1 }],
        priorityByGoalId: new Map([["goal-1", 1]]),
      })

      expect(result.totals.upgradesByRarity).toEqual({})
      expect(result.bottlenecks).toEqual([])
      expect(result.campaignInsights).toEqual([])
    })

    it("prices a bottleneck at the goal's pinned node, in energy and days", () => {
      const pricey: Battle = { ...battle, nodeNumber: 2, energyCost: 20 }
      const result = computePlanInsights({
        levelRules,
        ...baseParams,
        details: [rankGoal({ farmingLocationIds: ["B2"] })],
        upgradesById: new Map([
          [
            upgrade.id,
            {
              ...upgrade,
              farmLocations: [
                ...upgrade.farmLocations,
                { ...upgrade.farmLocations[0]!, battleId: battleId("B2") },
              ],
            },
          ],
        ]),
        battlesById: new Map([
          [battleId("B1"), battle],
          [battleId("B2"), pricey],
        ]),
        dailyEnergy: 40,
        priorityByGoalId: new Map([["goal-1", 1]]),
      })

      expect(result.bottlenecks).toEqual([
        {
          id: "mat1",
          label: "Material One",
          count: 1,
          // B2's 20, not the cheaper unpinned B1's 10.
          energyToClear: 20,
          days: 0.5,
          goalIds: ["goal-1"],
        },
      ])
      expect(result.goalOutlook).toEqual([
        {
          goalId: "goal-1",
          date: result.completionDate,
          days: expect.any(Number),
        },
      ])
      expect(result.excludedGoals).toEqual([])
    })

    it("counts every tied node's daily attempts in a bottleneck's days, as the estimate does", () => {
      const capped: Battle = { ...battle, dailyAttempts: 1 }
      const quarterDrop = {
        battleId: battleId("B1"),
        guaranteed: false,
        numerator: null,
        denominator: null,
        effectiveRate: 0.25,
        isMythic: false,
      }
      const result = computePlanInsights({
        levelRules,
        ...baseParams,
        details: [rankGoal()],
        upgradesById: new Map([
          [
            upgrade.id,
            {
              ...upgrade,
              farmLocations: [
                quarterDrop,
                { ...quarterDrop, battleId: battleId("B2") },
              ],
            },
          ],
        ]),
        battlesById: new Map([
          [battleId("B1"), capped],
          [battleId("B2"), { ...capped, nodeNumber: 2 }],
        ]),
        dailyEnergy: 1000,
        priorityByGoalId: new Map([["goal-1", 1]]),
      })

      // One item at a 1-in-4 drop: 4 raids, 2 at each equally good node at one attempt a day, so
      // 2 days, not the 4 a single node would report.
      expect(result.bottlenecks[0]).toMatchObject({
        energyToClear: 40,
        days: 2,
      })
    })

    it("reports a material no node drops as a blocker, not a bottleneck", () => {
      const result = computePlanInsights({
        levelRules,
        ...baseParams,
        details: [rankGoal()],
        upgradesById: new Map([
          [upgrade.id, { ...upgrade, farmLocations: [] }],
        ]),
        priorityByGoalId: new Map([["goal-1", 1]]),
      })

      expect(result.bottlenecks).toEqual([])
      expect(result.blockers).toEqual([
        {
          key: "NoFarmLocation:mat1",
          reason: "NoFarmLocation",
          resourceId: "mat1",
          label: "Material One",
          remaining: 1,
          goalIds: ["goal-1"],
        },
      ])
      expect(result.goalOutlook).toEqual([])
      expect(result.excludedGoals).toEqual([
        { goalId: "goal-1", reason: "NoFarmLocation" },
      ])
      expect(result.unestimatedGoalCount).toBe(1)
    })

    it("orders the goals behind the date latest first", () => {
      const pinned = (goalId: string, entityId: string) => ({
        ...rankGoal(),
        goalId,
        entityId,
      })
      const result = computePlanInsights({
        levelRules,
        ...baseParams,
        details: [pinned("first", "hero1"), pinned("second", "hero2")],
        charactersById: new Map([
          ["hero1", characterView],
          ["hero2", { ...characterView, id: unitId("hero2") }],
        ]),
        getCharacter: () => character,
        // One raid a day: the second goal finishes a day after the first.
        dailyEnergy: 10,
        priorityByGoalId: new Map([
          ["first", 1],
          ["second", 2],
        ]),
      })

      expect(result.goalOutlook.map((goal) => goal.goalId)).toEqual([
        "second",
        "first",
      ])
      expect(result.completionDate).toBe(result.goalOutlook[0]?.date)
    })
  })

  it("allocates a Rank goal's slots once: a later, wholly covered target adds none but stays its own goal", () => {
    const rankGoal = (goalId: string, end: number) =>
      goalDetail({
        goalId,
        config: {
          ...goalDetail({}).config,
          rank: {
            start: rankIndex(Rank.Stone1),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(rankOrder[end]!),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
        },
      })
    const far = rankGoal("far", 2)
    const near = rankGoal("near", 1)

    const covered = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [near, far],
      priorityByGoalId: new Map([
        ["far", 1],
        ["near", 2],
      ]),
    })
    const nearSlots = covered.rankSlotsByGoalId.get("near")
    expect(covered.rankSlotsByGoalId.get("far")?.allocated).toBe(
      covered.rankSlotsByGoalId.get("far")?.standalone
    )
    expect(nearSlots?.allocated).toBe(0)
    expect(nearSlots?.standalone).toBeGreaterThan(0)

    const inOrder = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [near, far],
      priorityByGoalId: new Map([
        ["near", 1],
        ["far", 2],
      ]),
    })
    const farSlots = inOrder.rankSlotsByGoalId.get("far")
    expect(inOrder.rankSlotsByGoalId.get("near")?.allocated).toBe(
      inOrder.rankSlotsByGoalId.get("near")?.standalone
    )
    expect(farSlots?.allocated).toBeLessThan(farSlots?.standalone ?? 0)
  })

  it("nets a lower-priority Ability goal's materials against levels a higher-priority goal covers", () => {
    const abilityGoal = (goalId: string, start: number, end: number) =>
      goalDetail({
        goalId,
        goalType: "Ability",
        config: {
          ...goalDetail({}).config,
          ability: {
            activeStart: start,
            activeEnd: end,
            passiveStart: 1,
            passiveEnd: 1,
          },
        },
      })
    const rung = (level: number) =>
      [
        level,
        { level, gold: level * 10, badges: { rarity: "Epic", amount: 1 } },
      ] as const
    const ladder = new Map([rung(9), rung(10), rung(11)])
    const first = abilityGoal("first", 8, 10)
    const second = abilityGoal("second", 9, 11)

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      abilityLadders: { characterAbilityCostsByLevel: ladder as never },
      details: [second, first],
      priorityByGoalId: new Map([
        ["first", 1],
        ["second", 2],
      ]),
    })

    // first: levels 8->9, 9->10 = rungs 9 and 10; second: only 10->11 (rung 11) is uncovered.
    expect(result.abilityMaterialsByGoalId.get("first")).toMatchObject({
      gold: 190,
      badgesByRarity: { Epic: 2 },
    })
    expect(result.abilityMaterialsByGoalId.get("second")).toMatchObject({
      gold: 110,
      badgesByRarity: { Epic: 1 },
    })
  })

  it("gives each goal its own share of a base material's stock, in priority order", () => {
    const config = {
      ...goalDetail({}).config,
      rank: {
        start: rankIndex(Rank.Stone1),
        startPointFive: false,
        startAppliedUpgrades: 0,
        end: rankIndex(Rank.Stone2),
        endPointFive: false,
        endAppliedUpgrades: 0,
      },
    }
    const details = [
      goalDetail({ goalId: "first", entityId: "hero-a", config }),
      goalDetail({ goalId: "second", entityId: "hero-b", config }),
    ] as const
    const inventoryUpgrades = [{ upgradeId: upgrade.id, amount: 3 }]
    const twoPieces = {
      ...character,
      rankUpUpgrades: [
        { rank: Rank.Stone1, upgradeIds: [upgrade.id, upgrade.id] },
      ],
    }
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [...details],
      getCharacter: () => twoPieces,
      inventoryUpgrades,
      priorityByGoalId: new Map([
        ["first", 2],
        ["second", 1],
      ]),
    })

    expect(result.upgradeNeedsByGoalId.get("second")).toEqual([
      { id: upgrade.id, need: 2, short: 0 },
    ])
    expect(result.upgradeNeedsByGoalId.get("first")).toEqual([
      { id: upgrade.id, need: 2, short: 1 },
    ])
    // The Edit goal dialog works out one goal without a plan run: the figures must be the same.
    const needParams = (detail: GoalDetail) => ({
      detail,
      character: twoPieces,
      characterView,
      mow: undefined,
      playerCharacter: undefined,
      playerMow: undefined,
      inventoryShard: undefined,
      upgradesById: baseParams.upgradesById,
      ascensionCostsById: baseParams.ascensionCostsById,
      unlockShardCostsById: baseParams.unlockShardCostsById,
    })
    expect(
      upgradeNeedsBehind(
        [needParams(details[1])],
        needParams(details[0]),
        inventoryUpgrades
      ).needs
    ).toEqual(result.upgradeNeedsByGoalId.get("first"))
  })

  describe("ability materials against inventory (goal-remaining-resources)", () => {
    const abilityGoal = (goalId: string, start: number, end: number) =>
      goalDetail({
        goalId,
        goalType: "Ability",
        config: {
          ...goalDetail({}).config,
          ability: {
            activeStart: start,
            activeEnd: end,
            passiveStart: 1,
            passiveEnd: 1,
          },
        },
      })
    // Level 9 costs 27 Epic badges, level 10 costs 5.
    const ladder = new Map([
      [9, { level: 9, gold: 90, badges: { rarity: "Epic", amount: 27 } }],
      [10, { level: 10, gold: 100, badges: { rarity: "Epic", amount: 5 } }],
    ])
    const inventory = (xenosEpic: number) => ({
      abilityBadges: {
        imperial: [{ rarity: "Epic", amount: 999 }],
        xenos: [{ rarity: "Epic", amount: xenosEpic }],
        chaos: [],
      },
      forgeBadges: [],
      components: {
        imperial: { amount: 0 },
        xenos: { amount: 0 },
        chaos: { amount: 0 },
      },
    })
    const run = (xenosEpic: number) =>
      computePlanInsights({
        levelRules,
        ...baseParams,
        abilityLadders: { characterAbilityCostsByLevel: ladder as never },
        abilityInventory: inventory(xenosEpic) as never,
        details: [abilityGoal("second", 9, 10), abilityGoal("first", 8, 9)],
        priorityByGoalId: new Map([
          ["first", 1],
          ["second", 2],
        ]),
      })

    it("keeps a fully held need beside the stock at the goal's turn, and gold un-netted", () => {
      expect(run(40).abilityMaterialsByGoalId.get("first")).toEqual({
        gold: 90,
        badgesByRarity: { Epic: 27 },
        forgeBadgesByRarity: {},
        components: 0,
        available: {
          badgesByRarity: { Epic: 40 },
          forgeBadgesByRarity: {},
          components: 0,
        },
      })
    })

    it("hands each goal the stock left at its turn, in priority order, from the unit's alliance", () => {
      // 30 Xenos Epic badges (the 999 Imperial ones must not count): first takes 27, second sees 3 of 5.
      const result = run(30)
      expect(result.abilityMaterialsByGoalId.get("first")).toMatchObject({
        badgesByRarity: { Epic: 27 },
        available: { badgesByRarity: { Epic: 30 } },
      })
      expect(result.abilityMaterialsByGoalId.get("second")).toMatchObject({
        gold: 100,
        badgesByRarity: { Epic: 5 },
        available: { badgesByRarity: { Epic: 3 } },
      })
      // The Insights shortfall still nets: only the second goal's 2 badges are missing.
      expect(result.missing.abilityBadges).toEqual({
        Xenos: { Epic: 2 },
      })
      // Inventory's have / need: the gross 32 beside the same 2 short.
      expect(result.itemNeeds.abilityBadges).toEqual({
        Xenos: { Epic: { need: 32, short: 2 } },
      })
    })

    it("leaves the full need when nothing is held", () => {
      expect(
        run(0).abilityMaterialsByGoalId.get("first")?.badgesByRarity
      ).toEqual({ Epic: 27 })
    })
  })

  it("uses the shared crafted-inventory pool in goal priority order", () => {
    const craftedId = upgradeId("crafted")
    const baseId = upgradeId("base")
    const craftedCharacter: Character = {
      ...character,
      rankUpUpgrades: [{ rank: Rank.Stone1, upgradeIds: [craftedId] }],
    }
    const baseUpgrade: UpgradeWithFarmLocations = {
      ...upgrade,
      id: baseId,
      label: "Base",
    }
    const craftedUpgrade: UpgradeWithFarmLocations = {
      ...upgrade,
      id: craftedId,
      label: "Crafted",
      crafted: true,
      recipe: [{ material: baseId, count: 2 }],
      farmLocations: [],
    }
    const rankConfig = {
      rank: {
        start: rankIndex(Rank.Stone1),
        startPointFive: false,
        startAppliedUpgrades: 0,
        end: rankIndex(Rank.Stone2),
        endPointFive: false,
        endAppliedUpgrades: 0,
      },
      progression: null,
      ability: null,
      farmingStrategy: "TotalUpgrades" as const,
      acquisitionSources: null,
      farmingLocationIds: null,
      upgrade: null,
    }
    const details = [
      // Different characters: the same character can't hold two identical Rank targets, and its
      // overlapping targets share slots instead (see the rank-milestone tests).
      goalDetail({ goalId: "first", entityId: "hero-a", config: rankConfig }),
      goalDetail({ goalId: "second", entityId: "hero-b", config: rankConfig }),
    ]

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      inventoryUpgrades: [{ upgradeId: craftedId, amount: 1 }],
      upgradesById: new Map([
        [craftedId, craftedUpgrade],
        [baseId, baseUpgrade],
      ]),
      getCharacter: () => craftedCharacter,
      priorityByGoalId: new Map([
        ["first", 1],
        ["second", 2],
      ]),
    })

    expect(result.totals.upgradesByRarity).toEqual({ Common: 2 })
    expect(result.estimates.get("first")).toMatchObject({
      status: "Estimated",
      days: 0,
      energyTotal: 0,
    })
    expect(result.estimates.get("second")).toMatchObject({
      status: "Estimated",
      energyTotal: 20,
    })
    // Two crafted items asked for, the one owned covers the first goal; the second goal's base
    // materials show as the base need.
    expect(result.itemNeeds.upgrades.get(craftedId)).toEqual({
      need: 2,
      short: 1,
      goalIds: ["first", "second"],
    })
    expect(result.itemNeeds.upgrades.get(baseId)).toMatchObject({
      need: 2,
      short: 2,
      goalIds: ["second"],
    })
    // The same split goal by goal: the first goal takes the crafted item, the second farms.
    expect(result.upgradeNeedsByGoalId.get("first")).toEqual([
      { id: craftedId, need: 1, short: 0 },
    ])
    expect(result.upgradeNeedsByGoalId.get("second")).toEqual([
      { id: baseId, need: 2, short: 2 },
      { id: craftedId, need: 1, short: 1 },
    ])
  })

  describe("overlapping Rank milestones for one character", () => {
    const milestone = (goalId: string, end: number) =>
      goalDetail({
        goalId,
        goalType: "Rank",
        config: {
          rank: {
            start: rankIndex(Rank.Stone1),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(rankOrder[end]!),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
          progression: null,
          ability: null,
          farmingStrategy: "TotalUpgrades",
          acquisitionSources: null,
          farmingLocationIds: null,
          upgrade: null,
        },
      })
    const plan = (
      details: GoalDetail[],
      order: string[],
      overrides: Partial<Parameters<typeof computePlanInsights>[0]> = {}
    ) =>
      computePlanInsights({
        levelRules,
        ...baseParams,
        details,
        priorityByGoalId: new Map(order.map((id, index) => [id, index + 1])),
        ...overrides,
      })

    it("charges the shared progression once, to the milestone ordered first", () => {
      // near: rank0 -> rank1 (mat1). far: rank0 -> rank2 (mat1 + mat2) — mat1 is shared.
      const result = plan(
        [milestone("near", 1), milestone("far", 2)],
        ["near", "far"]
      )

      expect(result.totals.upgradesByRarity).toEqual({ Common: 2 }) // not 3
      expect(result.estimates.get("near")).toMatchObject({ energyTotal: 10 })
      expect(result.estimates.get("far")).toMatchObject({ energyTotal: 10 })
    })

    it("gives a later, covered milestone no farmable demand but still a distinct goal", () => {
      const result = plan(
        [milestone("far", 2), milestone("near", 1)],
        ["far", "near"]
      )

      expect(result.totals.upgradesByRarity).toEqual({ Common: 2 })
      expect(result.estimates.get("far")).toMatchObject({ energyTotal: 20 })
      expect(result.estimates.get("near")).toMatchObject({
        status: "Estimated",
        energyTotal: 0,
      })
    })

    it("tells how much of a goal's upgrades goals ranked ahead cover", () => {
      const nearFirst = plan(
        [milestone("near", 1), milestone("far", 2)],
        ["near", "far"]
      )
      expect(nearFirst.upgradeCoverageByGoalId).toEqual(
        new Map([["far", "partial"]])
      )
      const farFirst = plan(
        [milestone("far", 2), milestone("near", 1)],
        ["far", "near"]
      )
      expect(farFirst.upgradeCoverageByGoalId).toEqual(
        new Map([["near", "full"]])
      )
    })

    it("counts one canonical goal once even when several projects list it", () => {
      const once = plan([milestone("near", 1)], ["near"])
      const listedTwice = plan(
        [milestone("near", 1), milestone("near", 1)],
        ["near"]
      )

      expect(listedTwice.totals).toEqual(once.totals)
      expect(listedTwice.energyTotal).toBe(once.energyTotal)
    })
  })

  it("estimates a same-rank partial-upgrade target", () => {
    const details = [
      goalDetail({
        config: {
          rank: {
            start: rankIndex(Rank.Stone2),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(Rank.Stone2),
            endPointFive: false,
            endAppliedUpgrades: 1,
          },
          progression: null,
          ability: null,
          farmingStrategy: "TotalUpgrades",
          acquisitionSources: null,
          farmingLocationIds: null,
          upgrade: null,
        },
      }),
    ]

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      playerCharacterById: new Map([
        [
          "hero1",
          {
            rank: Rank.Stone2,
            appliedUpgradeSlots: [],
            progressionIndex: "Mythic:MythicWings",
            xpLevel: 60,
          } as never,
        ],
      ]),
      priorityByGoalId: new Map([["goal-1", 1]]),
    })

    expect(result.estimates.get("goal-1")).toMatchObject({
      energyTotal: 10,
      status: "Estimated",
    })
  })

  it("does not let completed earlier ranks erase a repeated-material estimate", () => {
    const repeatedMaterialCharacter: Character = {
      ...character,
      rankUpUpgrades: [
        {
          rank: Rank.Stone1,
          upgradeIds: new Array(6).fill(upgrade.id),
        },
        {
          rank: Rank.Stone2,
          upgradeIds: new Array(6).fill(upgrade.id),
        },
      ],
    }
    const details = [
      goalDetail({
        config: {
          rank: {
            start: rankIndex(Rank.Stone1),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(Rank.Stone3),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
          progression: null,
          ability: null,
          farmingStrategy: "TotalUpgrades",
          acquisitionSources: null,
          farmingLocationIds: null,
          upgrade: null,
        },
      }),
    ]

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      playerCharacterById: new Map([
        [
          "hero1",
          {
            rank: Rank.Stone2,
            appliedUpgradeSlots: [0, 1, 2],
            progressionIndex: "Mythic:MythicWings",
            xpLevel: 60,
          } as never,
        ],
      ]),
      priorityByGoalId: new Map([["goal-1", 1]]),
      getCharacter: (id) =>
        id === repeatedMaterialCharacter.id
          ? repeatedMaterialCharacter
          : undefined,
    })

    expect(result.estimates.get("goal-1")).toMatchObject({
      energyTotal: 30,
      status: "Estimated",
    })
    expect(result.potentialProgressByGoalId.has("goal-1")).toBe(true)
  })

  it("skips a goal with no priority entry, and returns the empty result for no costable goals", () => {
    const details = [goalDetail({ goalType: "Ability" })]

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      priorityByGoalId: new Map(),
    })

    expect(result.totals.upgradesByRarity).toEqual({})
    expect(result.energyTotal).toBe(0)
    expect(result.completionDate).toBeNull()
    expect(result.bottlenecks).toHaveLength(0)
  })

  it("scores a campaign insight for the material need and records which goal benefits", () => {
    const details = [
      goalDetail({
        goalType: "Rank",
        config: {
          rank: {
            start: rankIndex(Rank.Stone1),
            startPointFive: false,
            startAppliedUpgrades: 0,
            end: rankIndex(Rank.Stone2),
            endPointFive: false,
            endAppliedUpgrades: 0,
          },
          progression: null,
          ability: null,
          farmingStrategy: "TotalUpgrades",
          acquisitionSources: null,
          farmingLocationIds: null,
          upgrade: null,
        },
      }),
    ]

    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      priorityByGoalId: new Map([["goal-1", 1]]),
    })

    expect(result.campaignInsights).toHaveLength(1)
    const insight = result.campaignInsights[0]!
    expect(result.benefitingGoalIdsByInsightId.get(insight.id)).toEqual([
      "goal-1",
    ])
  })

  it("ranks campaigns and events over reached nodes, and over every node for All locations", () => {
    const eventBattle: Battle = {
      ...battle,
      campaignGroupId: campaignId("eventCampaign1"),
      type: "Standard",
    }
    const withEventDrop: UpgradeWithFarmLocations = {
      ...upgrade,
      farmLocations: [
        ...upgrade.farmLocations,
        { ...upgrade.farmLocations[0]!, battleId: battleId("EV1") },
      ],
    }
    const params = {
      levelRules,
      ...baseParams,
      upgradesById: new Map([
        [upgrade.id, withEventDrop],
        [secondUpgrade.id, secondUpgrade],
      ]),
      releaseTypeByGroupId: new Map([
        [campaignId("campaign1"), "standard"],
        [campaignId("eventCampaign1"), "event"],
      ]),
      details: [
        goalDetail({
          goalType: "Rank",
          config: {
            rank: {
              start: rankIndex(Rank.Stone1),
              startPointFive: false,
              startAppliedUpgrades: 0,
              end: rankIndex(Rank.Stone2),
              endPointFive: false,
              endAppliedUpgrades: 0,
            },
            progression: null,
            ability: null,
            farmingStrategy: "TotalUpgrades" as const,
            acquisitionSources: null,
            farmingLocationIds: null,
            upgrade: null,
          },
        }),
      ],
      priorityByGoalId: new Map([["goal-1", 1]]),
    }

    // EV1 is not reached, so it is in neither `battlesById` nor the reached set.
    const result = computePlanInsights({
      ...params,
      insightBattles: {
        reached: new Map([[battleId("B1"), battle]]),
        all: new Map([
          [battleId("B1"), battle],
          [battleId("EV1"), eventBattle],
        ]),
      },
    })
    expect(result.eventInsights).toEqual([])
    expect(result.campaignInsights).toHaveLength(1)
    expect(
      result.allLocations.eventInsights.map((insight) => insight.id)
    ).toEqual(["eventCampaign1"])
    expect(
      result.allLocations.farmingSpotsByInsightId.get("eventCampaign1")
    ).toMatchObject({ itemCount: 1, coverage: 1 })
    expect(
      result.allLocations.benefitingGoalIdsByInsightId.get("eventCampaign1")
    ).toEqual(["goal-1"])
    // Estimates still read only the eligible battles.
    expect(result.energyTotal).toBe(10)
  })

  // Onslaught only supplies a unit the player owns.
  const ownedUnit = (unitId: string) =>
    new Map([
      [unitId, { unitId, progressionIndex: "Common:None", shards: 0 } as never],
    ])

  it("uses the entity alliance's saved Onslaught progress for Ascension tokens and duration", () => {
    const details = [
      goalDetail({
        goalType: "Ascension",
        config: {
          rank: null,
          progression: { start: "Common:None", end: "Common:OneStar" },
          ability: null,
          farmingStrategy: "TotalUpgrades",
          farmingLocationIds: null,
          upgrade: null,
          acquisitionSources: [{ kind: "Onslaught", ids: [] }],
        },
      }),
    ]
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      priorityByGoalId: new Map([["goal-1", 1]]),
      ascensionCostsById: new Map([
        [
          "Common:OneStar",
          {
            id: "Common:OneStar",
            progression: "Common:OneStar",
            shards: 10,
            mythicShards: 0,
            orbs: 0,
            orbRarity: null,
          } as AscensionCostStorageModel,
        ],
      ]),
      onslaughtProgress: {
        imperial: { sector: "Stone", tier: 1, isSet: true },
        xenos: { sector: "Diamond", tier: 1, isSet: true },
        chaos: { sector: "Stone", tier: 1, isSet: true },
        revision: 2,
      },
      currentOnslaughtTokens: 1,
      playerCharacterById: ownedUnit("hero1"),
      onslaughtRewards: [
        {
          id: "Diamond-1",
          sector: "Diamond",
          tier: 1,
          regular: [
            { min: 3, max: 4 },
            { min: 4, max: 5 },
            { min: 6, max: 7 },
            { min: 10, max: 11 },
            { min: 16, max: 20 },
          ],
          mythic: { min: 1, max: 2 },
        },
      ],
    })

    expect(result.onslaughtTokens).toBe(3)
    expect(result.onslaughtDays).toBeCloseTo(2 / 1.5)
  })

  it("reduces the campaign schedule by a selected Shop source's daily supply (tacticus-planner-apps#103)", () => {
    const shops: GameCatalogShop[] = [
      {
        id: "guild",
        displayLocation: "guildMerchant",
        refreshWithAdWatch: true,
        allowedRefreshesPerDay: 1,
        slots: [
          {
            variants: [
              {
                reward: { type: "shards_hero1", qty: 5 },
                days: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
                cost: { currency: "guildCredits", amount: 100 },
                maxPurchasesPerDay: 1,
                weight: 1,
                unitId: "hero1",
              },
            ],
          },
        ],
      } as GameCatalogShop,
    ]
    const details = [
      goalDetail({
        goalType: "Ascension",
        config: {
          rank: null,
          progression: { start: "Common:None", end: "Common:OneStar" },
          ability: null,
          farmingStrategy: "TotalUpgrades",
          farmingLocationIds: null,
          upgrade: null,
          acquisitionSources: [{ kind: "Shop", ids: ["guild:shards_hero1"] }],
        },
      }),
    ]

    const withShop = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      priorityByGoalId: new Map([["goal-1", 1]]),
      ascensionCostsById: new Map([
        [
          "Common:OneStar",
          {
            id: "Common:OneStar",
            progression: "Common:OneStar",
            shards: 20,
            mythicShards: 0,
            orbs: 0,
            orbRarity: null,
          } as AscensionCostStorageModel,
        ],
      ]),
      shops,
    })
    const campaignOnly = computePlanInsights({
      levelRules,
      ...baseParams,
      details,
      priorityByGoalId: new Map([["goal-1", 1]]),
      ascensionCostsById: new Map([
        [
          "Common:OneStar",
          {
            id: "Common:OneStar",
            progression: "Common:OneStar",
            shards: 20,
            mythicShards: 0,
            orbs: 0,
            orbRarity: null,
          } as AscensionCostStorageModel,
        ],
      ]),
    })

    // Character has no campaign shard-farm locations in this fixture, so without the shop source
    // the goal is unreachable; with it, the guaranteed 5/day offer alone clears the 20-shard need.
    expect(campaignOnly.completionDate).toBeNull()
    expect(withShop.completionDate).not.toBeNull()
    expect(withShop.energyTotal).toBe(0)
  })

  describe("orbs and shards net of inventory (goal-remaining-resources)", () => {
    const ascension = (goalId: string, start: Progression, end: Progression) =>
      goalDetail({
        goalId,
        goalType: "Ascension",
        config: { ...goalDetail({}).config, progression: { start, end } },
      })
    const cost = (progression: string, shards: number, orbs: number) =>
      [
        progression,
        {
          id: progression,
          progression,
          shards,
          mythicShards: 0,
          orbs,
          orbRarity: "Uncommon",
        } as AscensionCostStorageModel,
      ] as const
    const params = (shards: number, xenosOrbs: number) => ({
      ...baseParams,
      details: [
        ascension("b", "Common:OneStar", "Common:TwoStars"),
        ascension("a", "Common:None", "Common:OneStar"),
      ],
      priorityByGoalId: new Map([
        ["a", 1],
        ["b", 2],
      ]),
      playerCharacterById: new Map([
        [
          "hero1",
          { unitId: "hero1", progressionIndex: "Common:None", shards } as never,
        ],
      ]),
      ascensionCostsById: new Map([
        cost("Common:OneStar", 30, 10),
        cost("Common:TwoStars", 50, 4),
      ]),
      inventoryOrbs: {
        imperial: [],
        xenos: [{ rarity: "Uncommon" as const, amount: xenosOrbs }],
        chaos: [],
      },
    })

    it("lists the shards the goals need by unit, adding up to the total", () => {
      const result = computePlanInsights(params(0, 0))
      expect(result.itemNeeds.shards.get("hero1")).toBe(result.totals.shards)
      expect(result.totals.shards).toBeGreaterThan(0)
      expect([...result.itemNeeds.shards.keys()]).toEqual(["hero1"])
    })

    it("spends the unit's shards on the higher-priority goal first", () => {
      const net = computePlanInsights(params(40, 0)).planNetByGoalId
      expect(net.get("a")).toMatchObject({ shards: 0 })
      expect(net.get("b")).toMatchObject({ shards: 40 })
      // The card's shard bars: owned shards spent on each goal against its own steps' cost.
      expect(net.get("a")?.shardProgress?.shards).toEqual({
        owned: 30,
        needed: 30,
      })
      expect(net.get("b")?.shardProgress?.shards).toEqual({
        owned: 10,
        needed: 50,
      })
    })

    it("leaves a goal outside the plan on its standalone shard progress", () => {
      const net = computePlanInsights({
        ...params(0, 0),
        priorityByGoalId: new Map([["a", 1]]),
      }).planNetByGoalId
      expect(net.get("b")?.shardProgress).toBeUndefined()
    })

    it("shows no orb shortfall when the orbs are fully held and the shortfall otherwise", () => {
      const net = computePlanInsights(params(0, 10)).planNetByGoalId
      expect(net.get("a")?.orbsByType).toEqual({})
      expect(net.get("b")?.orbsByType).toEqual({ Uncommon: 4 })
      // The chips' available/needed: each goal's gross need beside the stock left at its turn.
      expect(net.get("a")?.orbPool).toEqual({
        neededByRarity: { Uncommon: 10 },
        availableByRarity: { Uncommon: 10 },
      })
      expect(net.get("b")?.orbPool).toEqual({
        neededByRarity: { Uncommon: 4 },
        availableByRarity: { Uncommon: 0 },
      })
    })

    it("shares one alliance's orbs between a Machine of War and a Character, with no farm source selected", () => {
      const base = params(0, 14)
      const step = {
        start: "Common:None" as const,
        end: "Common:OneStar" as const,
      }
      const result = computePlanInsights({
        ...base,
        details: [
          goalDetail({
            goalId: "mow",
            entityType: "Mow",
            entityId: "mow1",
            goalType: "Ascension",
            config: {
              ...goalDetail({}).config,
              progression: step,
              acquisitionSources: [],
            },
          }),
          ascension("hero", step.start, step.end),
        ],
        priorityByGoalId: new Map([
          ["mow", 1],
          ["hero", 2],
        ]),
        mowsById: new Map([
          ["mow1", { id: "mow1", alliance: "Xenos" } as MowStorageModel],
        ]),
      })
      const available = (goalId: string) =>
        result.planNetByGoalId.get(goalId)?.orbPool?.availableByRarity
      expect(available("mow")).toEqual({ Uncommon: 14 })
      expect(available("hero")).toEqual({ Uncommon: 4 })
    })
  })

  it("derives Ascension potential from owned alliance orbs", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [
        goalDetail({
          goalType: "Ascension",
          config: {
            ...goalDetail({}).config,
            progression: {
              start: "Common:None",
              end: "Common:OneStar",
            },
          },
        }),
      ],
      priorityByGoalId: new Map([["goal-1", 1]]),
      playerCharacterById: new Map([
        [
          "hero1",
          {
            unitId: "hero1",
            progressionIndex: "Common:None",
          } as never,
        ],
      ]),
      ascensionCostsById: new Map([
        [
          "Common:OneStar",
          {
            id: "Common:OneStar",
            progression: "Common:OneStar",
            shards: 0,
            mythicShards: 0,
            orbs: 10,
            orbRarity: "Uncommon",
          } as AscensionCostStorageModel,
        ],
      ]),
      inventoryOrbs: {
        imperial: [],
        xenos: [{ rarity: "Uncommon", amount: 5 }],
        chaos: [],
      },
    })

    expect(result.potentialProgressByGoalId.get("goal-1")).toBe(0.5)
  })

  // Silver3 (rank index 11) needs level 32 in the rank-level ladder, whose total-XP threshold is 94,200.
  const silver3 = {
    start: 5,
    startPointFive: false,
    startAppliedUpgrades: 0,
    end: 11,
    endPointFive: false,
    endAppliedUpgrades: 0,
  }
  const levelledCharacter = {
    xpLevel: 31,
    xp: 0,
    progressionIndex: "Mythic:MythicWings",
    rank: "Iron1",
    appliedUpgradeSlots: [],
  } as never
  const rankNeedingLevel = (goalId: string, end = silver3.end) =>
    goalDetail({
      goalId,
      goalType: "Rank",
      config: { ...goalDetail({}).config, rank: { ...silver3, end } },
    })

  it("prices a Rank goal's level-up books as Rank gold", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [rankNeedingLevel("goal-1")],
      priorityByGoalId: new Map([["goal-1", 1]]),
      playerCharacterById: new Map([["hero1", levelledCharacter]]),
      // 94,200 XP needed: 7 owned Legendary books (87,500 XP, 500 gold each) plus the 6,700 XP
      // shortfall as 1 selected-rarity (Legendary) book at 500 gold.
      inventoryXpBooks: [{ xpBookId: "xpLegendary", amount: 7 }],
      xpBookRarity: "Legendary",
    })

    expect(result.planNetByGoalId.get("goal-1")?.levelGold).toBe(8 * 500)
  })

  it("derives a Rank goal's level Potential from owned xp books", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [rankNeedingLevel("goal-1")],
      priorityByGoalId: new Map([["goal-1", 1]]),
      playerCharacterById: new Map([["hero1", levelledCharacter]]),
      // 8 Legendary books (100,000 XP) fully cover level 32's 94,200 threshold.
      inventoryXpBooks: [{ xpBookId: "xpLegendary", amount: 8 }],
    })

    expect(result.levelPotentialProgressByGoalId.get("goal-1")).toBe(1)
  })

  it("gives a higher-priority goal first claim on the shared xp-book pool", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [
        { ...rankNeedingLevel("goal-low"), entityId: "hero2" },
        rankNeedingLevel("goal-high"),
      ],
      priorityByGoalId: new Map([
        ["goal-low", 2],
        ["goal-high", 1],
      ]),
      playerCharacterById: new Map([
        ["hero1", levelledCharacter],
        ["hero2", levelledCharacter],
      ]),
      // Only enough (8 Legendary books = 100,000 XP) to fully resolve one goal's 94,200 XP need.
      inventoryXpBooks: [{ xpBookId: "xpLegendary", amount: 8 }],
    })

    expect(result.levelPotentialProgressByGoalId.get("goal-high")).toBe(1)
    // No books left for "goal-low" once "goal-high" claimed them: owned books give it zero benefit,
    // so its Potential reads 0% — not its unrelated absolute level position on the 1..32 scale
    // (show-xp-book-availability-per-goal fixed this: Potential used to read ~97% here purely from
    // hero2 already being close to level 32, even though no books could help it further).
    expect(result.levelPotentialProgressByGoalId.get("goal-low")).toBe(0)
  })

  it("charges overlapping Rank milestones of one unit the shared levels once", () => {
    // Milestones needing levels 32 (Silver3) and 33 (index 12, Gold1 is 35 — use the next rank); the
    // second is charged only the XP beyond the first, so 8 books (100,000 XP) cover the first while the
    // second's extra 28,000 XP is only partly reachable.
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [
        rankNeedingLevel("goal-a"),
        { ...rankNeedingLevel("goal-b", 12), goalId: "goal-b" },
      ],
      priorityByGoalId: new Map([
        ["goal-a", 1],
        ["goal-b", 2],
      ]),
      playerCharacterById: new Map([["hero1", levelledCharacter]]),
      inventoryXpBooks: [{ xpBookId: "xpLegendary", amount: 8 }],
    })

    expect(result.levelPotentialProgressByGoalId.get("goal-a")).toBe(1)
    expect(result.levelPotentialProgressByGoalId.get("goal-b")).toBeLessThan(1)
  })

  it("restricts an Unlock goal's shard farming to config.farmingLocationIds, changing the resulting energy total", () => {
    const twoLocationCharacterView = {
      ...characterView,
      shardLocations: [
        { battleId: "B1", guaranteed: true },
        { battleId: "B2", guaranteed: true },
      ],
    } as unknown as CharacterStorageModel

    const params = {
      ...baseParams,
      charactersById: new Map([["hero1", twoLocationCharacterView]]),
      battlesById: new Map([
        [battleId("B1"), battle],
        [battleId("B2"), { ...battle, energyCost: 100 } satisfies Battle],
      ]),
      unlockShardCostsById: new Map<string, UnlockShardCostStorageModel>([
        ["Common", { id: "Common", rarity: "Common", shards: 10 }],
      ]),
      priorityByGoalId: new Map([["goal-1", 1]]),
    }

    const restrictedToCheapNode = computePlanInsights({
      levelRules,
      ...params,
      details: [
        goalDetail({
          goalType: "Unlock",
          config: {
            ...goalDetail({}).config,
            farmingLocationIds: ["B1"],
          },
        }),
      ],
    })
    const restrictedToExpensiveNode = computePlanInsights({
      levelRules,
      ...params,
      details: [
        goalDetail({
          goalType: "Unlock",
          config: {
            ...goalDetail({}).config,
            farmingLocationIds: ["B2"],
          },
        }),
      ],
    })

    // 10 shards at 1 energy/shard (guaranteed drop) from B1 (10 energy) vs. B2 (100 energy).
    expect(restrictedToCheapNode.energyTotal).toBe(100)
    expect(restrictedToExpensiveNode.energyTotal).toBe(1000)
    expect(restrictedToCheapNode.potentialProgressByGoalId.has("goal-1")).toBe(
      false
    )
    expect(
      restrictedToExpensiveNode.potentialProgressByGoalId.has("goal-1")
    ).toBe(false)
  })

  it("derives no shard need or energy for an already-owned Unlock goal (fix-goal-progress-consistency)", () => {
    const params = {
      ...baseParams,
      playerCharacterById: new Map([["hero1", { unitId: "hero1" } as never]]),
      inventoryShardById: new Map([["hero1", { amount: 5 } as never]]),
      unlockShardCostsById: new Map<string, UnlockShardCostStorageModel>([
        ["Common", { id: "Common", rarity: "Common", shards: 40 }],
      ]),
      priorityByGoalId: new Map([["goal-1", 1]]),
    }

    const result = computePlanInsights({
      levelRules,
      ...params,
      details: [goalDetail({ goalType: "Unlock" })],
    })

    expect(result.totals.shards).toBe(0)
    expect(result.energyTotal).toBe(0)
    expect(result.estimates.has("goal-1")).toBe(false)
  })

  // plan-completion-outlook: the projected date covers the goals that can be estimated, and the
  // rest are counted rather than erasing it.
  const onslaughtParams = {
    onslaughtProgress: {
      imperial: { sector: "Stone" as const, tier: 1 as const, isSet: true },
      xenos: { sector: "Diamond" as const, tier: 1 as const, isSet: true },
      chaos: { sector: "Stone" as const, tier: 1 as const, isSet: true },
      revision: 2,
    },
    onslaughtRewards: [
      {
        id: "Diamond-1",
        sector: "Diamond",
        tier: 1,
        regular: [
          { min: 3, max: 4 },
          { min: 4, max: 5 },
          { min: 6, max: 7 },
          { min: 10, max: 11 },
          { min: 16, max: 20 },
        ],
        mythic: { min: 1, max: 2 },
      },
    ] as unknown as OnslaughtRewardStorageModel[],
  }

  const ascensionWithOnslaught = (shards: number) => ({
    details: [
      goalDetail({
        goalType: "Ascension",
        config: {
          rank: null,
          progression: { start: "Common:None", end: "Common:OneStar" },
          ability: null,
          farmingStrategy: "TotalUpgrades" as const,
          farmingLocationIds: null,
          upgrade: null,
          acquisitionSources: [{ kind: "Onslaught", ids: [] }],
        },
      }),
    ],
    priorityByGoalId: new Map([["goal-1", 1]]),
    ascensionCostsById: new Map([
      [
        "Common:OneStar",
        {
          id: "Common:OneStar",
          progression: "Common:OneStar",
          shards,
          mythicShards: 0,
          orbs: 0,
          orbRarity: null,
        } as AscensionCostStorageModel,
      ],
    ]),
    playerCharacterById: ownedUnit("hero1"),
    ...onslaughtParams,
  })

  // A Machine of War has no campaign shard nodes: Onslaught (or a shop) is its only shard source.
  const mowAscension = (
    acquisitionSources: GoalDetail["config"]["acquisitionSources"]
  ) => {
    const base = ascensionWithOnslaught(30)
    return {
      ...base,
      details: [
        goalDetail({
          entityType: "Mow",
          entityId: "mow1",
          goalType: "Ascension",
          config: { ...base.details[0]!.config, acquisitionSources },
        }),
      ],
      mowsById: new Map([
        ["mow1", { id: "mow1", alliance: "Xenos" } as MowStorageModel],
      ]),
      playerMowById: ownedUnit("mow1"),
      onslaughtRunsPerDay: 1,
    }
  }

  it("dates a Machine-of-War Ascension goal its Onslaught source supplies", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      ...mowAscension([{ kind: "Onslaught", ids: [] }]),
    })

    // Diamond 1, Common: 3.5 shards a run at 1 run a day → 30 shards in 9 days.
    expect(result.estimates.get("goal-1")).toMatchObject({
      status: "Estimated",
      days: 9,
      onslaughtTokens: 9,
    })
  })

  it("dates a locked unit's Onslaught after its Unlock goal, without raiding for it (REQ-370)", () => {
    const base = ascensionWithOnslaught(30)
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      ...base,
      details: [
        ...base.details,
        goalDetail({
          goalId: "unlock",
          goalType: "Unlock",
          config: { ...base.details[0]!.config, acquisitionSources: null },
        }),
      ],
      priorityByGoalId: new Map([
        ["goal-1", 1],
        ["unlock", 2],
      ]),
      unlockShardCostsById: new Map([
        ["Common", { id: "Common", shards: 4 } as UnlockShardCostStorageModel],
      ]),
      charactersById: new Map([
        [
          "hero1",
          {
            ...characterView,
            shardLocations: [
              { battleId: battleId("B1"), guaranteed: true },
            ] as never,
          },
        ],
      ]),
      playerCharacterById: new Map(),
      onslaughtRunsPerDay: 1,
    })
    const unlockDays = (result.estimates.get("unlock") as { days: number }).days

    expect(unlockDays).toBeGreaterThan(0)
    // 30 shards at 3.5 a run, one run a day.
    expect(result.estimates.get("goal-1")).toMatchObject({
      status: "Estimated",
      days: unlockDays + 9,
      energyTotal: 0,
    })
  })

  it("counts no Onslaught tokens for a locked unit without an Unlock goal (REQ-370)", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      ...ascensionWithOnslaught(30),
      playerCharacterById: new Map(),
    })

    expect(result.onslaughtTokens).toBe(0)
  })

  it("leaves a Machine-of-War Ascension goal with no shard source count-only", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      ...mowAscension(null),
    })

    expect(result.totals.shards).toBe(30)
    expect(result.estimates.has("goal-1")).toBe(false)
  })

  const rankRange = {
    start: rankIndex(Rank.Stone1),
    startPointFive: false,
    startAppliedUpgrades: 0,
    end: rankIndex(Rank.Stone2),
    endPointFive: false,
    endAppliedUpgrades: 0,
  }
  const rankConfig = {
    rank: rankRange,
    progression: null,
    ability: null,
    farmingStrategy: "TotalUpgrades" as const,
    acquisitionSources: null,
    farmingLocationIds: null,
    upgrade: null,
  }
  const strandedUpgrade: UpgradeWithFarmLocations = {
    ...upgrade,
    id: upgradeId("stranded"),
    label: "Stranded Material",
    farmLocations: [],
  }
  const strandedCharacter: Character = {
    id: unitId("hero2"),
    name: "Hero Two",
    rankUpUpgrades: [
      { rank: Rank.Stone1, upgradeIds: [upgradeId("stranded")] },
    ],
  }
  const mixedParams = {
    ...baseParams,
    upgradesById: new Map([
      [upgrade.id, upgrade],
      [secondUpgrade.id, secondUpgrade],
      [strandedUpgrade.id, strandedUpgrade],
    ]),
    charactersById: new Map([
      ["hero1", characterView],
      ["hero2", { ...characterView, id: "hero2" } as CharacterStorageModel],
    ]),
    getCharacter: (id: UnitId) =>
      id === character.id
        ? character
        : id === strandedCharacter.id
          ? strandedCharacter
          : undefined,
  }

  it("reports a date over the estimable goals and counts the blocked one", () => {
    const result = computePlanInsights({
      levelRules,
      ...mixedParams,
      details: [
        goalDetail({ goalId: "goal-1", goalType: "Rank", config: rankConfig }),
        goalDetail({
          goalId: "goal-2",
          entityId: "hero2",
          goalType: "Rank",
          config: rankConfig,
        }),
      ],
      priorityByGoalId: new Map([
        ["goal-1", 1],
        ["goal-2", 2],
      ]),
    })

    expect(result.estimates.get("goal-2")).toMatchObject({ status: "Blocked" })
    // Previously this collapsed to null the moment any goal was blocked.
    expect(result.completionDate).toBe(
      result.estimates.get("goal-1")?.date ?? null
    )
    expect(result.unestimatedGoalCount).toBe(1)
  })

  it("reports no date, and counts every goal, when nothing can be estimated", () => {
    const result = computePlanInsights({
      levelRules,
      ...mixedParams,
      details: [
        goalDetail({
          goalId: "goal-2",
          entityId: "hero2",
          goalType: "Rank",
          config: rankConfig,
        }),
      ],
      priorityByGoalId: new Map([["goal-2", 1]]),
    })

    expect(result.completionDate).toBeNull()
    expect(result.unestimatedGoalCount).toBe(1)
  })

  it("counts goals filtered out before estimation, unlike an empty project", () => {
    // An Ability goal is uncostable here, so it never reaches `goalNeeds` at all - it must still
    // read as excluded rather than as "this project has nothing in it".
    const filteredOut = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [goalDetail({ goalType: "Ability" })],
      priorityByGoalId: new Map([["goal-1", 1]]),
    })
    const empty = computePlanInsights({
      levelRules,
      ...baseParams,
      details: [],
      priorityByGoalId: new Map(),
    })

    expect(filteredOut.completionDate).toBeNull()
    expect(filteredOut.unestimatedGoalCount).toBe(1)
    expect(empty.completionDate).toBeNull()
    expect(empty.unestimatedGoalCount).toBe(0)
  })

  it("does not turn an Onslaught shortfall into a date when nothing is estimable", () => {
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      ...ascensionWithOnslaught(100_000),
      currentOnslaughtTokens: 0,
    })

    expect(result.estimates.get("goal-1")).toMatchObject({ status: "Blocked" })
    expect(result.onslaughtDays).toBeGreaterThan(0)
    // The token-accumulation day extends a real completion date; it never stands in for one.
    expect(result.completionDate).toBeNull()
    expect(result.unestimatedGoalCount).toBe(1)
  })

  it("waits for Onslaught tokens at the served cadence", () => {
    const params = {
      levelRules,
      ...baseParams,
      ...ascensionWithOnslaught(100_000),
      currentOnslaughtTokens: 0,
    }
    const fallback = computePlanInsights(params)
    const served = computePlanInsights({ ...params, onslaughtRunsPerDay: 3 })

    expect(served.onslaughtDays).toBeCloseTo(fallback.onslaughtDays / 2)
  })

  it("waits for the plan's Onslaught tokens, not just the project's own, when scoped to a project", () => {
    const tokenGoal = ascensionWithOnslaught(100_000)
    const scoped = computePlanInsights({
      levelRules,
      ...baseParams,
      ...tokenGoal,
      details: [
        ...tokenGoal.details,
        goalDetail({ goalId: "goal-3", goalType: "Rank", config: rankConfig }),
      ],
      priorityByGoalId: new Map([
        ["goal-1", 1],
        ["goal-3", 2],
      ]),
      scopeGoalIds: new Set(["goal-3"]),
      currentOnslaughtTokens: 0,
    })

    // The project's own goal needs no tokens, so it reports none ...
    expect(scoped.onslaughtTokens).toBe(0)
    expect(scoped.onslaughtDays).toBe(0)
    // ... but the goal ranked above it in another project drains the account's token budget, so the
    // project's date cannot precede the wait a whole-plan run would show.
    const own = scoped.estimates.get("goal-3")
    expect(own).toMatchObject({ status: "Estimated" })
    expect(scoped.completionDate! > (own as { date: string }).date).toBe(true)
  })

  it("still extends an existing date past every goal's own date on a shortfall", () => {
    // A generous shop offer clears the 100-shard need in days, while the same need implies ~29
    // Onslaught tokens the account does not hold - so the plan genuinely cannot finish until those
    // tokens accumulate, well after the goal's own farming date.
    const shops: GameCatalogShop[] = [
      {
        id: "guild",
        displayLocation: "guildMerchant",
        refreshWithAdWatch: true,
        allowedRefreshesPerDay: 1,
        slots: [
          {
            variants: [
              {
                reward: { type: "shards_hero1", qty: 50 },
                days: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
                cost: { currency: "guildCredits", amount: 100 },
                maxPurchasesPerDay: 1,
                weight: 1,
                unitId: "hero1",
              },
            ],
          },
        ],
      } as GameCatalogShop,
    ]
    const base = ascensionWithOnslaught(100)
    const result = computePlanInsights({
      levelRules,
      ...baseParams,
      ...base,
      details: [
        goalDetail({
          goalType: "Ascension",
          config: {
            ...base.details[0]!.config,
            acquisitionSources: [
              { kind: "Onslaught", ids: [] },
              { kind: "Shop", ids: ["guild:shards_hero1"] },
            ],
          },
        }),
      ],
      shops,
      currentOnslaughtTokens: 0,
    })

    const goalDate = result.estimates.get("goal-1")?.date
    expect(result.estimates.get("goal-1")).toMatchObject({
      status: "Estimated",
    })
    expect(result.onslaughtDays).toBeGreaterThan(5)
    expect(result.unestimatedGoalCount).toBe(0)
    // Strictly later: this is the extension firing, not the goal's own date passing through.
    expect(result.completionDate! > goalDate!).toBe(true)
  })

  describe("scoped to a project's goals", () => {
    const rankConfig = {
      rank: {
        start: rankIndex(Rank.Stone1),
        startPointFive: false,
        startAppliedUpgrades: 0,
        end: rankIndex(Rank.Stone2),
        endPointFive: false,
        endAppliedUpgrades: 0,
      },
      progression: null,
      ability: null,
      farmingStrategy: "TotalUpgrades" as const,
      acquisitionSources: null,
      farmingLocationIds: null,
      upgrade: null,
    }
    const params = {
      ...baseParams,
      charactersById: new Map([
        ["hero-a", characterView],
        ["hero-b", characterView],
      ]),
      getCharacter: (id: UnitId) => ({ ...character, id }),
      // One raid a day: goal A (globally first) takes day 1, goal B day 2.
      dailyEnergy: 10,
    }
    const details = [
      goalDetail({ goalId: "a", entityId: "hero-a", config: rankConfig }),
      goalDetail({ goalId: "b", entityId: "hero-b", config: rankConfig }),
    ]
    const priorityByGoalId = new Map([
      ["a", 1],
      ["b", 2],
    ])

    it("reports only the project's goals but keeps their place in the one global run", () => {
      const whole = computePlanInsights({
        levelRules,
        ...params,
        details,
        priorityByGoalId,
      })
      const projectB = computePlanInsights({
        levelRules,
        ...params,
        details,
        priorityByGoalId,
        scopeGoalIds: new Set(["b"]),
      })
      const alone = computePlanInsights({
        levelRules,
        ...params,
        details: [details[1]!],
        priorityByGoalId: new Map([["b", 1]]),
      })

      // The aggregates cover project B's goal only ...
      expect(whole.totals.upgradesByRarity).toEqual({ Common: 2 })
      expect(projectB.totals.upgradesByRarity).toEqual({ Common: 1 })
      expect(projectB.unestimatedGoalCount).toBe(0)
      // Every goal's own upgrade count, scope or not: a project card sums its goals' share.
      expect(whole.upgradesToFarmByGoalId).toEqual(
        new Map([
          ["a", 1],
          ["b", 1],
        ])
      )
      expect(projectB.upgradesToFarmByGoalId).toEqual(
        whole.upgradesToFarmByGoalId
      )
      // ... but B's outcome is the global run's: it waits behind A, which a project-only plan hides.
      const inGlobalRun = projectB.estimates.get("b")
      expect(inGlobalRun).toEqual(whole.estimates.get("b"))
      const isolated = alone.estimates.get("b")
      expect(inGlobalRun?.status).toBe("Estimated")
      expect(isolated?.status).toBe("Estimated")
      expect(
        (inGlobalRun as { date: string }).date >
          (isolated as { date: string }).date
      ).toBe(true)
      expect(projectB.completionDate).toBe(
        (inGlobalRun as { date: string }).date
      )
    })

    it("dates each still-missing upgrade by when the global run farms it for the project", () => {
      const whole = computePlanInsights({
        levelRules,
        ...params,
        details,
        priorityByGoalId,
      })
      const projectB = computePlanInsights({
        levelRules,
        ...params,
        details,
        priorityByGoalId,
        scopeGoalIds: new Set(["b"]),
      })

      const [wholeMaterial] = whole.upgradeMaterials
      expect(wholeMaterial?.plan).toMatchObject({
        status: "Planned",
        firstDay: 1,
        lastDay: 2,
        raids: 2,
      })
      // On its own B's material is one day of raids; in the plan it waits a day behind A.
      const [material] = projectB.upgradeMaterials
      expect(material?.days).toBe(1)
      expect(material?.plan).toMatchObject({
        status: "Planned",
        firstDay: 2,
        lastDay: 2,
        doneDate: (projectB.estimates.get("b") as { date: string }).date,
        raids: 1,
        energy: 10,
      })
    })

    it("has nothing to report for a scope holding none of the plan's goals", () => {
      const nothing = computePlanInsights({
        levelRules,
        ...params,
        details,
        priorityByGoalId,
        scopeGoalIds: new Set(["elsewhere"]),
      })

      expect(nothing.totals.upgradesByRarity).toEqual({})
      expect(nothing.completionDate).toBeNull()
      expect(nothing.unestimatedGoalCount).toBe(0)
    })
  })
})
