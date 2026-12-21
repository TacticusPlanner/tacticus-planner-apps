import { describe, expect, expectTypeOf, it } from "vitest"
import type { BattleId, FactionId } from "@workspace/game-domain"

import globalValues from "./schemas/global-values.fixture.json"
import progressionRules from "./schemas/progression-rules.fixture.json"
import hre from "./schemas/hre.fixture.json"
import guildWar from "./schemas/guild-war.fixture.json"
import survivalEvents from "./schemas/survival-events.fixture.json"
import offers from "./schemas/offers.fixture.json"
import incursions from "./schemas/incursions.fixture.json"
import npcEncounters from "./schemas/npc-encounters.fixture.json"
import questCrates from "./schemas/quest-crates.fixture.json"
import questEvents from "./schemas/quest-events.fixture.json"
import {
  characterViewSchema,
  datasetPayloadSchemas,
  farmLocationSchema,
  manifestSchema,
  npcSchema,
} from "./schemas"

const validCharacter = {
  id: "ultraApothecary",
  name: "Apothecary",
  faction: "Ultramarines",
  alliance: "Imperial",
  health: 100,
  damage: 20,
  armour: 10,
  initialRarity: "Common",
  meleeDamage: "Physical",
  meleeHits: 3,
  rangedDamage: null,
  rangedHits: null,
  rangeDistance: null,
  movement: 4,
  traits: ["Healer"],
  activeAbilityNames: [],
  passiveAbilityNames: [],
  equipmentSlots: ["I_Crit"],
  rankUpUpgrades: [{ rank: "Stone1", upgradeIds: ["upgArmC001"] }],
  shardLocations: [],
  eligibleEquipment: [{ slot: "I_Crit", equipmentIds: ["I_Crit_C001"] }],
}

const lreTrack = {
  name: "Alpha",
  enemies: { label: "Enemies", link: "https://example.com" },
  killPoints: 10,
  battlesPoints: [1, 2],
  defeatAll: [3],
  allowedUnitsFilter: [],
  unitsRestrictions: [],
  battleIds: ["emperLucius-alpha-1"],
  availableUnitIds: [],
}

const lreRewards = {
  pointsMilestones: [{ milestone: 1, cumulativePoints: 100, engramPayout: 25 }],
  chestsMilestones: [{ chestLevel: 1, engramCost: 60 }],
  progression: {
    unlock: 400,
    fourStars: 120,
    fiveStars: 180,
    blueStar: 200,
    mythic: 250,
    twoBlueStars: 150,
  },
  shardsPerChest: 25,
}

const baseLre = {
  id: "emperLucius",
  name: "Lucius",
  eventStageStartDatesUtc: ["2026-02-01T00:00:00Z"],
  battlesCount: 0,
  constraintsCount: 0,
  regularMissions: [],
  premiumMissions: [],
  rewards: lreRewards,
  alpha: lreTrack,
  beta: lreTrack,
  gamma: lreTrack,
  tokens: {
    start: 6,
    max: 12,
    regenSeconds: 10_800,
    regenAmount: 1,
    dailyRefreshes: 1,
  },
  maxRuns: 3,
  ohSoCloseOffer: {
    unlock: { base: 500, multiplier: 100 },
    ascension: { base: 500, multiplier: 50 },
  },
}

const lreBattle = {
  id: "emperLucius-alpha-1",
  lreId: "emperLucius",
  track: "alpha",
  mapId: "map1",
  number: 1,
  power: 1000,
  tier: 1,
  disallowedFactions: [],
  waves: [
    {
      round: 1,
      power: 500,
      enemies: [{ id: "orksNpc1Grot", ladderIndex: 4, count: 7 }],
    },
  ],
}

const validNpc = {
  id: "necroBossWarden",
  name: "Makhotep",
  factionId: "Necrons",
  alliance: "Xenos",
  kind: "unit",
  meleeDamage: "Physical",
  meleeHits: 1,
  rangedDamage: "Gauss",
  rangedHits: 2,
  distance: 3,
  movement: 3,
  traits: ["LivingMetal", "Mechanical"],
  activeAbilityDamage: [],
  activeAbilities: ["AdaptiveStrategy"],
  passiveAbilityDamage: [],
  passiveAbilities: ["RelentlessMarch"],
  stats: [
    {
      abilityLevel: 5,
      damage: 34,
      armour: 38,
      health: 160,
      progressionIndex: 3,
      rank: 2,
      stars: 2,
    },
  ],
}

describe("catalog schemas", () => {
  it("parses a valid npc with its server-derived faction and kind", () => {
    const parsed = npcSchema.parse(validNpc)

    expect(parsed.factionId).toBe("Necrons")
    expect(parsed.kind).toBe("unit")
    expect(npcSchema.parse({ ...validNpc, kind: "machineOfWar" }).kind).toBe(
      "machineOfWar"
    )
    expect(npcSchema.parse({ ...validNpc, kind: "object" }).kind).toBe("object")
  })

  it("rejects an npc missing kind or with an unknown kind", () => {
    const withoutKind: Record<string, unknown> = { ...validNpc }
    delete withoutKind.kind

    expect(npcSchema.safeParse(withoutKind).success).toBe(false)
    expect(npcSchema.safeParse({ ...validNpc, kind: "boss" }).success).toBe(
      false
    )
  })

  it("rejects an npc missing factionId or alliance", () => {
    const withoutFaction: Record<string, unknown> = { ...validNpc }
    delete withoutFaction.factionId
    const withoutAlliance: Record<string, unknown> = { ...validNpc }
    delete withoutAlliance.alliance

    expect(npcSchema.safeParse(withoutFaction).success).toBe(false)
    expect(npcSchema.safeParse(withoutAlliance).success).toBe(false)
  })

  it("parses a valid character", () => {
    expect(characterViewSchema.parse(validCharacter).id).toBe("ultraApothecary")
  })

  it("preserves unknown server-added fields (loose)", () => {
    const parsed = characterViewSchema.parse({
      ...validCharacter,
      futureField: 7,
    }) as Record<string, unknown>

    expect(parsed.futureField).toBe(7)
  })

  it("rejects a record missing a required field", () => {
    const withoutName: Record<string, unknown> = { ...validCharacter }
    delete withoutName.name

    expect(characterViewSchema.safeParse(withoutName).success).toBe(false)
  })

  it("rejects a field of the wrong type", () => {
    expect(
      characterViewSchema.safeParse({ ...validCharacter, health: "lots" })
        .success
    ).toBe(false)
  })

  it("validates the mows payload as a plain array of items", () => {
    const result = datasetPayloadSchemas.mows.safeParse([
      {
        id: "m1",
        name: "Stomper",
        unitKind: "mow",
        faction: "Orks",
        alliance: "Xenos",
        icon: "i.png",
        roundIcon: "r.png",
        primaryAbility: { name: "Smash", recipes: [["upgX"]] },
        secondaryAbility: { name: "Crush", recipes: [] },
      },
    ])

    expect(result.success).toBe(true)
  })

  it("accepts a MoW with or without its mythic ability", () => {
    const mow = {
      id: "ultraDreadnought",
      name: "Galatian",
      unitKind: "Mow",
      faction: "Ultramarines",
      alliance: "Imperial",
      primaryAbility: { name: "DutyEternal", recipes: [] },
      secondaryAbility: { name: "MacroPlasmaIncinerator", recipes: [] },
    }
    const withMythic = {
      ...mow,
      mythicAbility: { name: "WisdomOfTheAncients" },
    }

    expect(datasetPayloadSchemas.mows.safeParse([mow]).success).toBe(true)
    const parsed = datasetPayloadSchemas.mows.parse([withMythic])
    expect(parsed[0]?.mythicAbility?.name).toBe("WisdomOfTheAncients")
    expect(
      datasetPayloadSchemas.mows.safeParse([{ ...mow, mythicAbility: {} }])
        .success
    ).toBe(false)
  })

  it("validates mythic quests with structured rewards and rejects an unknown reward type", () => {
    const schema = datasetPayloadSchemas["mythic-quests"]
    // Abaddon's quest 1 as served, plus an equipment reward (quest 5's I_Crit_M006).
    const abaddon = {
      unitId: "blackAbaddon",
      quests: [
        {
          number: 1,
          tasks: [
            {
              locaKey: "SlayEnemiesWithHeroToTraitInOneBattle_description",
              target: 1,
              parameters: {
                trait: "Emplacement",
                heroId: "blackAbaddon",
                killAmount: "8",
              },
            },
          ],
          rewards: [
            { type: "MythicShards", amount: 4, unitId: "blackAbaddon" },
            {
              type: "AscensionOrb",
              amount: 2,
              rarity: "Mythic",
              alliance: "Chaos",
            },
            { type: "XpBook", amount: 1, rarity: "Mythic" },
            { type: "Equipment", amount: 1, equipmentId: "I_Crit_M006" },
          ],
        },
      ],
    }

    const parsed = schema.parse([abaddon])
    const reward = parsed[0]?.quests[0]?.rewards[3]
    expect(reward?.type === "Equipment" && reward.equipmentId).toBe(
      "I_Crit_M006"
    )
    expect(
      schema.safeParse([
        {
          ...abaddon,
          quests: [
            {
              number: 1,
              tasks: [],
              rewards: [{ type: "BlueStar", amount: 1 }],
            },
          ],
        },
      ]).success
    ).toBe(false)
    expect(
      schema.safeParse([
        {
          ...abaddon,
          quests: [
            {
              number: 1,
              tasks: [],
              rewards: [{ type: "MythicShards", amount: 4 }],
            },
          ],
        },
      ]).success
    ).toBe(false)
  })

  it("validates the mow-upgrade-costs ladder as its own dataset", () => {
    const result = datasetPayloadSchemas["mow-upgrade-costs"].safeParse([
      {
        level: 2,
        gold: 10,
        salvage: 5,
        badges: { rarity: "Common", amount: 1 },
        forgeBadges: null,
        components: 1,
      },
    ])

    expect(result.success).toBe(true)
  })

  it("accepts a valid character-ability-costs ladder and rejects a malformed one", () => {
    const schema = datasetPayloadSchemas["character-ability-costs"]

    expect(
      schema.safeParse([
        { level: 2, gold: 25, badges: { rarity: "Common", amount: 1 } },
        { level: 9, gold: 100, badges: { rarity: "Uncommon", amount: 2 } },
      ]).success
    ).toBe(true)
    expect(
      schema.safeParse([{ level: 2, gold: 25, badges: { rarity: "Nope" } }])
        .success
    ).toBe(false)
    expect(
      schema.safeParse([{ level: 2, badges: { rarity: "Common", amount: 1 } }])
        .success
    ).toBe(false)
  })

  it("validates the ascension-costs ladder as its own dataset", () => {
    const result = datasetPayloadSchemas["ascension-costs"].safeParse([
      {
        progression: "Common:None",
        shards: 0,
        mythicShards: 0,
        orbs: 0,
        orbRarity: null,
      },
      {
        progression: "Uncommon:TwoStars",
        shards: 15,
        mythicShards: 0,
        orbs: 10,
        orbRarity: "Uncommon",
      },
    ])

    expect(result.success).toBe(true)
  })

  it("rejects an ascension-costs entry with an unrecognized progression step", () => {
    const result = datasetPayloadSchemas["ascension-costs"].safeParse([
      {
        progression: "NotAStep",
        shards: 0,
        mythicShards: 0,
        orbs: 0,
        orbRarity: null,
      },
    ])

    expect(result.success).toBe(false)
  })

  it("validates the unlock-shard-costs table as its own dataset", () => {
    const result = datasetPayloadSchemas["unlock-shard-costs"].safeParse([
      { rarity: "Common", shards: 40 },
      { rarity: "Mythic", shards: 1400 },
    ])

    expect(result.success).toBe(true)
  })

  it("validates equipment with the inlined per-rarity upgrade ladder", () => {
    const result = datasetPayloadSchemas.equipment.safeParse([
      {
        id: "e1",
        name: "Field",
        rarity: "Common",
        type: "I_Crit",
        abilityId: "abField",
        isRelic: false,
        isUniqueRelic: false,
        allowedUnits: [],
        allowedFactions: [],
        levels: [{ stats: { armor: 476, hp: 892 } }],
        upgradeLevels: [{ goldCost: 0, salvageCost: 10, mythicSalvageCost: 0 }],
      },
    ])

    expect(result.success).toBe(true)
  })

  it("validates the split lres and lre-battles payloads", () => {
    expect(datasetPayloadSchemas.lres.safeParse([baseLre]).success).toBe(true)
    expect(
      datasetPayloadSchemas["lre-battles"].safeParse([lreBattle]).success
    ).toBe(true)
  })

  it("reads a wave enemy's ladderIndex and rejects the old stars field", () => {
    const parsed = datasetPayloadSchemas["lre-battles"].parse([lreBattle])
    expect(parsed[0]?.waves[0]?.enemies[0]?.ladderIndex).toBe(4)

    const legacy = {
      ...lreBattle,
      waves: [
        {
          round: 1,
          power: 500,
          enemies: [{ id: "orksNpc1Grot", stars: 4, count: 7 }],
        },
      ],
    }
    expect(
      datasetPayloadSchemas["lre-battles"].safeParse([legacy]).success
    ).toBe(false)
  })

  it("accepts run starts indexed by run, from none announced to all three", () => {
    for (const eventStageStartDatesUtc of [
      [],
      ["2026-03-08T00:00:00Z"],
      ["2026-03-08T00:00:00Z", "2026-10-04T00:00:00Z"],
      ["2026-03-08T00:00:00Z", "2026-10-04T00:00:00Z", "2027-03-07T00:00:00Z"],
    ]) {
      const parsed = datasetPayloadSchemas.lres.safeParse([
        { ...baseLre, eventStageStartDatesUtc },
      ])
      expect(parsed.success).toBe(true)
      expect(parsed.data?.[0]?.eventStageStartDatesUtc).toEqual(
        eventStageStartDatesUtc
      )
    }
  })

  it("validates the horde-mode-tiers record and rejects a non-positive multiplier", () => {
    const record = {
      id: "horde-mode-tiers",
      tiers: [
        { tier: "S", multiplier: 1.3 },
        { tier: "C", multiplier: 0.9 },
      ],
      characters: [{ unitId: "ultraTigurius", tier: "S" }],
    }
    const schema = datasetPayloadSchemas["horde-mode-tiers"]

    expect(schema.safeParse([record]).success).toBe(true)
    expect(schema.safeParse([{ ...record, characters: [] }]).success).toBe(true)
    expect(
      schema.safeParse([{ ...record, tiers: [{ tier: "S", multiplier: 0 }] }])
        .success
    ).toBe(false)
  })

  it("validates the npc-tiers record and rejects a non-positive multiplier", () => {
    const record = {
      id: "npc-tiers",
      tiers: [
        { tier: "S", multiplier: 1.9 },
        { tier: "D", multiplier: 1 },
      ],
      npcs: [
        { npcId: "darkaNpc2Hellblaster", tier: "S", multiplier: 1.8 },
        { npcId: "eldarNpc1Guardian", tier: "D" },
      ],
    }
    const schema = datasetPayloadSchemas["npc-tiers"]

    expect(schema.safeParse([record]).success).toBe(true)
    expect(schema.safeParse([{ ...record, npcs: [] }]).success).toBe(true)
    expect(
      schema.safeParse([
        { ...record, npcs: [{ npcId: "x", tier: "D", multiplier: 0 }] },
      ]).success
    ).toBe(false)
  })

  it("keeps a horde-mode character's synergies in order and rejects a non-string one", () => {
    const record = {
      id: "horde-mode-tiers",
      tiers: [{ tier: "A", multiplier: 1.7 }],
      characters: [
        {
          unitId: "blackTerminator",
          tier: "A",
          synergies: ["deathRotbone", "worldTerminator"],
        },
      ],
    }
    const schema = datasetPayloadSchemas["horde-mode-tiers"]

    expect(schema.parse([record])[0]?.characters[0]?.synergies).toEqual([
      "deathRotbone",
      "worldTerminator",
    ])
    expect(
      schema.safeParse([
        {
          ...record,
          characters: [
            { unitId: "blackTerminator", tier: "A", synergies: [1] },
          ],
        },
      ]).success
    ).toBe(false)
  })

  it("parses a horde-mode character's relic ratings and rejects a non-positive one", () => {
    const record = {
      id: "horde-mode-tiers",
      tiers: [{ tier: "S", multiplier: 1.9 }],
      characters: [
        {
          unitId: "tauCrisis",
          tier: "S",
          relics: [
            { equipmentId: "R_Crit_Dw02AdvancedBurstCannon", multiplier: 1.98 },
          ],
        },
      ],
    }
    const schema = datasetPayloadSchemas["horde-mode-tiers"]

    expect(schema.parse([record])[0]?.characters[0]?.relics).toEqual([
      { equipmentId: "R_Crit_Dw02AdvancedBurstCannon", multiplier: 1.98 },
    ])
    expect(
      schema.safeParse([
        {
          ...record,
          characters: [
            {
              unitId: "tauCrisis",
              tier: "S",
              relics: [{ equipmentId: "R_Crit_Lakrimae", multiplier: 0 }],
            },
          ],
        },
      ]).success
    ).toBe(false)
  })

  it("keeps each event's own reward ladder", () => {
    const result = datasetPayloadSchemas.lres.parse([
      baseLre,
      {
        ...baseLre,
        id: "votanUthar",
        rewards: {
          ...lreRewards,
          chestsMilestones: [
            { chestLevel: 1, engramCost: 60 },
            { chestLevel: 2, engramCost: 80 },
          ],
        },
      },
    ])

    expect(result.map((lre) => lre.rewards.chestsMilestones.length)).toEqual([
      1, 2,
    ])
  })

  it("rejects an lres record without its reward ladder", () => {
    const withoutRewards: Partial<typeof baseLre> = { ...baseLre }
    delete withoutRewards.rewards

    expect(datasetPayloadSchemas.lres.safeParse([withoutRewards]).success).toBe(
      false
    )
  })

  it("reads an lres record's token bank, run count and Oh So Close offer", () => {
    const [lre] = datasetPayloadSchemas.lres.parse([baseLre])
    expect(lre?.tokens.regenSeconds).toBe(10_800)
    expect(lre?.maxRuns).toBe(3)
    expect(lre?.ohSoCloseOffer.ascension).toEqual({ base: 500, multiplier: 50 })

    const withoutTokens: Partial<typeof baseLre> = { ...baseLre }
    delete withoutTokens.tokens
    expect(datasetPayloadSchemas.lres.safeParse([withoutTokens]).success).toBe(
      false
    )
    expect(
      datasetPayloadSchemas.lres.safeParse([{ ...baseLre, maxRuns: 0 }]).success
    ).toBe(false)
  })

  it("rejects a reward points milestone of the wrong type", () => {
    const result = datasetPayloadSchemas.lres.safeParse([
      {
        ...baseLre,
        rewards: {
          ...lreRewards,
          pointsMilestones: [
            { milestone: "one", cumulativePoints: 100, engramPayout: 25 },
          ],
        },
      },
    ])

    expect(result.success).toBe(false)
  })

  it("has no lre-common dataset", () => {
    expect(Object.keys(datasetPayloadSchemas)).not.toContain("lre-common")
  })

  it("validates the split campaign-battles and campaign-definitions payloads", () => {
    const battles = datasetPayloadSchemas["campaign-battles"].safeParse([
      {
        id: "I01",
        campaignGroupId: "campaign1",
        type: "Standard",
        challenge: false,
        energyCost: 0,
        nodeNumber: 1,
        battleIndex: 0,
        slots: 1,
        dailyAttempts: 10,
        rewards: { guaranteed: [], potential: [] },
        enemyPower: 34,
        alliesAlliance: "Imperial",
        alliesFactions: ["Ultramarines"],
        enemiesAlliances: ["Xenos"],
        enemiesFactions: ["Necrons"],
        enemiesTotal: 5,
        enemiesTypes: [],
        detailedEnemyTypes: [],
        lightningVictoryTurns: null,
      },
    ])
    const definitions = datasetPayloadSchemas["campaign-definitions"].safeParse(
      [
        {
          groupId: "campaign1",
          faction: "Ultramarines",
          releaseType: "standard",
          coreCharacters: ["ultraTigurius"],
          types: ["Standard"],
          battleIds: ["I01"],
        },
      ]
    )

    expect(battles.success).toBe(true)
    expect(definitions.success).toBe(true)

    if (!battles.success || !definitions.success) {
      throw new Error("Expected valid campaign payloads")
    }
    expectTypeOf(battles.data[0]!.id).toEqualTypeOf<BattleId>()
    expectTypeOf(
      battles.data[0]!.enemiesFactions[0]!
    ).toEqualTypeOf<FactionId>()
    expectTypeOf(definitions.data[0]!.battleIds[0]!).toEqualTypeOf<BattleId>()
    expectTypeOf(definitions.data[0]!.faction).toEqualTypeOf<FactionId>()
    expectTypeOf(battles.data[0]!.lightningVictoryTurns).toEqualTypeOf<
      number | null
    >()
  })

  it("validates an upgrade, including its recursively-nested craft recipe", () => {
    const result = datasetPayloadSchemas.upgrades.safeParse([
      {
        id: "u1",
        material: "Plasteel",
        snowprintId: "sp1",
        label: "Plasteel",
        rarity: "Rare",
        stat: "Armour",
        craftable: true,
        recipe: [
          {
            material: "Ore",
            count: 2,
            recipe: [{ material: "Rock", count: 4, recipe: null }],
          },
        ],
        farmLocations: [],
      },
    ])

    expect(result.success).toBe(true)
  })

  it("parses a farm location's expectedGold as a number, as explicit null, and when the key is absent entirely", () => {
    const base = {
      battleId: "AMS12",
      type: "Standard",
      challenge: false,
      guaranteed: true,
      chanceId: null,
      numerator: null,
      denominator: null,
      effectiveRate: null,
      isMythic: false,
    }

    expect(
      farmLocationSchema.safeParse({ ...base, expectedGold: 137 }).success
    ).toBe(true)
    expect(
      farmLocationSchema.safeParse({ ...base, expectedGold: null }).success
    ).toBe(true)
    expect(farmLocationSchema.safeParse(base).success).toBe(true)
  })

  it("rejects an upgrade with an unrecognized rarity", () => {
    const result = datasetPayloadSchemas.upgrades.safeParse([
      {
        id: "u1",
        material: "Plasteel",
        snowprintId: "sp1",
        label: "Plasteel",
        rarity: "NotARarity",
        stat: "Armour",
        craftable: true,
        recipe: [],
        farmLocations: [],
      },
    ])

    expect(result.success).toBe(false)
  })

  it("validates a shops payload and rejects a malformed variant", () => {
    const validShop = {
      id: "guild",
      displayLocation: "guildMerchant",
      refreshWithAdWatch: true,
      allowedRefreshesPerDay: 1,
      refreshCost: { resourceType: "gems", amount: 50 },
      slots: [
        {
          variants: [
            {
              reward: { type: "shards_eldarFarseer", qty: 5 },
              unitId: "eldarFarseer",
              cost: { currency: "guildCredits", amount: 525 },
              maxPurchasesPerDay: 2,
              weight: 1,
              days: ["MON", "THU"],
            },
          ],
        },
      ],
    }

    expect(datasetPayloadSchemas.shops.safeParse([validShop]).success).toBe(
      true
    )

    const badVariant = {
      ...validShop,
      slots: [
        {
          variants: [
            {
              reward: { type: "gold", qty: 0 }, // qty must be a positive integer
              cost: { currency: "guildCredits", amount: 50 },
              maxPurchasesPerDay: 1,
              days: ["MON"],
            },
          ],
        },
      ],
    }

    expect(datasetPayloadSchemas.shops.safeParse([badVariant]).success).toBe(
      false
    )
  })

  it("validates an event-shops payload and rejects a malformed week", () => {
    const validEvent = {
      id: "october-2026",
      eventKey: "October2026",
      definitionId: "armageddon-shop",
      currency: "seasonalEventCurrencyOctober2026",
      startUtc: "2026-10-26T00:00:00+00:00",
      dayCount: 7,
      milestones: [
        {
          requiredProgress: 100,
          rewards: [
            { type: "seasonalEventCurrencyOctober2026", min: 15, max: 15 },
          ],
        },
      ],
      weeks: [
        {
          week: 1,
          slots: [
            {
              variants: [
                {
                  reward: { type: "shards_astraYarrick", qty: 25 },
                  unitId: "astraYarrick",
                  cost: {
                    currency: "seasonalEventCurrencyOctober2026",
                    amount: 45,
                  },
                  maxPurchasesPerDay: 5,
                  days: ["MON", "THU", "SUN"],
                  lockId: "lock_below_max_legendary_astraYarrick",
                },
              ],
            },
          ],
          progressChests: [
            {
              requiredProgress: 30,
              rewards: [{ type: "gold", min: 600, max: 660 }],
            },
          ],
          missions: {
            daily: [
              {
                id: "october_2026_daily_04",
                rewards: [{ type: "xp_seasonal", min: 100, max: 100 }],
                tasks: [
                  {
                    taskId: "PlayBattlesInGameMode",
                    target: 10,
                    parameters: { gameModes: ["AllCampaigns"] },
                  },
                ],
              },
            ],
            free: [],
            premium: [],
          },
        },
      ],
    }

    expect(
      datasetPayloadSchemas["event-shops"].safeParse([validEvent]).success
    ).toBe(true)
    expect(
      datasetPayloadSchemas["event-shops"].safeParse([
        {
          ...validEvent,
          weeks: [
            {
              ...validEvent.weeks[0],
              estimatedWeeklyIncome: { free: 750, bonusShipment: 1000 },
            },
          ],
        },
      ]).success
    ).toBe(true)

    const noWeeks = { ...validEvent, weeks: [] }
    const badSlot = {
      ...validEvent,
      weeks: [
        {
          ...validEvent.weeks[0],
          slots: [{ variants: [{ reward: { type: "gold", qty: 0 } }] }],
        },
      ],
    }

    expect(
      datasetPayloadSchemas["event-shops"].safeParse([noWeeks]).success
    ).toBe(false)
    expect(
      datasetPayloadSchemas["event-shops"].safeParse([badSlot]).success
    ).toBe(false)
  })

  it("validates a manifest", () => {
    const result = manifestSchema.safeParse({
      version: "dev-1",
      schemaHash: "schema-11",
      gameVersion: "1.40",
      sourceHash: "abc",
      datasets: [
        {
          key: "characters",
          hash: "h1",
          url: "/api/v1/game-catalog/characters",
        },
      ],
    })

    expect(result.success).toBe(true)
  })

  it("accepts a manifest from an API release that still serves schemaVersion", () => {
    const result = manifestSchema.safeParse({
      version: "dev-1",
      schemaVersion: 15,
      gameVersion: "1.40",
      sourceHash: "abc",
      datasets: [],
    })

    expect(result.success).toBe(true)
  })
})

describe("unit-power schema", () => {
  const record = {
    id: "unit-power",
    heroProgressionSteps: [
      { step: 9, unitStatMultiplierPct: 160, abilityPowerMultiplier: 5 },
    ],
    mowProgressionSteps: [
      { step: 19, abilityPowerMultiplier: 29, mythicAbilityPower: 150000 },
    ],
    damageProfileModifiers: [{ damageType: "Psychic", modifier: 191 }],
    traitPowerModifiers: [{ traitId: "Psyker", modifier: 125 }],
    abilityPowerModifiers: [{ abilityId: "StormOfWrath", modifier: 120 }],
    abilityPowerCurves: { active: [3, 4], passive: [2, 3], relic: [42000] },
    units: [
      {
        unitId: "ultraTigurius",
        powerMultiplier: 100,
        rankUpStatIncreases: [[122, 122, 56, 56, 26, 26]],
      },
      { unitId: "tyranBiovore", powerMultiplier: 100, rankUpStatIncreases: [] },
    ],
  }

  it("parses the served record", () => {
    expect(datasetPayloadSchemas["unit-power"].parse([record])).toEqual([
      record,
    ])
  })

  it("rejects a negative modifier", () => {
    expect(() =>
      datasetPayloadSchemas["unit-power"].parse([
        {
          ...record,
          traitPowerModifiers: [{ traitId: "Psyker", modifier: -1 }],
        },
      ])
    ).toThrow()
  })

  it("parses the served quest-events, with Cyrus battle 1 as served", () => {
    const quests = datasetPayloadSchemas["quest-events"].parse(questEvents)
    expect(quests.map((quest) => quest.featuredCharacterId)).toEqual([
      "astarCyrus",
      "astarEradicator",
      "votanChampion",
    ])
    expect(quests[0]?.battles[0]).toEqual({
      number: 1,
      tier: "Common",
      tierPosition: 1,
      deploySlots: 3,
      boardId: "C3_70",
      spawnPointsSet: 6,
      lightningVictoryTurns: 3,
      power: null,
      enemies: [
        { id: "necroNpc2FlayedOne", ladderIndex: 1, count: 3 },
        { id: "necroNpc1Warrior", ladderIndex: 1, count: 4 },
      ],
      objectives: [
        { type: "NoDamageTakenByAnyHero", target: null, score: 100 },
        { type: "NotDamageType", target: "Power", score: 100 },
      ],
      loot: {
        upgradeId: "upgDmgC001",
        chanceNumerator: 3,
        chanceDenominator: 4,
      },
    })
  })

  it("reads each quest's token bank and scoring, and rejects a quest without them", () => {
    const [cyrus] = datasetPayloadSchemas["quest-events"].parse(questEvents)
    expect(cyrus?.tokens).toEqual({
      max: 6,
      regenSeconds: 7200,
      regenAmount: 1,
      refillGemsCost: 50,
    })
    expect(cyrus?.scorePoints).toEqual({
      pointsPerStar: 100,
      maxPointsForLightningVictory: 100,
    })
    const withoutScoring: Partial<NonNullable<typeof cyrus>> = { ...cyrus }
    delete withoutScoring.scorePoints
    expect(
      datasetPayloadSchemas["quest-events"].safeParse([withoutScoring]).success
    ).toBe(false)
  })

  it("parses the quest-crates track and rejects an unknown reward type", () => {
    const crates = datasetPayloadSchemas["quest-crates"].parse(questCrates)
    expect(crates).toHaveLength(17)
    expect(crates.at(-1)?.points).toBe(8800)
    expect(
      datasetPayloadSchemas["quest-crates"].safeParse([
        {
          number: 1,
          points: 1000,
          rewards: [{ type: "Gold", min: 1, max: 1 }],
        },
      ]).success
    ).toBe(false)
  })
})

describe("factions and damage-types schemas", () => {
  it("parses a served faction and rejects an unknown alliance", () => {
    const faction = {
      id: "AdeptusAstartes",
      alliance: "Imperial",
      unlockDateUtc: "2022-01-01T00:00:00Z",
      collectionFaction: true,
    }
    expect(datasetPayloadSchemas.factions.parse([faction])).toEqual([faction])
    expect(
      datasetPayloadSchemas.factions.safeParse([
        { ...faction, alliance: "Tyranid" },
      ]).success
    ).toBe(false)
  })

  it("parses a served damage type and rejects a ratio above 100", () => {
    const flame = { id: "Flame", piercingRatio: 25, traits: ["OnFire"] }
    expect(datasetPayloadSchemas["damage-types"].parse([flame])).toEqual([
      flame,
    ])
    expect(
      datasetPayloadSchemas["damage-types"].safeParse([
        { ...flame, piercingRatio: 125 },
      ]).success
    ).toBe(false)
  })
})

describe("global-values schema", () => {
  it("parses the served record and keeps string trait constants", () => {
    const [values] = datasetPayloadSchemas["global-values"].parse(globalValues)
    expect(values?.staminaRegenerationTime).toBe(300)
    expect(values?.staminaShopTiers).toHaveLength(8)
    expect(values?.traitVariables.putridExplosionFactionId).toBe("DeathGuard")
  })

  it("rejects a record without its stamina shop", () => {
    const [values] = globalValues
    expect(
      datasetPayloadSchemas["global-values"].safeParse([
        { ...values, staminaShopTiers: undefined },
      ]).success
    ).toBe(false)
  })
})

describe("progression-rules schema", () => {
  it("parses the served record", () => {
    const [rules] =
      datasetPayloadSchemas["progression-rules"].parse(progressionRules)
    expect(rules?.xpLevels.at(-1)).toBe(7_360_200)
    expect(rules?.xpBooks.find((book) => book.rarity === "Legendary")).toEqual({
      id: "xpLegendary",
      rarity: "Legendary",
      xpIncrease: 12_500,
      gold: 500,
    })
    expect(
      rules?.upgradeSlots.find((row) => row.rank === "Diamond2")
        ?.xpLevelRequirements
    ).toEqual([47, 48, 47, 49, 47, 50])
    expect(rules?.heroProgressionSteps[0]).toMatchObject({
      progression: "Common:None",
      maxXpLevel: 8,
      maxRank: "Iron1",
      hreShards: 25,
    })
  })

  it("rejects an upgrade slot row without six levels", () => {
    const [rules] = progressionRules
    expect(
      datasetPayloadSchemas["progression-rules"].safeParse([
        {
          ...rules,
          upgradeSlots: [{ rank: "Stone1", xpLevelRequirements: [1, 1, 1] }],
        },
      ]).success
    ).toBe(false)
  })
})

describe("hre schema", () => {
  it("parses the served records", () => {
    const [weirdboy] = datasetPayloadSchemas.hre.parse(hre)
    expect(weirdboy?.heroId).toBe("orksWeirdboy")
    expect(weirdboy?.missions).toHaveLength(21)
    expect(weirdboy?.missions[1]?.tasks[1]).toEqual({
      name: "SlayEnemiesWithFactionTrait",
      target: 10,
      parameters: { factionTrait: "Xenos" },
    })
    expect(weirdboy?.leaderboard.phases[0]?.tiers[0]).toMatchObject({
      position: 0,
      currency: 550,
      shards: 33,
    })
    expect(weirdboy?.chestShop[0]).toMatchObject({ cost: 100, minShards: 10 })
  })

  it("rejects a mission without two tasks", () => {
    const [weirdboy] = hre
    expect(
      datasetPayloadSchemas.hre.safeParse([
        {
          ...weirdboy,
          missions: [{ ...weirdboy!.missions[0], tasks: [] }],
        },
      ]).success
    ).toBe(false)
  })
})

describe("npc-encounters schema", () => {
  it("parses the served records", () => {
    const records = datasetPayloadSchemas["npc-encounters"].parse(npcEncounters)
    const onslaught = records.find(
      (record) =>
        record.npcId === "tyranNpc3Termagant" && record.source === "onslaught"
    )
    expect(onslaught?.battles[0]).toEqual({
      battleId: null,
      track: null,
      tier: 2,
      number: null,
      challenge: false,
      role: "enemy",
      rounds: [1, 3, 4, 5, 6, 8],
      count: 2,
      levels: [{ servedIndex: 0, count: 2 }],
    })
  })

  it.each([0, -1])("rejects a count of %i", (count) => {
    const record = npcEncounters[0]!
    const battle = record.battles[0]!
    const parse = (changed: unknown) =>
      datasetPayloadSchemas["npc-encounters"].safeParse([
        { ...record, battles: [changed] },
      ]).success

    expect(parse({ ...battle, count: 1 })).toBe(true)
    expect(parse({ ...battle, count })).toBe(false)
    expect(parse({ ...battle, levels: [{ servedIndex: 0, count }] })).toBe(
      false
    )
  })

  it("skips a record with a source this build does not know", () => {
    const record = npcEncounters[0]!
    expect(
      datasetPayloadSchemas["npc-encounters"].parse([
        record,
        { ...record, source: "syncPvp" },
      ])
    ).toHaveLength(1)
  })

  it("skips a battle with a role this build does not know", () => {
    const record = npcEncounters[0]!
    const battle = record.battles[0]!
    const unknown = { ...battle, role: "miniboss" }
    const parse = (battles: unknown[]) =>
      datasetPayloadSchemas["npc-encounters"].parse([{ ...record, battles }])

    expect(parse([battle, unknown])[0]?.battles).toHaveLength(1)
    expect(parse([unknown])).toEqual([])
  })

  it("still rejects a source that is not a name", () => {
    const record = npcEncounters[0]!
    expect(
      datasetPayloadSchemas["npc-encounters"].safeParse([
        { ...record, source: 7 },
      ]).success
    ).toBe(false)
  })

  it("tolerates a field the server adds later", () => {
    const [record] = npcEncounters
    const parsed = datasetPayloadSchemas["npc-encounters"].parse([
      { ...record, addedLater: 1 },
    ])
    expect(parsed[0]).toMatchObject({ addedLater: 1 })
  })
})

describe("incursions schema", () => {
  it("parses the served records", () => {
    const [broadside] = datasetPayloadSchemas.incursions.parse(incursions)
    expect(broadside?.mowId).toBe("tauBroadside")
    expect(broadside?.tokens).toEqual({
      start: 2,
      max: 3,
      regenSeconds: 72001,
      regenAmount: 1,
      costPerRun: 1,
    })
    expect(broadside?.tiers[0]?.battles[0]?.starRewards).toEqual([
      "shards_tauBroadside:2",
      "upgArmC005:2",
      "upgDmgC015:3",
    ])
    expect(broadside?.tiers[0]?.nodes[7]?.chest?.id).toBe(
      "mowe_tauBroadside_00_01"
    )
  })

  it("rejects a battle without three star rewards", () => {
    const [broadside] = incursions
    const tier = broadside!.tiers[0]!
    expect(
      datasetPayloadSchemas.incursions.safeParse([
        {
          ...broadside,
          tiers: [
            {
              ...tier,
              battles: [{ ...tier.battles[0], starRewards: ["gold:1"] }],
            },
          ],
        },
      ]).success
    ).toBe(false)
  })
})

describe("guild-war schema", () => {
  it("parses the served seasons with each tier's five slot caps", () => {
    const seasons = datasetPayloadSchemas["guild-war"].parse(guildWar)
    const seasonA = seasons.find((season) => season.id === "guildWarSeasonA")
    const level5 = seasonA?.levels.find((level) => level.battlefieldLevel === 5)
    const armoury = level5?.zones.find((zone) => zone.zoneId === "Armoury")
    expect(armoury?.tierId).toBe("Elite")
    expect(
      seasonA?.tiers.find((tier) => tier.id === "Elite")?.rarityCaps
    ).toEqual(["Legendary", "Legendary", "Epic", "Epic", "Epic"])
  })

  it("parses each pool map's board grid, and a map served without one", () => {
    const seasons = datasetPayloadSchemas["guild-war"].parse(guildWar)
    const board = seasons[0]?.maps.find(
      (map) => map.boardId === "EC1_09"
    )?.board
    expect(board?.tiles).toHaveLength(63)
    expect(board?.attackerSpawns).toHaveLength(5)
    const [season] = guildWar
    expect(
      datasetPayloadSchemas["guild-war"].safeParse([
        { ...season, maps: [{ boardId: "EC1_09", spawnPointsSet: 2 }] },
      ]).success
    ).toBe(true)
  })

  it("rejects a tier without five slot caps", () => {
    const [season] = guildWar
    expect(
      datasetPayloadSchemas["guild-war"].safeParse([
        { ...season, tiers: [{ id: "Hero", rarityCaps: ["Mythic"] }] },
      ]).success
    ).toBe(false)
  })
})

describe("survival-events schema", () => {
  it("parses the served events with their waves, scoring and offers", () => {
    const events =
      datasetPayloadSchemas["survival-events"].parse(survivalEvents)
    const december = events.find((event) => event.id === "december-2026")
    expect(december?.startUtc).toBe("2026-12-03T00:00:00+00:00")
    expect(december?.waves).toHaveLength(20)
    expect(
      december?.waves.find((wave) => wave.wave === 16)?.cloneHealthPct
    ).toBeGreaterThan(0)
    expect(december?.rules.lastStand?.buffId).toBe("RepairField")
    expect(december?.offers.map((offer) => offer.kind)).toEqual([
      "pass",
      "playmore",
    ])

    const crescendo = events.find((event) => event.id === "crescendo-a")
    expect(crescendo?.startUtc).toBeNull()
    expect(crescendo?.rules.summon?.unitId).toBe("astraSmnGuardsman")
    expect(crescendo?.scoring.medals.at(-1)?.medal).toBe("adamantine")
  })

  it("rejects an event without waves", () => {
    const [event] = survivalEvents
    expect(
      datasetPayloadSchemas["survival-events"].safeParse([
        { ...event, waves: [] },
      ]).success
    ).toBe(false)
  })
})

describe("offers schema", () => {
  it("parses the served offers with their priced rewards and events", () => {
    const parsed = datasetPayloadSchemas.offers.parse(offers)
    const pack = parsed.find(
      (offer) => offer.id === "realMoneyProduct_gems_004"
    )
    expect(pack).toMatchObject({ priceUsdCents: 1999, valueBs: 2600 })
    expect(pack?.rewards).toEqual([
      { type: "gems", min: 2600, max: 2600, bs: 1, basis: "market", via: null },
    ])

    const hre = parsed.find(
      (offer) => offer.id === "realMoneyProduct_hreBundle_w2_47_SHD"
    )
    expect(hre).toMatchObject({
      eventKind: "heroReleaseEvent",
      eventNumber: 47,
      eventWeek: 2,
    })

    const bundle = parsed.find(
      (offer) => offer.id === "realMoneyProduct_lhe_adventure_bundle_91"
    )
    expect(bundle?.rewards).toContainEqual(
      expect.objectContaining({
        type: "shards_orksWeirdboy",
        min: 102,
        via: "lhe_bundle_bonus",
      })
    )
  })

  it("reads a basis or event kind it does not know as unknown or none", () => {
    const [offer] = offers
    const [parsed] = datasetPayloadSchemas.offers.parse([
      {
        ...offer,
        eventKind: "newEvent",
        rewards: [{ ...offer?.rewards[0], basis: "auction" }],
      },
    ])
    expect(parsed?.eventKind).toBeNull()
    expect(parsed?.rewards[0]?.basis).toBe("unknown")
  })

  it("rejects a negative price", () => {
    const [offer] = offers
    expect(
      datasetPayloadSchemas.offers.safeParse([{ ...offer, valueBs: -1 }])
        .success
    ).toBe(false)
  })
})
