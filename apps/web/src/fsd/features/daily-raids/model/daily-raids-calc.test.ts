import { describe, expect, it } from "vitest"
import type {
  AscensionCostStorageModel,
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
import type { BattleId } from "@workspace/game-domain"

import { activeProjectMembers } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"
import type {
  FarmingCharacter,
  FarmingUpgrade,
  FlatSupplier,
  EstimateResourceId,
  EstimateUpgrade,
} from "@/entities/goal-farming"

import { selectFarmNodes } from "@/entities/goal-farming"
import type { Battle } from "@/shared/lib"

import {
  availableCampaignBattles,
  campaignEventProgressKey,
  campaignProgressKey,
} from "@/entities/player-data-override"
import type {
  CampaignEventProgressEntry,
  CampaignProgressEntry,
  OnslaughtProgress,
} from "@/entities/player-data-override"
import {
  calculateCombinedResourceUrgency,
  calculateResourceUrgency,
  calculateDailyRaids,
} from "./daily-raids-calc"
import type { DailyRaidsCalculationInput } from "./daily-raids-calc"
import { playerUnitIds } from "./use-daily-raids"

function eventBattle(overrides: {
  id: string
  campaignGroupId: string
  type?: string
  challenge?: boolean
  nodeNumber?: number
  battleIndex?: number
}) {
  return {
    type: "Standard",
    challenge: false,
    nodeNumber: 1,
    battleIndex: 0,
    ...overrides,
  }
}

function standingProgressMap(
  entries: [
    campaignGroupId: string,
    type: string,
    entry: CampaignProgressEntry,
  ][]
): ReadonlyMap<string, CampaignProgressEntry> {
  return new Map(
    entries.map(([campaignGroupId, type, entry]) => [
      campaignProgressKey(campaignGroupId, type),
      entry,
    ])
  )
}

function progressMap(
  entries: [
    campaignGroupId: string,
    type: string,
    entry: Pick<
      CampaignEventProgressEntry,
      "completedBattleCount" | "completedChallengeBattlesIds"
    >,
  ][]
): ReadonlyMap<string, CampaignEventProgressEntry> {
  // Fixtures stand for synced progress unless a test says otherwise.
  return new Map(
    entries.map(([campaignGroupId, type, entry]) => [
      campaignEventProgressKey(campaignGroupId, type),
      {
        ...entry,
        battleSource: "synced",
        challengeSource: "synced",
        syncedBattleCount: entry.completedBattleCount,
      },
    ])
  )
}

const EVENT_CAMPAIGN_IDS = [
  "eventCampaign1",
  "eventCampaign2",
  "eventCampaign3",
  "eventCampaign4",
  "eventCampaign5",
  "eventCampaign6",
]

function goalDetail(overrides: Partial<GoalDetail>): GoalDetail {
  return {
    goalId: "goal-1",
    entityType: "Character",
    entityId: "hero1",
    goalType: "Unlock",
    status: "Active",
    notes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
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
    projectIds: ["project-1"],
    revision: 1,
    globalPriority: 1,
    ...overrides,
  }
}

function member(
  status: GoalDetail["status"],
  priority: number
): { goal: GoalDetail } {
  return {
    goal: goalDetail({
      globalPriority: priority,
      goalId: `${status}-${priority}`,
      entityType: "Character",
      entityId: "hero1",
      goalType: "Rank",
      status,
      notes: null,
      dependsOn: [],
      linkedGoalIds: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    }),
  }
}

describe("daily raid derivation", () => {
  it("derives per-resource urgency after priority-shared inventory allocation", () => {
    const fastId = upgradeIdSchema.parse("fast")
    const slowId = upgradeIdSchema.parse("slow")
    const nodeId = battleIdSchema.parse("B1")
    const upgrade = (id: typeof fastId): FarmingUpgrade => ({
      id,
      label: id,
      rarity: "Common",
      stat: "health",
      crafted: false,
      recipe: [],
      farmLocations: [
        {
          battleId: nodeId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        },
      ],
    })

    const urgency = calculateResourceUrgency(
      [
        {
          goalId: "higher-priority",
          priority: 1,
          needs: [
            { id: fastId, count: 1 },
            { id: slowId, count: 2 },
          ],
        },
        {
          goalId: "lower-priority",
          priority: 2,
          needs: [{ id: fastId, count: 1 }],
        },
      ],
      [{ id: fastId, count: 1 }],
      new Map([
        [fastId, upgrade(fastId)],
        [slowId, upgrade(slowId)],
      ]),
      new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 1,
          },
        ],
      ]),
      60,
      new Date("2026-01-01T00:00:00.000Z")
    )

    expect(urgency.has("higher-priority:fast")).toBe(false)
    expect(urgency.get("higher-priority:slow")).toEqual({
      days: 2,
      energyTotal: 12,
    })
    expect(urgency.get("lower-priority:fast")).toEqual({
      days: 1,
      energyTotal: 6,
    })
  })

  it("rates a staged goal's resource by the first milestone still needing it, not every milestone", () => {
    const wingId = upgradeIdSchema.parse("wing")
    const nodeId = battleIdSchema.parse("B1")
    const urgency = calculateResourceUrgency(
      [
        {
          goalId: "atlacoya",
          priority: 1,
          needs: [{ id: wingId, count: 64 }],
          stages: [
            { target: "G1", needs: [{ id: wingId, count: 28 }] },
            { target: "D3", needs: [{ id: wingId, count: 36 }] },
          ],
        },
      ],
      [{ id: wingId, count: 1 }],
      new Map([
        [
          wingId,
          {
            id: wingId,
            label: wingId,
            rarity: "Common",
            stat: "health",
            crafted: false,
            recipe: [],
            farmLocations: [
              {
                battleId: nodeId,
                guaranteed: true,
                effectiveRate: null,
                numerator: null,
                denominator: null,
                isMythic: false,
              },
            ],
          } satisfies FarmingUpgrade,
        ],
      ]),
      new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 1,
          },
        ],
      ]),
      60,
      new Date("2026-01-01T00:00:00.000Z")
    )

    // G1 needs 28 and 1 is held: 27 raids at 1 a day, not the 63 the whole D3 goal lacks.
    expect(urgency.get("atlacoya:wing")).toEqual({
      days: 27,
      energyTotal: 162,
    })
  })

  it("pools every goal's remaining need per resource for Combine goals", () => {
    const sharedId = upgradeIdSchema.parse("shared")
    const nodeId = battleIdSchema.parse("B1")
    const urgency = calculateCombinedResourceUrgency(
      [
        { goalId: "lower", priority: 2, needs: [{ id: sharedId, count: 2 }] },
        { goalId: "higher", priority: 1, needs: [{ id: sharedId, count: 3 }] },
      ],
      [{ id: sharedId, count: 1 }],
      new Map([
        [
          sharedId,
          {
            id: sharedId,
            label: sharedId,
            rarity: "Common",
            stat: "health",
            crafted: false,
            recipe: [],
            farmLocations: [
              {
                battleId: nodeId,
                guaranteed: true,
                effectiveRate: null,
                numerator: null,
                denominator: null,
                isMythic: false,
              },
            ],
          } satisfies FarmingUpgrade,
        ],
      ]),
      new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 1,
          },
        ],
      ]),
      60,
      new Date("2026-01-01T00:00:00.000Z")
    )

    // 5 needed across both goals, 1 held: 4 raids at 1 a day.
    expect(urgency.get("shared")).toEqual({ days: 4, energyTotal: 24 })
  })

  it("resolves a goal's urgency for a resource with no farm locations when a flat supplier covers it (tacticus-planner-apps#103)", () => {
    const shopOnlyId = upgradeIdSchema.parse("shopOnly")
    const flatSuppliers: FlatSupplier[] = [
      { key: "shop:shopOnly", resourceId: shopOnlyId, supplyOnDay: () => 5 },
    ]

    const urgency = calculateResourceUrgency(
      [
        {
          goalId: "shop-goal",
          priority: 1,
          needs: [{ id: shopOnlyId, count: 10 }],
          flatSuppliers,
        },
      ],
      [],
      new Map(),
      new Map(),
      60,
      new Date("2026-01-01T00:00:00.000Z")
    )

    expect(urgency.get("shop-goal:shopOnly")).toEqual({
      days: 2,
      energyTotal: 0,
    })
  })

  it("includes only the active campaign event alongside standing campaigns", () => {
    const battles = [
      eventBattle({ id: "standing", campaignGroupId: "Octarius" }),
      eventBattle({ id: "active", campaignGroupId: "eventCampaign7" }),
      eventBattle({ id: "inactive", campaignGroupId: "eventCampaign6" }),
    ]
    const eventIds = new Set(["eventCampaign6", "eventCampaign7"])
    const progress = progressMap([
      [
        "eventCampaign7",
        "Standard",
        { completedBattleCount: 0, completedChallengeBattlesIds: [] },
      ],
    ])

    const standing = standingProgressMap([
      ["Octarius", "Standard", { highestCompletedBattleIndex: 1 }],
    ])

    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        "eventCampaign7",
        progress,
        standing
      ).map((battle) => battle.id)
    ).toEqual(["standing", "active"])
    expect(
      availableCampaignBattles(battles, eventIds, null, progress, standing).map(
        (battle) => battle.id
      )
    ).toEqual(["standing"])
  })

  it("excludes an unreached standing campaign battle", () => {
    const battles = [
      eventBattle({
        id: "unreached",
        campaignGroupId: "campaign1",
        battleIndex: 13,
      }),
    ]
    const eventIds = new Set<string>()
    const progress = standingProgressMap([
      ["campaign1", "Standard", { highestCompletedBattleIndex: 10 }],
    ])

    expect(
      availableCampaignBattles(battles, eventIds, null, new Map(), progress)
    ).toEqual([])
  })

  it("keeps the frontier standing campaign battle, which is played manually", () => {
    const battles = [
      eventBattle({
        id: "frontier",
        campaignGroupId: "campaign1",
        battleIndex: 10,
      }),
    ]
    const eventIds = new Set<string>()
    const progress = standingProgressMap([
      ["campaign1", "Standard", { highestCompletedBattleIndex: 10 }],
    ])

    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        null,
        new Map(),
        progress
      ).map((battle) => battle.id)
    ).toEqual(["frontier"])
  })

  it("keeps a standing campaign battle before the frontier", () => {
    const battles = [
      eventBattle({
        id: "reached",
        campaignGroupId: "campaign1",
        battleIndex: 9,
      }),
    ]
    const eventIds = new Set<string>()
    const progress = standingProgressMap([
      ["campaign1", "Standard", { highestCompletedBattleIndex: 10 }],
    ])

    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        null,
        new Map(),
        progress
      ).map((battle) => battle.id)
    ).toEqual(["reached"])
  })

  it("admits no battle for a standing track with no progress entry", () => {
    const battles = [
      eventBattle({
        id: "first",
        campaignGroupId: "campaign2",
        type: "Elite",
        battleIndex: 0,
      }),
      eventBattle({
        id: "second",
        campaignGroupId: "campaign2",
        type: "Elite",
        battleIndex: 1,
      }),
    ]
    const eventIds = new Set<string>()

    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        null,
        new Map(),
        new Map()
      ).map((battle) => battle.id)
    ).toEqual([])
  })

  it("gates a standing challenge battle by the same battleIndex comparison as a non-challenge one", () => {
    const battles = [
      eventBattle({
        id: "challenge-unreached",
        campaignGroupId: "campaign1",
        challenge: true,
        battleIndex: 13,
      }),
      eventBattle({
        id: "challenge-reached",
        campaignGroupId: "campaign1",
        challenge: true,
        battleIndex: 9,
      }),
    ]
    const eventIds = new Set<string>()
    const progress = standingProgressMap([
      ["campaign1", "Standard", { highestCompletedBattleIndex: 10 }],
    ])

    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        null,
        new Map(),
        progress
      ).map((battle) => battle.id)
    ).toEqual(["challenge-reached"])
  })

  it.each(EVENT_CAMPAIGN_IDS)(
    "excludes an unreached Extremis node for %s even though its event is active",
    (campaignGroupId) => {
      const battles = [
        eventBattle({
          id: "extremis-12",
          campaignGroupId,
          type: "Extremis",
          nodeNumber: 12,
        }),
      ]
      const eventIds = new Set([campaignGroupId])
      const progress = progressMap([
        [
          campaignGroupId,
          "Extremis",
          { completedBattleCount: 0, completedChallengeBattlesIds: [] },
        ],
      ])

      expect(
        availableCampaignBattles(battles, eventIds, campaignGroupId, progress)
      ).toEqual([])
    }
  )

  it.each(EVENT_CAMPAIGN_IDS)(
    "keeps a reached Standard node for %s in the same active event",
    (campaignGroupId) => {
      const battles = [
        eventBattle({
          id: "standard-12",
          campaignGroupId,
          type: "Standard",
          nodeNumber: 12,
        }),
      ]
      const eventIds = new Set([campaignGroupId])
      const progress = progressMap([
        [
          campaignGroupId,
          "Standard",
          { completedBattleCount: 15, completedChallengeBattlesIds: [] },
        ],
      ])

      expect(
        availableCampaignBattles(
          battles,
          eventIds,
          campaignGroupId,
          progress
        ).map((battle) => battle.id)
      ).toEqual(["standard-12"])
    }
  )

  it("excludes an event node with no progress entry at all", () => {
    const battles = [
      eventBattle({
        id: "extremis-12",
        campaignGroupId: "eventCampaign1",
        type: "Extremis",
        nodeNumber: 12,
      }),
    ]
    const eventIds = new Set(["eventCampaign1"])

    expect(
      availableCampaignBattles(battles, eventIds, "eventCampaign1", new Map())
    ).toEqual([])
  })

  it("gates a challenge node by exact battle-id membership, not node number", () => {
    const battles = [
      eventBattle({
        id: "AMSC13B",
        campaignGroupId: "eventCampaign1",
        type: "Standard",
        challenge: true,
        nodeNumber: 13,
      }),
    ]
    const eventIds = new Set(["eventCampaign1"])
    const notCompleted = progressMap([
      [
        "eventCampaign1",
        "Standard",
        { completedBattleCount: 30, completedChallengeBattlesIds: [] },
      ],
    ])
    const completed = progressMap([
      [
        "eventCampaign1",
        "Standard",
        { completedBattleCount: 30, completedChallengeBattlesIds: ["AMSC13B"] },
      ],
    ])

    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        "eventCampaign1",
        notCompleted
      )
    ).toEqual([])
    expect(
      availableCampaignBattles(
        battles,
        eventIds,
        "eventCampaign1",
        completed
      ).map((battle) => battle.id)
    ).toEqual(["AMSC13B"])
  })

  it("a goal-pinned farm location that hasn't been reached yields zero farm candidates, not a substitute location", () => {
    const pinnedBattleId = battleIdSchema.parse("AME12")
    const battles = [
      eventBattle({
        id: pinnedBattleId,
        campaignGroupId: "eventCampaign1",
        type: "Extremis",
        nodeNumber: 12,
      }),
    ]
    const eventIds = new Set(["eventCampaign1"])
    const unreached = progressMap([
      [
        "eventCampaign1",
        "Extremis",
        { completedBattleCount: 0, completedChallengeBattlesIds: [] },
      ],
    ])

    // Mirrors use-daily-raids.ts: battlesById is built from availableCampaignBattles' output, so the
    // unreached pinned node never makes it into the map at all.
    const eligibleBattles = availableCampaignBattles(
      battles,
      eventIds,
      "eventCampaign1",
      unreached
    )
    expect(eligibleBattles).toEqual([])
    const battlesById = new Map<BattleId, Battle>()

    const upgradeId: EstimateResourceId = upgradeIdSchema.parse("upgArmU013")
    const upgradesById = new Map<EstimateResourceId, EstimateUpgrade>([
      [
        upgradeId,
        {
          id: upgradeId,
          farmLocations: [
            {
              battleId: pinnedBattleId,
              guaranteed: true,
              effectiveRate: null,
              numerator: null,
              denominator: null,
              isMythic: false,
            },
          ],
        },
      ],
    ])

    const candidates = selectFarmNodes(
      { id: upgradeId, count: 1 },
      upgradesById,
      battlesById,
      [pinnedBattleId]
    )

    expect(candidates).toEqual([])
  })

  it("orders interleaved Character and Machine-of-War goals by global priority alone (RAID-004)", () => {
    const entry = (
      goalId: string,
      entityType: GoalDetail["entityType"],
      globalPriority: number,
      status: GoalDetail["status"] = "Active"
    ): { goal: GoalDetail } => ({
      goal: {
        ...member("Active", 1).goal,
        goalId,
        entityType,
        globalPriority,
        status,
      },
    })

    const result = activeProjectMembers([
      entry("mow-late", "Mow", 4),
      entry("char-first", "Character", 1),
      entry("mow-paused", "Mow", 2, "Paused"),
      entry("char-third", "Character", 3),
    ])

    // No unit-type weighting: the Character goal ahead of the Machine of War stays ahead, the Paused
    // goal keeps its slot only for display and is left out of the run.
    expect(result.map((item) => item.goal.goalId)).toEqual([
      "char-first",
      "char-third",
      "mow-late",
    ])
  })

  it("keeps only Active members and preserves project priority order", () => {
    const result = activeProjectMembers([
      member("Paused", 0),
      member("Active", 8),
      member("Completed", 1),
      member("Archived", 2),
      member("Active", 3),
    ])

    expect(result.map((entry) => entry.goal.globalPriority)).toEqual([3, 8])
    expect(result.every((entry) => entry.goal.status === "Active")).toBe(true)
  })

  it("returns no farmable plan when the selected project has no Active goals", () => {
    expect(
      calculateDailyRaids({
        members: [member("Paused", 1), member("Completed", 2)],
        details: [],
        playerCharacterById: new Map(),
        playerMowById: new Map(),
        inventoryShardById: new Map(),
        inventoryUpgrades: [],
        upgradesById: new Map(),
        battlesById: new Map(),
        charactersById: new Map(),
        mowsById: new Map(),
        ascensionCostsById: new Map(),
        unlockShardCostsById: new Map(),
        getCharacter: () => undefined,
        dailyEnergy: 288,
      })
    ).toBeNull()
  })

  it("derives shard visuals, labels, and progress for a Character unlock", () => {
    const heroId = unitIdSchema.parse("hero1")
    const nodeId = battleIdSchema.parse("B1")
    const detail = goalDetail({ entityId: heroId })
    const character = {
      id: heroId,
      name: "Hero One",
      initialRarity: "Common",
      shardLocations: [
        {
          battleId: nodeId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        },
      ],
    } as unknown as CharacterStorageModel
    const unlockCosts = new Map<string, UnlockShardCostStorageModel>([
      ["Common", { id: "Common", rarity: "Common", shards: 40 }],
    ])

    const result = calculateDailyRaids({
      members: [{ goal: { ...detail, globalPriority: 1 } }],
      details: [detail],
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map([
        [heroId, { unitId: heroId, amount: 5 } as never],
      ]),
      inventoryUpgrades: [],
      upgradesById: new Map(),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 10,
          },
        ],
      ]),
      charactersById: new Map([[heroId, character]]),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: unlockCosts,
      getCharacter: () => undefined,
      dailyEnergy: 60,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    expect(result?.status).toBe("ready")
    if (!result) return
    expect(result.today.entries[0]?.resourceId).toBe("shard:hero1")
    expect(result.resourceLabels.get("shard:hero1")).toBe("Hero One shards")
    expect(result.resourceVisuals.get("shard:hero1")).toEqual({
      kind: "shard",
      unitId: heroId,
    })
    expect(
      result.resourceProgressByDay.get(1)?.get("goal-1:shard:hero1")
    ).toEqual({ owned: 5, target: 40 })
  })

  it("dates the plan past a blocked shop-only Unlock goal and lists it as excluded", () => {
    const heroId = unitIdSchema.parse("hero1")
    const shopOnlyId = unitIdSchema.parse("kharn")
    const nodeId = battleIdSchema.parse("B1")
    const farmable = goalDetail({ goalId: "farmable", entityId: heroId })
    const shopOnly = goalDetail({ goalId: "shop-only", entityId: shopOnlyId })
    const character = (id: string, battleIds: BattleId[]) =>
      ({
        id,
        name: id,
        initialRarity: "Common",
        shardLocations: battleIds.map((battleId) => ({
          battleId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        })),
      }) as unknown as CharacterStorageModel

    const result = calculateDailyRaids({
      members: [
        { goal: { ...farmable, globalPriority: 1 } },
        { goal: { ...shopOnly, globalPriority: 2 } },
      ],
      details: [farmable, shopOnly],
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades: [],
      upgradesById: new Map(),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 10,
          },
        ],
      ]),
      charactersById: new Map([
        [heroId, character(heroId, [nodeId])],
        [shopOnlyId, character(shopOnlyId, [])],
      ]),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: new Map<string, UnlockShardCostStorageModel>([
        ["Common", { id: "Common", rarity: "Common", shards: 10 }],
      ]),
      getCharacter: () => undefined,
      dailyEnergy: 60,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    expect(result?.status).toBe("ready")
    if (!result) return
    expect(result.blockedGoals.map((goal) => goal.goalId)).toEqual([
      "shop-only",
    ])
    expect(result.planSummary.completionDate).toBe("2026-01-01")
    expect(result.planSummary.excludedGoalIds).toEqual(["shop-only"])
  })

  it("drops an already-owned Unlock goal from the plan instead of farming it (fix-goal-progress-consistency)", () => {
    const heroId = unitIdSchema.parse("hero1")
    const nodeId = battleIdSchema.parse("B1")
    const detail = goalDetail({ entityId: heroId })
    const character = {
      id: heroId,
      name: "Hero One",
      initialRarity: "Common",
      shardLocations: [
        {
          battleId: nodeId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        },
      ],
    } as unknown as CharacterStorageModel
    const unlockCosts = new Map<string, UnlockShardCostStorageModel>([
      ["Common", { id: "Common", rarity: "Common", shards: 40 }],
    ])

    const result = calculateDailyRaids({
      members: [{ goal: { ...detail, globalPriority: 1 } }],
      details: [detail],
      playerCharacterById: new Map([[heroId, { unitId: heroId } as never]]),
      playerMowById: new Map(),
      inventoryShardById: new Map([
        [heroId, { unitId: heroId, amount: 5 } as never],
      ]),
      inventoryUpgrades: [],
      upgradesById: new Map(),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 10,
          },
        ],
      ]),
      charactersById: new Map([[heroId, character]]),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: unlockCosts,
      getCharacter: () => undefined,
      dailyEnergy: 60,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    expect(result).toBeNull()
  })

  it("shortens the Raids Plan schedule when a Shop source supplements the campaign farm (tacticus-planner-apps#103)", () => {
    const heroId = unitIdSchema.parse("hero1")
    const nodeId = battleIdSchema.parse("B1")
    const character = {
      id: heroId,
      name: "Hero One",
      initialRarity: "Common",
      shardLocations: [
        {
          battleId: nodeId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        },
      ],
    } as unknown as CharacterStorageModel
    const battlesById = new Map([
      [
        nodeId,
        {
          campaignGroupId: campaignIdSchema.parse("CG1"),
          type: "Normal",
          challenge: false,
          nodeNumber: 1,
          battleIndex: 0,
          energyCost: 6,
          dailyAttempts: 999,
        },
      ],
    ])
    const ascensionCostsById = new Map<string, AscensionCostStorageModel>([
      [
        "Common:OneStar",
        {
          id: "Common:OneStar",
          progression: "Common:OneStar",
          shards: 20,
          mythicShards: 0,
          orbs: 0,
          orbRarity: null,
        },
      ],
    ])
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
      },
    ]
    const baseInput = {
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades: [],
      upgradesById: new Map(),
      battlesById,
      charactersById: new Map([[heroId, character]]),
      mowsById: new Map(),
      ascensionCostsById,
      unlockShardCostsById: new Map<string, UnlockShardCostStorageModel>(),
      getCharacter: () => undefined,
      dailyEnergy: 36,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    }

    const detail = goalDetail({
      goalType: "Ascension",
      entityId: heroId,
      config: {
        rank: null,
        progression: { start: "Common:None", end: "Common:OneStar" },
        ability: null,
        farmingStrategy: "TotalUpgrades",
        farmingLocationIds: null,
        upgrade: null,
        acquisitionSources: [{ kind: "Campaign", ids: [nodeId] }],
      },
    })
    const campaignOnly = calculateDailyRaids({
      ...baseInput,
      members: [{ goal: { ...detail, globalPriority: 1 } }],
      details: [detail],
    })

    const detailWithShop = goalDetail({
      goalType: "Ascension",
      entityId: heroId,
      config: {
        rank: null,
        progression: { start: "Common:None", end: "Common:OneStar" },
        ability: null,
        farmingStrategy: "TotalUpgrades",
        farmingLocationIds: null,
        upgrade: null,
        acquisitionSources: [
          { kind: "Campaign", ids: [nodeId] },
          { kind: "Shop", ids: ["guild:shards_hero1"] },
        ],
      },
    })
    const withShop = calculateDailyRaids({
      ...baseInput,
      members: [{ goal: { ...detailWithShop, globalPriority: 1 } }],
      details: [detailWithShop],
      shops,
    })

    expect(campaignOnly?.status).toBe("ready")
    expect(withShop?.status).toBe("ready")
    if (!campaignOnly || !withShop) {
      return
    }
    expect(withShop.planSummary.totalDays).toBeLessThan(
      campaignOnly.planSummary.totalDays
    )
    expect(withShop.planSummary.totalEnergy).toBeLessThan(
      campaignOnly.planSummary.totalEnergy
    )
  })

  it("totals a unit's shards over goals that split its stars, as the plan farms them", () => {
    const heroId = unitIdSchema.parse("hero1")
    const nodeId = battleIdSchema.parse("B1")
    const step = (progression: string, shards: number) =>
      [
        progression,
        {
          id: progression,
          progression,
          shards,
          mythicShards: 0,
          orbs: 0,
          orbRarity: null,
        } as AscensionCostStorageModel,
      ] as const
    const goals = (["Common:OneStar", "Common:TwoStars"] as const).map(
      (end, index) =>
        goalDetail({
          goalId: `to-${index + 1}`,
          goalType: "Ascension",
          entityId: heroId,
          globalPriority: index + 1,
          config: {
            rank: null,
            progression: { start: "Common:None", end },
            ability: null,
            farmingStrategy: "TotalUpgrades",
            farmingLocationIds: null,
            upgrade: null,
            acquisitionSources: [{ kind: "Campaign", ids: [nodeId] }],
          },
        })
    )
    const result = calculateDailyRaids({
      members: goals.map((goal) => ({ goal })),
      details: goals,
      playerCharacterById: new Map([[heroId, { shards: 5 } as never]]),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades: [],
      upgradesById: new Map(),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 20,
          },
        ],
      ]),
      charactersById: new Map([
        [
          heroId,
          {
            id: heroId,
            name: "Hero One",
            initialRarity: "Common",
            shardLocations: [{ battleId: nodeId, guaranteed: true }],
          } as unknown as CharacterStorageModel,
        ],
      ]),
      mowsById: new Map(),
      ascensionCostsById: new Map([
        step("Common:OneStar", 10),
        step("Common:TwoStars", 25),
      ]),
      unlockShardCostsById: new Map(),
      getCharacter: () => undefined,
      dailyEnergy: 120,
      quickFilters: { fewerRaids: false, combineGoals: true },
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    if (result?.status !== "ready") throw new Error("not ready")
    // 10 + 25 shards to two stars, 5 held: 30 to farm, 20 on the first day.
    expect([...result.resourceTotals.values()]).toEqual([
      { owned: 5, target: 35 },
    ])
    expect(
      result.planDays.map(({ day }) => [
        ...result.combinedProgressByDay!.get(day)!.values(),
      ])
    ).toEqual([
      [{ owned: 5, target: 35, goalIds: ["to-1", "to-2"] }],
      [{ owned: 25, target: 35, goalIds: ["to-2"] }],
    ])
  })

  describe("goals with nothing left to raid (REQ-360)", () => {
    const unitId = unitIdSchema.parse("unit1")
    const heroId = unitIdSchema.parse("hero2")
    const nodeId = battleIdSchema.parse("B1")
    const ascension = (
      acquisitionSources: GoalDetail["config"]["acquisitionSources"],
      overrides: Partial<GoalDetail> = {}
    ) =>
      goalDetail({
        goalType: "Ascension",
        entityId: unitId,
        config: {
          rank: null,
          progression: { start: "Common:None", end: "Common:OneStar" },
          ability: null,
          farmingStrategy: "TotalUpgrades",
          farmingLocationIds: null,
          upgrade: null,
          acquisitionSources,
        },
        ...overrides,
      })
    const character = (id: string) =>
      ({
        id,
        name: id,
        alliance: "Imperial",
        initialRarity: "Common",
        shardLocations: [{ battleId: nodeId, guaranteed: true }],
      }) as unknown as CharacterStorageModel
    const run = (
      details: GoalDetail[],
      overrides: Partial<DailyRaidsCalculationInput> = {}
    ) =>
      calculateDailyRaids({
        members: details.map((goal) => ({ goal })),
        details,
        playerCharacterById: new Map(),
        playerMowById: new Map(),
        inventoryShardById: new Map(),
        inventoryUpgrades: [],
        upgradesById: new Map(),
        battlesById: new Map([
          [
            nodeId,
            {
              campaignGroupId: campaignIdSchema.parse("CG1"),
              type: "Normal",
              challenge: false,
              nodeNumber: 1,
              battleIndex: 0,
              energyCost: 6,
              dailyAttempts: 5,
            },
          ],
        ]),
        charactersById: new Map([
          [unitId, character(unitId)],
          [heroId, character(heroId)],
        ]),
        mowsById: new Map([
          [
            unitId,
            {
              id: unitId,
              name: "Machine",
              alliance: "Imperial",
            } as unknown as MowStorageModel,
          ],
        ]),
        ascensionCostsById: new Map([
          [
            "Common:OneStar",
            {
              id: "Common:OneStar",
              progression: "Common:OneStar",
              shards: 12,
              mythicShards: 0,
              orbs: 0,
              orbRarity: null,
            },
          ],
        ]),
        unlockShardCostsById: new Map(),
        getCharacter: () => undefined,
        dailyEnergy: 288,
        // 4 shards a run at Common, 1.5 runs a day: 6 shards a day.
        onslaughtProgress: {
          imperial: { sector: "Gold", tier: 3, isSet: true },
        } as unknown as OnslaughtProgress,
        onslaughtRewards: [
          {
            id: "Gold-3",
            sector: "Gold",
            tier: 3,
            regular: [{ min: 4, max: 4 }],
            mythic: { min: 1, max: 1 },
          },
        ] as unknown as OnslaughtRewardStorageModel[],
        onslaughtRunsPerDay: 1.5,
        referenceDate: new Date("2026-01-01T00:00:00.000Z"),
        ...overrides,
      })
    const onslaught = [{ kind: "Onslaught" as const, ids: [] }]
    // Onslaught only supplies a unit the player owns.
    const owned = new Map([[unitId, { shards: 0 } as never]])
    const dayOneRuns = [{ goalId: "goal-1", runs: 1.5, expectedShards: 6 }]

    it.each(["Character", "Mow"] as const)(
      "plans a %s Ascension goal that only Onslaught supplies",
      (entityType) => {
        const result = run([ascension(onslaught, { entityType })], {
          [entityType === "Mow" ? "playerMowById" : "playerCharacterById"]:
            owned,
        })

        if (result?.status !== "ready") throw new Error("not ready")
        expect(result.today.entries).toEqual([])
        expect(result.today.onslaughtEntries).toEqual(dayOneRuns)
        expect(
          result.planDays.map((day) => day.onslaughtEntries.length)
        ).toEqual([1, 1])
        expect(result.planSummary).toMatchObject({
          totalDays: 2,
          totalEnergy: 0,
          completionDate: "2026-01-02",
        })
      }
    )

    it("keeps today's Onslaught runs, and tomorrow's raids, once every node is raided out today", () => {
      const result = run(
        [
          ascension(onslaught),
          ascension([{ kind: "Campaign", ids: [nodeId] }], {
            goalId: "goal-2",
            entityId: heroId,
            globalPriority: 2,
          }),
        ],
        {
          playerCharacterById: owned,
          attemptsLeftByBattle: new Map([[nodeId, 0]]),
          energyUsedToday: 30,
        }
      )

      if (result?.status !== "ready") throw new Error("not ready")
      expect(result.today.entries).toEqual([])
      expect(result.bonus.entries).toEqual([])
      expect(result.today.onslaughtEntries).toEqual(dayOneRuns)
      expect(result.planDays[1]!.entries).toMatchObject([{ goalId: "goal-2" }])
    })

    describe("a locked character (REQ-370)", () => {
      // hero is owned and next in line; unit1 is locked, and its shards drop at 5 a day.
      const heroNext = ascension(onslaught, {
        goalId: "goal-2",
        entityId: heroId,
        globalPriority: 3,
      })
      const heroOwned = {
        playerCharacterById: new Map([[heroId, { shards: 0 } as never]]),
        unlockShardCostsById: new Map([
          ["Common", { id: "Common", rarity: "Common", shards: 10 } as never],
        ]),
      }
      const runsPerDay = (result: ReturnType<typeof run>) => {
        if (result?.status !== "ready") throw new Error("not ready")
        return result.planDays.map((day) =>
          day.onslaughtEntries.map((entry) => entry.goalId)
        )
      }

      const unlock = (globalPriority: number) =>
        ascension([{ kind: "Campaign", ids: [nodeId] }], {
          goalId: "unlock",
          goalType: "Unlock",
          globalPriority,
        })
      const waiting = ascension(onslaught, { globalPriority: 2 })

      it("gets no runs until the day after its Unlock goal, and the next goal takes them", () => {
        const result = run([unlock(1), waiting, heroNext], heroOwned)

        // 10 shards at 5 a day: unlocked on Day 2, so its two days of runs start on Day 3.
        expect(runsPerDay(result)).toEqual([
          ["goal-2"],
          ["goal-2"],
          ["goal-1"],
          ["goal-1"],
        ])
      })

      it.each([false, true])(
        "keeps the Unlock goal's raids beside an Onslaught-only Ascension goal ranked above it (Combine goals %s)",
        (combineGoals) => {
          const result = run([unlock(4), waiting, heroNext], {
            ...heroOwned,
            quickFilters: { combineGoals, fewerRaids: false },
          })

          if (result?.status !== "ready") throw new Error("not ready")
          const raided = result.planDays.flatMap((day) => day.entries)
          expect(new Set(raided.map((entry) => entry.goalId))).toEqual(
            new Set(["unlock"])
          )
          expect(result.blockedGoals).toEqual([])
        }
      )

      it("gets no runs at all without an Unlock goal", () => {
        const result = run([ascension(onslaught), heroNext], heroOwned)

        expect(runsPerDay(result)).toEqual([["goal-2"], ["goal-2"]])
      })
    })

    it("plans a goal that only a shop supplies, also on a day the shop has no offer", () => {
      const result = run(
        [ascension([{ kind: "Shop", ids: ["guild:shards_unit1"] }])],
        {
          shops: [
            {
              id: "guild",
              displayLocation: "guildMerchant",
              refreshWithAdWatch: true,
              allowedRefreshesPerDay: 1,
              slots: [
                {
                  variants: [
                    {
                      reward: { type: "shards_unit1", qty: 12 },
                      days: ["FRI"],
                      cost: { currency: "guildCredits", amount: 100 },
                      maxPurchasesPerDay: 1,
                      weight: 1,
                      unitId: "unit1",
                    },
                  ],
                },
              ],
            },
          ],
        }
      )

      // 2026-01-01 is a Thursday: nothing today, the offer comes tomorrow.
      if (result?.status !== "ready") throw new Error("not ready")
      expect(result.planDays.map((day) => day.shopEntries.length)).toEqual([
        0, 1,
      ])
    })

    it("has no plan when the goal's shards are already held", () => {
      expect(
        run([ascension(onslaught)], {
          playerCharacterById: new Map([[unitId, { shards: 12 } as never]]),
        })
      ).toBeNull()
    })
  })

  it("does not invent a shard farm for a MoW unlock without catalog shard data", () => {
    const mowId = unitIdSchema.parse("mow1")
    const detail = goalDetail({ entityType: "Mow", entityId: mowId })

    expect(
      calculateDailyRaids({
        members: [{ goal: { ...detail, globalPriority: 1 } }],
        details: [detail],
        playerCharacterById: new Map(),
        playerMowById: new Map(),
        inventoryShardById: new Map(),
        inventoryUpgrades: [],
        upgradesById: new Map(),
        battlesById: new Map(),
        charactersById: new Map(),
        mowsById: new Map([
          [mowId, { id: mowId, name: "Machine" } as MowStorageModel],
        ]),
        ascensionCostsById: new Map(),
        unlockShardCostsById: new Map(),
        getCharacter: () => undefined,
        dailyEnergy: 60,
      })
    ).toBeNull()
  })

  it("partitions player-data lookups by unit entity type", () => {
    expect(
      playerUnitIds([
        { entityType: "Character", entityId: "hero1" },
        { entityType: "Character", entityId: "hero1" },
        { entityType: "Mow", entityId: "mow1" },
      ])
    ).toEqual({
      characterIds: [unitIdSchema.parse("hero1")],
      mowIds: [unitIdSchema.parse("mow1")],
    })
  })

  it("shares crafted inventory by priority and keeps Today identical to Plan Day 1", () => {
    const heroId = unitIdSchema.parse("hero1")
    const craftedId = upgradeIdSchema.parse("crafted")
    const baseId = upgradeIdSchema.parse("base")
    const nodeId = battleIdSchema.parse("B1")
    const character: FarmingCharacter = {
      id: heroId,
      name: "Synthetic hero",
      rankUpUpgrades: [{ rank: Rank.Stone1, upgradeIds: [craftedId] }],
    }
    const baseUpgrade = {
      id: baseId,
      label: "Base",
      rarity: "Common",
      stat: "health",
      crafted: false,
      recipe: [],
      farmLocations: [
        {
          battleId: nodeId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        },
      ],
    } as FarmingUpgrade
    const craftedUpgrade = {
      ...baseUpgrade,
      id: craftedId,
      label: "Crafted",
      crafted: true,
      recipe: [{ material: baseId, count: 2 }],
      farmLocations: [],
    } as FarmingUpgrade
    // Three different characters sharing one crafted-inventory pool — the same character can't hold three
    // identical Rank targets (an exact duplicate), and one character's overlapping targets share slots
    // instead (see the rank-milestone tests below).
    const details = ["neurothrope", "ahriman", "abraxas"].map((goalId) =>
      goalDetail({
        goalId,
        entityId: unitIdSchema.parse(`hero-${goalId}`),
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
      })
    )

    const result = calculateDailyRaids({
      members: details.map((detail, index) => ({
        goal: { ...detail, globalPriority: index + 1 },
      })),
      details,
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades: [{ upgradeId: craftedId, amount: 1 }],
      upgradesById: new Map([
        [craftedId, craftedUpgrade],
        [baseId, baseUpgrade],
      ]),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 10,
            dailyAttempts: 999,
          },
        ],
      ]),
      charactersById: new Map(),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: new Map(),
      getCharacter: () => character,
      dailyEnergy: 100,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    expect(result?.status).toBe("ready")
    if (!result) return
    expect(result.today).toEqual(result.planDays[0])
    expect(result.today.entries).toEqual([
      expect.objectContaining({ goalId: "ahriman", itemsFarmed: 2 }),
      expect.objectContaining({ goalId: "abraxas", itemsFarmed: 2 }),
    ])
    expect(
      result.today.entries.some((entry) => entry.goalId === "neurothrope")
    ).toBe(false)
  })

  it("charges overlapping Rank milestones for one character once, so Today does not farm the shared slot twice", () => {
    const heroId = unitIdSchema.parse("hero1")
    const baseA = upgradeIdSchema.parse("baseA")
    const baseB = upgradeIdSchema.parse("baseB")
    const nodeId = battleIdSchema.parse("B1")
    const character: FarmingCharacter = {
      id: heroId,
      name: "Synthetic hero",
      rankUpUpgrades: [
        { rank: Rank.Stone1, upgradeIds: [baseA] },
        { rank: Rank.Stone2, upgradeIds: [baseB] },
      ],
    }
    const base = (id: typeof baseA, label: string) =>
      ({
        id,
        label,
        rarity: "Common",
        stat: "health",
        crafted: false,
        recipe: [],
        farmLocations: [
          {
            battleId: nodeId,
            guaranteed: true,
            effectiveRate: null,
            numerator: null,
            denominator: null,
            isMythic: false,
          },
        ],
      }) as FarmingUpgrade
    const rankGoal = (goalId: string, end: number) =>
      goalDetail({
        goalId,
        entityId: heroId,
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
    // near: rank0 -> rank1 needs baseA. far: rank0 -> rank2 needs baseA + baseB, baseA being shared.
    const details = [rankGoal("near", 1), rankGoal("far", 2)]

    const result = calculateDailyRaids({
      members: details.map((detail, index) => ({
        goal: { ...detail, globalPriority: index + 1 },
      })),
      details,
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades: [],
      upgradesById: new Map([
        [baseA, base(baseA, "A")],
        [baseB, base(baseB, "B")],
      ]),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 10,
            dailyAttempts: 999,
          },
        ],
      ]),
      charactersById: new Map(),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: new Map(),
      getCharacter: () => character,
      dailyEnergy: 100,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    expect(result?.status).toBe("ready")
    if (!result) return
    const farmed = (goalId: string) =>
      result.today.entries
        .filter((entry) => entry.goalId === goalId)
        .reduce((total, entry) => total + entry.itemsFarmed, 0)
    expect(farmed("near")).toBe(1) // baseA
    expect(farmed("far")).toBe(1) // baseB only — baseA is already claimed by the earlier milestone
    expect(result.today).toEqual(result.planDays[0])
  })

  it("keeps a mixed Rank goal's farmable work and reports its blocker with no completion date (PLAN-014)", () => {
    const heroId = unitIdSchema.parse("hero1")
    const farmable = upgradeIdSchema.parse("farmable")
    const noSource = upgradeIdSchema.parse("noSource")
    const nodeId = battleIdSchema.parse("B1")
    const character: FarmingCharacter = {
      id: heroId,
      name: "Synthetic hero",
      rankUpUpgrades: [{ rank: Rank.Stone1, upgradeIds: [farmable, noSource] }],
    }
    const upgrade = (id: typeof farmable, withNode: boolean) =>
      ({
        id,
        label: id,
        rarity: "Common",
        stat: "health",
        crafted: false,
        recipe: [],
        farmLocations: withNode
          ? [
              {
                battleId: nodeId,
                guaranteed: true,
                effectiveRate: null,
                numerator: null,
                denominator: null,
                isMythic: false,
              },
            ]
          : [],
      }) as FarmingUpgrade
    const detail = goalDetail({
      goalId: "mixed",
      entityId: heroId,
      goalType: "Rank",
      config: {
        rank: {
          start: rankIndex(Rank.Stone1),
          startPointFive: false,
          startAppliedUpgrades: 0,
          end: rankIndex(rankOrder[1]!),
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

    const result = calculateDailyRaids({
      members: [{ goal: { ...detail, globalPriority: 1 } }],
      details: [detail],
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades: [],
      upgradesById: new Map([
        [farmable, upgrade(farmable, true)],
        [noSource, upgrade(noSource, false)],
      ]),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 6,
            dailyAttempts: 999,
          },
        ],
      ]),
      charactersById: new Map(),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: new Map(),
      getCharacter: () => character,
      dailyEnergy: 100,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })

    expect(result?.status).toBe("ready")
    if (!result) return
    expect(result.today.entries.map((entry) => entry.resourceId)).toEqual([
      farmable,
    ])
    expect(result.today).toEqual(result.planDays[0])
    expect(result.blockedGoals).toEqual([
      {
        goalId: "mixed",
        partial: true,
        blockers: [
          { resourceId: noSource, reason: "NoFarmLocation", remaining: 1 },
        ],
      },
    ])
    expect(result.planSummary.completionDate).toBeNull()
  })

  it("returns the HSE farm list only when given the event inputs, picking the point-earning node where Today keeps the efficient one, and leaves Today, Bonus and the Plan untouched", () => {
    const heroId = unitIdSchema.parse("hero1")
    const baseId = upgradeIdSchema.parse("base")
    const nodeA = battleIdSchema.parse("A")
    const nodeB = battleIdSchema.parse("B")
    const location = (battleId: typeof nodeA, expectedGold: number) => ({
      battleId,
      guaranteed: true,
      effectiveRate: null,
      numerator: null,
      denominator: null,
      isMythic: false,
      expectedGold,
    })
    const baseUpgrade = {
      id: baseId,
      label: "Base",
      rarity: "Common",
      stat: "health",
      crafted: false,
      recipe: [],
      farmLocations: [location(nodeA, 1), location(nodeB, 9)],
    } as FarmingUpgrade
    const node = (): Battle => ({
      campaignGroupId: campaignIdSchema.parse("CG1"),
      type: "Normal",
      challenge: false,
      nodeNumber: 1,
      battleIndex: 0,
      energyCost: 10,
      dailyAttempts: 999,
    })
    const detail = goalDetail({
      goalId: "g1",
      entityId: heroId,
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
    })
    const run = (eventFarm?: DailyRaidsCalculationInput["eventFarm"]) =>
      calculateDailyRaids({
        members: [{ goal: { ...detail, globalPriority: 1 } }],
        details: [detail],
        playerCharacterById: new Map(),
        playerMowById: new Map(),
        inventoryShardById: new Map(),
        inventoryUpgrades: [],
        upgradesById: new Map([[baseId, baseUpgrade]]),
        battlesById: new Map([
          [nodeA, node()],
          [nodeB, node()],
        ]),
        charactersById: new Map(),
        mowsById: new Map(),
        ascensionCostsById: new Map(),
        unlockShardCostsById: new Map(),
        getCharacter: () => ({
          id: heroId,
          name: "Synthetic hero",
          rankUpUpgrades: [{ rank: Rank.Stone1, upgradeIds: [baseId] }],
        }),
        dailyEnergy: 100,
        referenceDate: new Date("2026-01-01T00:00:00.000Z"),
        eventFarm,
      })

    const plain = run()
    // Only node A earns event points; Today still prefers B (higher expected gold on the tie).
    const withEvent = run({
      pointsByBattleId: new Map([[nodeA, 3]]),
      attemptsLeftByBattle: new Map(),
      energyBudget: 100,
    })
    expect(plain?.status).toBe("ready")
    expect(withEvent?.status).toBe("ready")
    if (plain?.status !== "ready" || withEvent?.status !== "ready") return
    expect(plain.eventFarm).toBeUndefined()
    expect(withEvent.eventFarm?.rows.map((row) => row.battleId)).toEqual([
      nodeA,
    ])
    expect(withEvent.eventFarm?.totalPoints).toBeGreaterThan(0)
    expect(withEvent.today.entries.map((entry) => entry.battleId)).toEqual([
      nodeB,
    ])
    // Nothing else in the result moves: the event inputs are a pure add-on.
    expect({ ...withEvent, eventFarm: undefined }).toEqual(plain)
  })

  it("runs Today again under the HRE mission's node rules, leaving Today untouched", () => {
    const heroId = unitIdSchema.parse("hero1")
    const baseId = upgradeIdSchema.parse("base")
    const nodeA = battleIdSchema.parse("A")
    const nodeB = battleIdSchema.parse("B")
    const location = (battleId: typeof nodeA, expectedGold: number) => ({
      battleId,
      guaranteed: true,
      effectiveRate: null,
      numerator: null,
      denominator: null,
      isMythic: false,
      expectedGold,
    })
    const baseUpgrade = {
      id: baseId,
      label: "Base",
      rarity: "Common",
      stat: "health",
      crafted: false,
      recipe: [],
      farmLocations: [location(nodeA, 1), location(nodeB, 9)],
    } as FarmingUpgrade
    const node = (): Battle => ({
      campaignGroupId: campaignIdSchema.parse("CG1"),
      type: "Normal",
      challenge: false,
      nodeNumber: 1,
      battleIndex: 0,
      energyCost: 10,
      dailyAttempts: 999,
    })
    const detail = goalDetail({
      goalId: "g1",
      entityId: heroId,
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
    })
    const run = (missionToday?: DailyRaidsCalculationInput["missionToday"]) =>
      calculateDailyRaids({
        members: [{ goal: { ...detail, globalPriority: 1 } }],
        details: [detail],
        playerCharacterById: new Map(),
        playerMowById: new Map(),
        inventoryShardById: new Map(),
        inventoryUpgrades: [],
        upgradesById: new Map([[baseId, baseUpgrade]]),
        battlesById: new Map([
          [nodeA, node()],
          [nodeB, node()],
        ]),
        charactersById: new Map(),
        mowsById: new Map(),
        ascensionCostsById: new Map(),
        unlockShardCostsById: new Map(),
        getCharacter: () => ({
          id: heroId,
          name: "Synthetic hero",
          rankUpUpgrades: [{ rank: Rank.Stone1, upgradeIds: [baseId] }],
        }),
        dailyEnergy: 100,
        referenceDate: new Date("2026-01-01T00:00:00.000Z"),
        missionToday,
      })

    const plain = run()
    // Today keeps B (more gold on the tie); the mission only counts A, so its run farms there.
    const filtered = run({ nodeFilter: (battleId) => battleId === nodeA })
    const preferred = run({ preferredBattleIds: new Set([nodeA]) })
    if (
      plain?.status !== "ready" ||
      filtered?.status !== "ready" ||
      preferred?.status !== "ready"
    ) {
      throw new Error("expected ready plans")
    }
    expect(plain.missionTodayEntries).toBeUndefined()
    expect(plain.today.entries.map((entry) => entry.battleId)).toEqual([nodeB])
    for (const result of [filtered, preferred]) {
      expect(
        result.missionTodayEntries?.map((entry) => entry.battleId)
      ).toEqual([nodeA])
      expect({ ...result, missionTodayEntries: undefined }).toEqual(plain)
    }
  })
})

describe("Upgrade goals in the plan", () => {
  const heroId = unitIdSchema.parse("hero1")
  const baseA = upgradeIdSchema.parse("baseA")
  const baseB = upgradeIdSchema.parse("baseB")
  const nodeId = battleIdSchema.parse("B1")
  const farmable = (id: typeof baseA) =>
    ({
      id,
      label: id,
      rarity: "Common",
      stat: "health",
      crafted: false,
      recipe: [],
      farmLocations: [
        {
          battleId: nodeId,
          guaranteed: true,
          effectiveRate: null,
          numerator: null,
          denominator: null,
          isMythic: false,
        },
      ],
    }) as FarmingUpgrade
  const upgradeGoal = (
    goalId: string,
    upgradeId: typeof baseA,
    quantity: number,
    priority: number,
    status = "Active"
  ) => {
    const detail = goalDetail({
      goalId,
      entityId: heroId,
      goalType: "Upgrade",
      status: status as GoalDetail["status"],
      config: {
        rank: null,
        progression: null,
        ability: null,
        farmingStrategy: "TotalUpgrades",
        acquisitionSources: null,
        farmingLocationIds: null,
        upgrade: {
          targets: [{ upgradeId, quantity }],
          rankRange: null,
          activeRange: null,
          passiveRange: null,
        },
      },
    })
    return { ...detail, globalPriority: priority }
  }
  const run = (
    details: GoalDetail[],
    inventoryUpgrades: { upgradeId: typeof baseA; amount: number }[] = [],
    dailyEnergy = 100,
    combineGoals = false
  ) => {
    const result = calculateDailyRaids({
      quickFilters: { fewerRaids: false, combineGoals },
      members: details.map((detail) => ({ goal: detail })),
      details,
      playerCharacterById: new Map(),
      playerMowById: new Map(),
      inventoryShardById: new Map(),
      inventoryUpgrades,
      upgradesById: new Map([
        [baseA, farmable(baseA)],
        [baseB, farmable(baseB)],
      ]),
      battlesById: new Map([
        [
          nodeId,
          {
            campaignGroupId: campaignIdSchema.parse("CG1"),
            type: "Normal",
            challenge: false,
            nodeNumber: 1,
            battleIndex: 0,
            energyCost: 10,
            dailyAttempts: 999,
          },
        ],
      ]),
      charactersById: new Map(),
      mowsById: new Map(),
      ascensionCostsById: new Map(),
      unlockShardCostsById: new Map(),
      getCharacter: () => undefined,
      dailyEnergy,
      referenceDate: new Date("2026-01-01T00:00:00.000Z"),
    })
    return result
  }
  const ready = (...args: Parameters<typeof run>) => {
    const result = run(...args)
    if (result?.status !== "ready") throw new Error("not ready")
    return result
  }
  const farmedFor = (
    entries: { goalId: string; itemsFarmed: number }[],
    goalId: string
  ) =>
    entries
      .filter((entry) => entry.goalId === goalId)
      .reduce((total, entry) => total + entry.itemsFarmed, 0)

  it("appears in Today and Plan Day 1", () => {
    const result = ready([upgradeGoal("up", baseA, 5, 1)])
    expect(farmedFor(result.today.entries, "up")).toBe(5)
    expect(result.today).toEqual(result.planDays[0])
  })

  it("carries a non-empty entityId for a Machine of War goal too", () => {
    const goal = {
      ...upgradeGoal("mow-up", baseA, 2, 1),
      entityType: "Mow" as const,
      entityId: "mow1",
    }
    expect(goal.entityId).not.toBe("")
    const result = ready([goal])
    expect(farmedFor(result.today.entries, "mow-up")).toBe(2)
  })

  it("is ordered by priority and spills to later days after higher-priority goals", () => {
    const result = ready(
      [upgradeGoal("low", baseB, 5, 2), upgradeGoal("high", baseA, 5, 1)],
      [],
      50
    )
    expect(farmedFor(result.today.entries, "high")).toBe(5)
    expect(farmedFor(result.today.entries, "low")).toBe(0)
    expect(farmedFor(result.planDays[1]!.entries, "low")).toBe(5)
  })

  it("pools the Plan too with Combine goals, so Day 1 matches Today and counts every goal", () => {
    // 3 raids a day. The 8 baseB held cover "low", so only "last" still needs it.
    const goals = [
      upgradeGoal("high", baseA, 5, 1),
      upgradeGoal("low", baseB, 8, 2),
      upgradeGoal("last", baseB, 4, 3),
    ]
    const stock = [{ upgradeId: baseB, amount: 8 }]
    const byPriority = ready(goals, stock, 30)
    const combined = ready(goals, stock, 30, true)

    expect(byPriority.combinedProgressByDay).toBeUndefined()
    expect(combined.today).toEqual(combined.planDays[0])
    expect(
      combined.planDays.map((day) =>
        [...(combined.combinedProgressByDay?.get(day.day) ?? [])].map(
          ([id, { owned, target, goalIds }]) => [id, owned, target, goalIds]
        )
      )
    ).toEqual([
      [[baseA, 0, 5, ["high"]]],
      [[baseB, 8, 12, ["last"]]],
      [
        [baseA, 3, 5, ["high"]],
        [baseB, 11, 12, ["last"]],
      ],
    ])
    expect(combined.resourceTotals.get(baseB)).toEqual({
      owned: 8,
      target: 12,
    })
    expect(combined.goalIdsByResource.get(baseB)).toEqual(["low", "last"])
  })

  it("is absent when inventory covers it", () => {
    const result = run(
      [upgradeGoal("up", baseA, 5, 1)],
      [{ upgradeId: baseA, amount: 5 }]
    )
    // Nothing left to farm, so there is no plan at all.
    expect(result?.status).not.toBe("ready")
  })

  it("is absent when Paused", () => {
    const result = ready([
      upgradeGoal("up", baseA, 5, 1, "Paused"),
      upgradeGoal("other", baseB, 1, 2),
    ])
    expect(farmedFor(result.today.entries, "up")).toBe(0)
    expect(farmedFor(result.today.entries, "other")).toBe(1)
  })

  describe("Mythic material from shops (add-mythic-material-shop-sources)", () => {
    const venerable = upgradeIdSchema.parse("upgHpM004")
    // Venerable Battle Mark as the real Guild shop serves it: guaranteed TUE, 1 of 4 on SAT/SUN.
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
    const runWithShops = (
      acquisitionSources: GoalDetail["config"]["acquisitionSources"]
    ) => {
      // Plus one raidable material, so Today has work and a plan is produced.
      const base = upgradeGoal("ragnar", venerable, 2, 1)
      const detail = {
        ...base,
        config: {
          ...base.config,
          acquisitionSources,
          upgrade: {
            targets: [
              { upgradeId: venerable, quantity: 2 },
              { upgradeId: baseA, quantity: 1 },
            ],
            rankRange: null,
            activeRange: null,
            passiveRange: null,
          },
        },
      }
      return calculateDailyRaids({
        members: [{ goal: detail }],
        details: [detail],
        playerCharacterById: new Map(),
        playerMowById: new Map(),
        inventoryShardById: new Map(),
        inventoryUpgrades: [],
        upgradesById: new Map([
          [
            venerable,
            { ...farmable(venerable), rarity: "Mythic", farmLocations: [] },
          ],
          [baseA, farmable(baseA)],
        ]),
        battlesById: new Map([
          [
            nodeId,
            {
              campaignGroupId: campaignIdSchema.parse("CG1"),
              type: "Normal",
              challenge: false,
              nodeNumber: 1,
              battleIndex: 0,
              energyCost: 10,
              dailyAttempts: 999,
            },
          ],
        ]),
        charactersById: new Map(),
        mowsById: new Map(),
        ascensionCostsById: new Map(),
        unlockShardCostsById: new Map(),
        getCharacter: () => undefined,
        dailyEnergy: 100,
        shops: [guild],
        // 2026-10-05 is a Monday (UTC).
        referenceDate: new Date("2026-10-05T00:00:00.000Z"),
      })
    }

    it("is scheduled from every available offer by default instead of being blocked", () => {
      const result = runWithShops(null)

      if (result?.status !== "ready") throw new Error("not ready")
      expect(result.blockedGoals).toEqual([])
      expect(result.planDays[1]!.shopEntries).toEqual([
        { goalId: "ragnar", offerId: "guild:upgHpM004", expectedAmount: 2 },
      ])
      expect(result.shopOffersById.get("guild:upgHpM004")?.rewardType).toBe(
        "upgHpM004"
      )
      expect(result.planSummary.completionDate).toBe("2026-10-06")
    })

    it("stays blocked when the goal opted out of every offer", () => {
      const result = runWithShops([{ kind: "Shop", ids: [] }])

      if (result?.status !== "ready") throw new Error("not ready")
      expect(result.blockedGoals).toEqual([
        {
          goalId: "ragnar",
          partial: true,
          blockers: [
            { resourceId: venerable, reason: "NoFarmLocation", remaining: 2 },
          ],
        },
      ])
      expect(result.planSummary.completionDate).toBeNull()
    })
  })
})
